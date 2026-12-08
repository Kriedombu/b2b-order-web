// 목 API — 장바구니 · 주문 · 결제 · 취소 · 반품 · 재주문 · 내 거래 수(contract/openapi.yaml 「장바구니」 · 「주문」 · getMySummary)
// 규칙: 수량은 MOQ 이상 · 주문 단위 배수 · 재고 안(A6 · A21) · 장바구니는 서버에 저장(A30) · 단가는 제출 순간 고정(A7 · A37) ·
//   화면 합계와 다르면 PRICE_CHANGED · 재고는 접수 때 빼고 취소 · 자동 취소 때 되돌린다(A27) · 결제 상태는 주문 상태와 따로(A39) ·
//   결제 기한(A40) · 취소 · 반품은 주문 전체(A11 · A13) · 반품은 출고 뒤 7일 · 반품 불가 품목 없음(A32 · A42) · 재주문은 지금 가격(A14)
// 거절 사유가 여럿이면 계약 enum의 앞 것 하나(줄 단위 거절은 걸린 품목 id를 함께)
import "server-only"

import type {
  Agreement,
  AuthRejected,
  Cart,
  CartChange,
  CartLine,
  CartLineNotice,
  CartRejected,
  CartRejectionCode,
  LineRejection,
  MySummary,
  OrderAction,
  OrderActionRejected,
  OrderDetail,
  OrderPage,
  OrderRejected,
  OrderStatus,
  OrderSummary,
  PaymentPage,
  PaymentSession,
  Problem,
  Totals,
} from "@/lib/api/types"

import { type MockResponse, ok } from "./http"
import { matches } from "@/lib/search"
import {
  common,
  offered,
  paginate,
  permissionsOf,
  priceFor,
  reject,
  remember,
  requireDealer,
  toSummary,
} from "./service"
import {
  type CartItem,
  type StoredAccount,
  type StoredOrder,
  type StoredProduct,
  endOfKstDay,
  isBank,
  kstYymmdd,
  now,
  nowIso,
  quoteStatusOf,
  reauths,
  noticeTo,
  sendMail,
  settings,
  state,
} from "./store"
import { COMPANY } from "@/lib/site"

const productOf = (id: string) => state().products.find((p) => p.id === id)

/** 금액(A38) — 공급가 합 · 부가세는 합계 × 부가세율에서 원 미만 버림(정수 셈) · 배송비 0(A28) */
export function totalsOf(
  lines: { packPrice: number; quantity: number }[]
): Totals {
  const subtotal = lines.reduce((a, l) => a + l.packPrice * l.quantity, 0)
  const vat = Math.floor(
    (subtotal * Math.round(settings.vatRate * 1000)) / 1000
  )
  return { subtotal, vat, shipping: 0, total: subtotal + vat }
}

/** 계좌 번호 가림 — 끝 4자리만 숫자 · 앞 숫자는 * · 하이픈 자리 그대로(111-222222-33333 → ***-******-*3333). 이미 가린 값은 그대로(계약 1.8.0 B09 · 백엔드 maskAccountNumber와 같게) */
export function maskAccountNumber(n: string): string {
  let keep = 4
  return [...n]
    .reverse()
    .map((c) => (/[0-9]/.test(c) ? (keep-- > 0 ? c : "*") : c))
    .reverse()
    .join("")
}

// ── 본문 검사 ───────────────────────────────────────────────

type Lines = { productId: string; quantity: number }[]
/** 값 상한(계약 1.7.0 · B04 — 백엔드 src/shop/rules.ts와 같은 값) — 돈 · 수량 칸이 DB integer(2^31-1) */
export const INT_MAX = 2_147_483_647
export const QTY_MAX = 100_000_000
const isQty = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= QTY_MAX
const isText = (v: unknown, min: number, max: number): v is string =>
  typeof v === "string" && v.trim().length >= min && v.length <= max

/** CartLinesRequest — 1~50줄 · 같은 상품이 여럿이면 수량을 합친다. 틀리면 null */
export function linesOf(body: unknown): Lines | null {
  const lines = (body as { lines?: unknown } | undefined)?.lines
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > 50)
    return null
  const merged = new Map<string, number>()
  for (const l of lines as { productId?: unknown; quantity?: unknown }[]) {
    if (typeof l?.productId !== "string" || !isQty(l.quantity)) return null
    merged.set(l.productId, (merged.get(l.productId) ?? 0) + l.quantity)
  }
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }))
}

type Bank = { bank: string; number: string; holder: string }
/** BankAccount — 없음(null · 빠짐)은 null, 틀리면 false. 은행은 Settings.banks 안 이름 또는 「기타: …」 · 번호는 숫자 6자리 이상(계약 1.10.0 · 결정 ⑭ — 백엔드 bankOf와 같게) */
function bankOf(v: unknown): Bank | null | false {
  if (v == null) return null
  const b = v as Partial<Bank>
  return isBank(b.bank) &&
    typeof b.number === "string" &&
    /^[0-9-]{6,20}$/.test(b.number) &&
    (b.number.match(/[0-9]/g)?.length ?? 0) >= 6 &&
    isText(b.holder, 1, 30)
    ? { bank: b.bank, number: b.number, holder: b.holder }
    : false
}

// ── 장바구니 ───────────────────────────────────────────────

const CART_ORDER: CartRejectionCode[] = [
  "PRODUCT_NOT_OFFERED",
  "DISCONTINUED",
  "QTY_BELOW_MOQ",
  "QTY_NOT_MULTIPLE",
  "OUT_OF_STOCK",
]
const firstOf = <C extends string>(order: C[], codes: C[]) =>
  order.find((c) => codes.includes(c)) as C

/** 담기 · 수량 판정(A6 · A21) — 걸리는 첫 사유 */
function cartCode(
  acc: StoredAccount,
  p: StoredProduct | undefined,
  quantity: number
): CartRejectionCode | null {
  if (!p || !offered(acc, p)) return "PRODUCT_NOT_OFFERED"
  if (p.discontinued) return "DISCONTINUED"
  if (quantity < p.moq) return "QTY_BELOW_MOQ"
  if (quantity % p.step) return "QTY_NOT_MULTIPLE"
  if (quantity > p.stockQty) return "OUT_OF_STOCK"
  return null
}

function cartOf(acc: StoredAccount): CartItem[] {
  const carts = state().carts
  if (!carts.has(acc.id)) carts.set(acc.id, [])
  return carts.get(acc.id)!
}

function noticeOf(
  acc: StoredAccount,
  p: StoredProduct,
  item: CartItem
): CartLineNotice {
  if (p.discontinued || !offered(acc, p)) return "unavailable"
  // 수량이 지금 MOQ · 주문 단위에 맞지 않음(계약 1.10.0 · D21 — 주문하면 QTY_RULE이라 미리 알린다 · orderable 거짓)
  if (item.quantity < p.moq || item.quantity % p.step) return "qty_rule"
  if (item.quantity > p.stockQty) return "stock_short"
  if (item.pricedAt != null && item.pricedAt !== priceFor(acc, p).packPrice)
    return "price_changed"
  return "none"
}

export function toCart(acc: StoredAccount): Cart {
  const lines: CartLine[] = cartOf(acc).flatMap((item) => {
    const p = productOf(item.productId)
    if (!p) return []
    const packPrice = priceFor(acc, p).packPrice
    return [
      {
        product: toSummary(acc, p),
        quantity: item.quantity,
        lineTotal: packPrice * item.quantity,
        pricedAt: item.pricedAt,
        notice: noticeOf(acc, p, item),
      },
    ]
  })
  // 합계는 주문할 수 있는 줄만 — 주문 불가 줄은 화면이 따로 보인다
  const counted = lines.filter((l) => l.notice !== "unavailable")
  return {
    lines,
    totals: totalsOf(
      counted.map((l) => ({
        packPrice: l.product.price?.packPrice ?? 0,
        quantity: l.quantity,
      }))
    ),
    orderable:
      lines.length > 0 &&
      lines.every((l) => l.notice === "none" || l.notice === "price_changed"),
  }
}

/** 줄마다 판정해 담는다(이미 있으면 수량을 더하고 담는 가격을 지금 가격으로) — 담기 · 재주문이 같이 쓴다 */
function addLines(acc: StoredAccount, lines: Lines): LineRejection[] {
  const cart = cartOf(acc)
  const rejected: LineRejection[] = []
  for (const { productId, quantity } of lines) {
    const p = productOf(productId)
    const have = cart.find((c) => c.productId === productId)
    const code = cartCode(acc, p, (have?.quantity ?? 0) + quantity)
    if (code) {
      rejected.push({ productId, code })
      continue
    }
    const pricedAt = priceFor(acc, p!).packPrice
    if (have)
      Object.assign(have, { quantity: have.quantity + quantity, pricedAt })
    else cart.push({ productId, quantity, pricedAt })
  }
  return rejected
}

export function getCart(cookie: string | undefined): MockResponse<Cart> {
  const g = requireDealer(cookie)
  return g.fail ?? ok(toCart(g.acc))
}

export function addCartLines(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<CartChange, CartRejected | Problem> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const acc = g.acc
  return remember(`cart-add:${acc.id}`, key, body, () => {
    const lines = linesOf(body)
    if (!lines)
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "담을 줄(lines — 1~50줄 · 상품 id · 수량 1 이상)을 보내 주십시오."
      )
    const rejected = addLines(acc, lines)
    if (rejected.length === lines.length)
      return reject(
        "cart",
        409,
        firstOf(
          CART_ORDER,
          rejected.map((r) => r.code)
        ),
        "cart-rejected",
        { rejected }
      )
    return ok({ cart: toCart(acc), rejected })
  })
}

export function setCartQuantity(
  cookie: string | undefined,
  productId: string,
  body: unknown,
  key: string | null
): MockResponse<Cart, CartRejected | Problem> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const acc = g.acc
  return remember(`cart-qty:${acc.id}:${productId}`, key, body, () => {
    const quantity = (body as { quantity?: unknown } | undefined)?.quantity
    if (!isQty(quantity))
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "수량(quantity — 1 이상 정수)을 보내 주십시오."
      )
    const item = cartOf(acc).find((c) => c.productId === productId)
    if (!item)
      return common(
        404,
        "NOT_FOUND",
        "not-found",
        "장바구니에 없는 상품입니다. 장바구니를 새로고침해 주십시오."
      )
    const p = productOf(productId)
    const code = cartCode(acc, p, quantity)
    if (code)
      return reject("cart", 409, code, "cart-rejected", {
        rejected: [{ productId, code }],
      })
    Object.assign(item, { quantity, pricedAt: priceFor(acc, p!).packPrice })
    return ok(toCart(acc))
  })
}

export function removeCartLine(
  cookie: string | undefined,
  productId: string
): MockResponse<Cart> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  state().carts.set(
    g.acc.id,
    cartOf(g.acc).filter((c) => c.productId !== productId)
  )
  return ok(toCart(g.acc))
}

// ── 주문 ───────────────────────────────────────────────────

const ORDER_ORDER: OrderRejected["code"][] = [
  "AGREEMENT_REQUIRED",
  "PAY_METHOD_NOT_ALLOWED",
  "CART_EMPTY",
  "QUOTE_NOT_OFFERED",
  "QUOTE_EXPIRED",
  "QUOTE_ALREADY_CONVERTED",
  "LINES_CHANGED",
  "LINE_UNAVAILABLE",
  "QTY_RULE",
  "OUT_OF_STOCK",
  "PRICE_CHANGED",
  "PAYMENT_NOT_ALLOWED",
  "PAYMENT_MISMATCH",
]

const returnDeadlineOf = (o: StoredOrder) =>
  o.shipment
    ? endOfKstDay(Date.parse(o.shipment.shippedAt), settings.returnPeriodDays)
    : null

/** 지금 할 수 있는 것(계약 OrderAction) — 화면은 이것으로 단추를 보인다(검수 1-3) */
function actionsOf(o: StoredOrder): OrderAction[] {
  const a: OrderAction[] = []
  if (o.status === "awaiting_payment") {
    if (payable(o)) a.push("pay_card")
    a.push("cancel")
  }
  if (o.status === "paid" || o.status === "preparing") a.push("request_cancel")
  const until = returnDeadlineOf(o)
  if (
    o.status === "shipped" &&
    until !== null &&
    now() <= until &&
    o.lines.every((l) => l.returnable)
  )
    a.push("request_return")
  // 거래처가 낸 열린 요청은 담당자 처리 전이면 거둔다(계약 1.10.0 · 6-②) · 무통장 환불 대기면 환불 계좌를 고친다(R16) — 백엔드 actionsOf와 같은 차례
  if (
    (o.status === "cancel_requested" || o.status === "return_requested") &&
    o.claim?.requestedBy === "dealer"
  )
    a.push("withdraw_claim")
  if (o.payment.status === "refund_pending" && o.payment.method === "transfer")
    a.push("refund_account")
  if (o.status !== "awaiting_payment") a.push("reorder")
  return a
}

function toSummaryOf(o: StoredOrder): OrderSummary {
  const awaiting = o.status === "awaiting_payment"
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    placedAt: o.placedAt,
    total: o.totals.total,
    lineCount: o.lines.length,
    firstLineName: o.lines[0]?.name ?? "",
    payment: {
      method: o.payment.method,
      status: o.payment.status,
      amount: o.totals.total,
      depositTo:
        o.payment.method === "transfer" ? { ...settings.depositAccount } : null,
      deadline: awaiting ? o.payment.deadline : null,
      paidAt: o.payment.paidAt,
      failReason: o.payment.failReason,
      // 환불 금액은 주문 합계 전액(A13 — 환불한 때가 있으면) · 영수증은 새 카드 결제부터(계약 1.10.0 · 결정 ⑯ — 백엔드 paymentInfoOf와 같게)
      refundAmount: o.payment.refundedAt ? o.totals.total : null,
      refundedAt: o.payment.refundedAt,
      receiptUrl: o.payment.receiptUrl,
    },
    // 견적에서 온 주문이면 그 견적(계약 1.11.0 · 9 — 목록에 「견적 주문」 링크 · 주문이 취소돼도 남는다)
    quoteId: o.quoteId,
  }
}

export function toOrderDetail(o: StoredOrder): OrderDetail {
  const until = returnDeadlineOf(o)
  return {
    ...toSummaryOf(o),
    lines: o.lines,
    totals: o.totals,
    shipping: o.shipping,
    memo: o.memo,
    priceSource: o.priceSource,
    shipment: o.shipment,
    // 거래처 응답의 환불 계좌는 늘 가린다(계약 1.8.0 RefundAccount · B09 · 결정 R05 — 백엔드 src/shop/rules.ts refundAccountView와 같은 꼴)
    claim: o.claim && {
      kind: o.claim.kind,
      reason: o.claim.reason,
      requestedAt: o.claim.requestedAt,
      requestedBy: o.claim.requestedBy,
      refundAccount: o.claim.refundAccount && {
        ...o.claim.refundAccount,
        number: maskAccountNumber(o.claim.refundAccount.number),
        masked: true,
      },
    },
    // 지난 요청 결과(계약 1.10.0 · 6-① — 완료 · 거절 사유 · 거둠)
    lastClaim: o.lastClaim && { ...o.lastClaim },
    actions: actionsOf(o),
    returnDeadline: until === null ? null : new Date(until).toISOString(),
    // 이력 사건(계약 1.10.0 · 마-11) — 사건이 없는 줄은 상태 바뀜
    history: o.history.map((h) => ({
      status: h.status,
      at: h.at,
      event: h.event ?? "status",
    })),
  }
}

/** 상태를 넘기고 이력에 남긴다 */
export function move(o: StoredOrder, status: OrderStatus) {
  o.status = status
  o.history.push({ status, at: nowIso() })
}

/** 상태가 바뀌지 않는 일을 이력에 한 줄(계약 1.10.0 · 마-11 — 환불 완료 · 송장 고침. 요청 거절 · 거둠은 closeClaim이 돌아간 상태와 함께) */
export function note(
  o: StoredOrder,
  event: "refunded" | "shipment_updated" | "claim_rejected" | "claim_withdrawn"
) {
  o.history.push({ status: o.status, at: nowIso(), event })
}

/** 담당자가 요청을 끝냄(취소 · 반품 완료) — 결과 「완료」(계약 1.10.0 ClaimOutcome done · 백엔드 order_claims outcome done) */
export function finishClaim(o: StoredOrder) {
  if (o.claim)
    o.lastClaim = {
      kind: o.claim.kind,
      outcome: "done",
      reason: null,
      at: nowIso(),
    }
}

/** 열린 요청을 거절 · 거둠으로 닫고 주문을 요청 전 상태로(계약 1.10.0 · 6-① · 6-② — 백엔드 closeClaim과 같게).
 *  열린 요청은 비우고(claim null) 결과는 lastClaim에 · 이력에 사건 줄(그 줄의 상태 = 돌아간 상태) */
export function closeClaim(
  o: StoredOrder,
  outcome: "rejected" | "withdrawn",
  reason: string | null
) {
  const kind =
    o.claim?.kind ?? (o.status === "return_requested" ? "return" : "cancel")
  const back: OrderStatus =
    o.claim?.prevStatus ?? (kind === "return" ? "shipped" : "paid")
  o.status = back
  o.claim = null
  o.lastClaim = { kind, outcome, reason, at: nowIso() }
  note(o, outcome === "rejected" ? "claim_rejected" : "claim_withdrawn")
}

/** 재고 되돌리기(A27 — 거래처 취소 · 자동 취소 · 담당자 취소 완료) */
export function restock(o: StoredOrder) {
  for (const l of o.lines) {
    const p = productOf(l.productId)
    if (p) p.stockQty += l.quantity
  }
}

const accountOf = (id: string) => state().accounts.find((a) => a.id === id)!

export function mailOrder(o: StoredOrder, subject: string, body: string) {
  sendMail(
    noticeTo(accountOf(o.accountId)),
    `[${COMPANY.name}] ${subject} — 주문 ${o.number}`,
    body
  )
}

const ownOrder = (acc: StoredAccount, id: string) =>
  state().orders.find((o) => o.id === id && o.accountId === acc.id)

const ORDER_STATUSES: OrderStatus[] = [
  "awaiting_payment",
  "paid",
  "preparing",
  "shipped",
  "canceled",
  "auto_canceled",
  "cancel_requested",
  "return_requested",
  "returned",
]
const isDate = (v: string | undefined) =>
  v === undefined ||
  (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)))

export function listOrders(
  cookie: string | undefined,
  query: {
    /** 주문번호 · 품목 이름 · 품번 부분 일치(계약 1.10.0 · 단골-06 — 50자 · 주문 때 얼린 줄 기준) */
    q?: string
    status?: string
    from?: string
    to?: string
    page?: number
    size?: number
  }
): MockResponse<OrderPage> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const { q, status, from, to } = query
  if (
    (q !== undefined && q.length > 50) ||
    (status !== undefined && !ORDER_STATUSES.includes(status as OrderStatus)) ||
    !isDate(from) ||
    !isDate(to)
  )
    return common(
      400,
      "BAD_REQUEST",
      "bad-query",
      "상태(status) · 기간(from · to — YYYY-MM-DD) 값을 확인해 주십시오."
    )
  // 기간은 한국 날짜로(A40)
  const day = (iso: string) => kstYymmdd(Date.parse(iso))
  const short = (d: string) => d.slice(2).replaceAll("-", "")
  const rows = state()
    .orders.filter((o) => o.accountId === g.acc.id)
    .filter((o) => !status || o.status === status)
    .filter((o) => !from || day(o.placedAt) >= short(from))
    .filter((o) => !to || day(o.placedAt) <= short(to))
    .filter(
      (o) =>
        !q?.trim() ||
        matches(q, o.number, ...o.lines.flatMap((l) => [l.name, l.sku]))
    )
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt))
  return paginate(rows.map(toSummaryOf), query)
}

export function getOrder(
  cookie: string | undefined,
  id: string
): MockResponse<OrderDetail> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const o = ownOrder(g.acc, id)
  return o
    ? ok(toOrderDetail(o))
    : common(
        404,
        "NOT_FOUND",
        "not-found",
        "주문을 찾을 수 없습니다. 주문 내역에서 다시 찾아 주십시오."
      )
}

/** 주문 때 동의한 약관 판(A37 스냅샷) — 빠지면 빈 목록, 틀리면 null */
function agreementsOf(v: unknown): Agreement[] | null {
  if (v == null) return []
  if (!Array.isArray(v)) return null
  const ok = v.every(
    (a: { doc?: unknown; version?: unknown }) =>
      (a?.doc === "terms" || a?.doc === "privacy") &&
      typeof a.version === "string"
  )
  return ok
    ? (v as Agreement[]).map((a) => ({ doc: a.doc, version: a.version }))
    : null
}

type PlaceBody = {
  source?: { kind?: unknown; quoteId?: unknown }
  shipping?: Record<string, unknown>
  memo?: unknown
  payMethod?: unknown
  expectedTotal?: unknown
  expectedLines?: unknown
  agreements?: unknown
}

type ExpectedLine = { productId: string; quantity: number; packPrice: number }

/** 화면이 본 줄(계약 1.7.0 ExpectedLine) — 틀리거나 같은 상품이 두 번이면 null(400) */
function expectedLinesOf(v: unknown): ExpectedLine[] | null {
  if (!Array.isArray(v)) return null
  const seen = new Set<string>()
  for (const l of v as Partial<Record<keyof ExpectedLine, unknown>>[]) {
    if (
      typeof l?.productId !== "string" ||
      !isQty(l.quantity) ||
      !(
        typeof l.packPrice === "number" &&
        Number.isInteger(l.packPrice) &&
        l.packPrice >= 0
      ) ||
      seen.has(l.productId)
    )
      return null
    seen.add(l.productId)
  }
  return v as ExpectedLine[]
}

/** 주소 — 틀리면 null */
function addressOf(v: Record<string, unknown> | undefined) {
  if (!v) return null
  const { receiver, phone, zip, address, detail } = v
  if (
    !isText(receiver, 1, 30) ||
    !isText(phone, 1, 20) ||
    typeof zip !== "string" ||
    !/^[0-9]{5}$/.test(zip) ||
    !isText(address, 1, 120) ||
    !(detail == null || (typeof detail === "string" && detail.length <= 60))
  )
    return null
  return {
    receiver,
    phone,
    zip,
    address,
    detail: (detail as string | null) ?? null,
  }
}

export function placeOrder(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<OrderDetail, OrderRejected | Problem> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const acc = g.acc
  return remember(`order:${acc.id}`, key, body, () => {
    const b = (body ?? {}) as PlaceBody
    const kind = b.source?.kind
    const shipping = addressOf(b.shipping)
    const agreements = agreementsOf(b.agreements)
    const expected = expectedLinesOf(b.expectedLines)
    if (
      (kind !== "cart" &&
        !(kind === "quote" && typeof b.source?.quoteId === "string")) ||
      !shipping ||
      (b.payMethod !== "transfer" && b.payMethod !== "card") ||
      !(
        typeof b.expectedTotal === "number" && Number.isInteger(b.expectedTotal)
      ) ||
      !(
        b.memo == null ||
        (typeof b.memo === "string" && b.memo.length <= 200)
      ) ||
      !agreements ||
      !expected
    )
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "주문 출처 · 배송지(받는 분 · 연락처 · 우편번호 5자리 · 주소) · 결제 수단 · 화면 합계(expectedTotal) · 화면이 본 줄(expectedLines)을 확인해 주십시오."
      )
    // 필수 동의(terms · privacy)의 지금 판 — 빠지거나 옛 판이면 409 AGREEMENT_REQUIRED(계약 1.10.0 R07 — 가입과 같은 규칙 · 견적 주문은 견적 묶음 문구)
    if (
      settings.documents.some(
        (d) =>
          !agreements.some((a) => a.doc === d.doc && a.version === d.version)
      )
    )
      return reject(
        kind === "quote" ? "quoteOrder" : "order",
        409,
        "AGREEMENT_REQUIRED",
        "order-rejected"
      )
    const method = b.payMethod
    const s = state()

    // 줄 — 장바구니(지금 거래처 가격) 또는 견적서(견적 단가 — A9)
    const quote =
      kind === "quote"
        ? s.quotes.find(
            (q) => q.id === b.source!.quoteId && q.accountId === acc.id
          )
        : undefined
    if (kind === "quote" && !quote)
      return common(
        404,
        "NOT_FOUND",
        "not-found",
        "견적을 찾을 수 없습니다. 견적 내역에서 다시 찾아 주십시오."
      )
    const items =
      kind === "cart"
        ? cartOf(acc).map((c) => {
            const p = productOf(c.productId)
            return {
              p,
              productId: c.productId,
              quantity: c.quantity,
              packPrice: p ? priceFor(acc, p).packPrice : 0,
            }
          })
        : quote!.lines.map((l) => ({
            p: productOf(l.productId),
            productId: l.productId,
            quantity: l.quantity,
            packPrice: l.quotedPackPrice ?? 0,
          }))

    const codes: OrderRejected["code"][] = []
    const hits: Partial<Record<OrderRejected["code"], string[]>> = {}
    const hit = (code: OrderRejected["code"], productId?: string) => {
      if (!codes.includes(code)) codes.push(code)
      if (productId) (hits[code] ??= []).push(productId)
    }
    if (!permissionsOf(acc)[method]) hit("PAY_METHOD_NOT_ALLOWED")
    if (kind === "cart" && !items.length) hit("CART_EMPTY")
    if (quote) {
      const qs = quoteStatusOf(quote)
      // 견적서가 없음 — 아직 · 거절 · 거둠(계약 1.10.0 — 새 코드 없이 QUOTE_NOT_OFFERED)
      if (qs === "requested" || qs === "rejected" || qs === "withdrawn")
        hit("QUOTE_NOT_OFFERED")
      if (qs === "expired") hit("QUOTE_EXPIRED")
      if (qs === "converted") hit("QUOTE_ALREADY_CONVERTED")
    }
    // 화면이 본 줄과 지금 줄(B02 · B03 — 계약 1.7.0): 상품 · 수량이 다르면 LINES_CHANGED(더해짐 · 빠짐 · 수량), 같으면 단가가 다른 줄은 PRICE_CHANGED
    const seen = new Map(expected.map((l) => [l.productId, l]))
    const cur = new Map(items.map((it) => [it.productId, it]))
    const moved = [
      ...items
        .filter((it) => seen.get(it.productId)?.quantity !== it.quantity)
        .map((it) => it.productId),
      ...expected.filter((l) => !cur.has(l.productId)).map((l) => l.productId),
    ]
    for (const id of moved) hit("LINES_CHANGED", id)
    for (const it of items) {
      const p = it.p
      if (!p || p.discontinued || !offered(acc, p))
        hit("LINE_UNAVAILABLE", it.productId)
      // 견적에서 온 주문은 견적 수량 그대로 — MOQ · 주문 단위를 다시 보지 않는다(계약 1.8.0 B05 · Q33). 재고 · 판매 중지 · 공개는 그대로
      else if (kind === "cart" && (it.quantity < p.moq || it.quantity % p.step))
        hit("QTY_RULE", it.productId)
      else if (it.quantity > p.stockQty) hit("OUT_OF_STOCK", it.productId)
    }
    const totals = totalsOf(items)
    // 합계 · 줄 합계 칸이 DB integer — 넘으면 400(B04 · 백엔드 src/shop/orders.ts와 같은 글)
    if (!codes.length && totals.total > INT_MAX)
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        `한 주문의 합계는 ${INT_MAX.toLocaleString("ko-KR")}원을 넘을 수 없습니다 — 나눠서 주문해 주십시오.`
      )
    if (!codes.length) {
      for (const it of items)
        if (seen.get(it.productId)?.packPrice !== it.packPrice)
          hit("PRICE_CHANGED", it.productId)
      if (totals.total !== b.expectedTotal) hit("PRICE_CHANGED")
    }
    if (codes.length) {
      const code = firstOf(ORDER_ORDER, codes)
      // 견적에서 온 주문은 견적 기준 문구(B15 — 견적서 줄은 주문서에서 수정 · 삭제할 수 없다)
      return reject(
        kind === "quote" ? "quoteOrder" : "order",
        409,
        code,
        "order-rejected",
        {
          ...(hits[code] ? { productIds: hits[code] } : {}),
          ...(code === "PRICE_CHANGED" || code === "LINES_CHANGED"
            ? { totals }
            : {}),
        }
      )
    }

    // 접수 — 재고를 뺀다(A27 · 한 번에 판정하고 빼므로 동시 주문은 재고 안에서만 성공)
    for (const it of items) it.p!.stockQty -= it.quantity
    const placed = now()
    const n = s.seq.order++
    const order: StoredOrder = {
      id: `or-${n}`,
      number: `${kstYymmdd(placed)}-${String(n).padStart(4, "0")}`,
      accountId: acc.id,
      status: "awaiting_payment",
      placedAt: new Date(placed).toISOString(),
      lines: items.map(({ p, quantity, packPrice }) => ({
        productId: p!.id,
        sku: p!.sku,
        name: p!.name,
        spec: p!.spec,
        pack: { ...p!.pack },
        packPrice,
        quantity,
        lineTotal: packPrice * quantity,
        returnable: p!.returnable,
      })),
      totals,
      shipping,
      memo: (b.memo as string | null | undefined) ?? null,
      priceSource: kind === "quote" ? "quote" : "cart",
      quoteId: quote?.id ?? null,
      payment: {
        method,
        status: "pending",
        paidAt: null,
        failReason: null,
        deadline: new Date(
          endOfKstDay(placed, settings.transferDeadlineDays)
        ).toISOString(),
        refundedAt: null,
        receiptUrl: null,
      },
      shipment: null,
      claim: null,
      lastClaim: null,
      history: [
        { status: "awaiting_payment", at: new Date(placed).toISOString() },
      ],
      agreements,
    }
    s.orders.push(order)
    if (kind === "cart") s.carts.set(acc.id, [])
    if (quote) Object.assign(quote, { status: "converted", orderId: order.id })
    mailOrder(
      order,
      "주문을 받았습니다",
      method === "transfer"
        ? `입금 계좌 ${settings.depositAccount.bank} ${settings.depositAccount.number}(${settings.depositAccount.holder}) · 금액 ${totals.total}원 · 기한 ${order.payment.deadline}`
        : `카드 결제를 마치면 주문이 확정됩니다 · 금액 ${totals.total}원`
    )
    return ok(toOrderDetail(order), 201)
  })
}

/** 주문 명령 공통 — 내 주문을 찾고(없으면 404) 멱등 키로 감싼다 */
function orderCommand<T>(
  cookie: string | undefined,
  name: string,
  id: string,
  key: string | null,
  body: unknown,
  run: (acc: StoredAccount, o: StoredOrder) => MockResponse<T, Problem>
): MockResponse<T, Problem> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const acc = g.acc
  return remember(`${name}:${acc.id}:${id}`, key, body, () => {
    const o = ownOrder(acc, id)
    return o
      ? run(acc, o)
      : common(
          404,
          "NOT_FOUND",
          "not-found",
          "주문을 찾을 수 없습니다. 주문 내역에서 다시 찾아 주십시오."
        )
  })
}

const actionReject = (code: OrderActionRejected["code"]) =>
  reject("orderAction", 409, code, "order-action-rejected")

/** 바로 취소 — 입금 대기만(A11) */
export function cancelOrder(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<OrderDetail, OrderActionRejected | Problem> {
  // 결제 대행사 흉내(시험 약속 testSetPg · 계약 1.9.0): 카드 입금 대기 주문의 조회가 답하지 않음 → 502 PG_UNAVAILABLE.
  // 재전송 기록(remember) 바깥에서 답한다 — 안에서 답하면 502가 저장돼 같은 키로 다시 보내도 영영 502(기억하지 않음 · 백엔드 Unremembered와 같은 꼴)
  const me = requireDealer(cookie)
  const mine = me.fail ? undefined : ownOrder(me.acc, id)
  if (
    state().pgDown &&
    mine?.status === "awaiting_payment" &&
    mine.payment.method === "card"
  )
    return reject("orderAction", 502, "PG_UNAVAILABLE", "order-action-rejected")
  return orderCommand<OrderDetail>(
    cookie,
    "cancel",
    id,
    key,
    null,
    (_acc, o) => {
      if (o.status !== "awaiting_payment") return actionReject("NOT_CANCELABLE")
      move(o, "canceled")
      o.payment.status = "canceled"
      restock(o)
      mailOrder(o, "주문이 취소되었습니다", "거래처가 입금 전에 취소했습니다.")
      return ok(toOrderDetail(o))
    }
  )
}

type ClaimBody = { reason?: unknown; refundAccount?: unknown }

function claimOf(body: unknown) {
  const b = (body ?? {}) as ClaimBody
  const refund = bankOf(b.refundAccount)
  if (!isText(b.reason, 2, 300) || refund === false) return null
  return { reason: (b.reason as string).trim(), refund }
}

/** 취소 요청 — 결제 완료 · 출고 준비(A11) · 무통장은 환불 계좌(A12) */
export function requestCancel(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null
): MockResponse<OrderDetail, OrderActionRejected | Problem> {
  return orderCommand<OrderDetail>(
    cookie,
    "cancel-request",
    id,
    key,
    body,
    (_acc, o) => {
      const c = claimOf(body)
      if (!c)
        return common(
          400,
          "BAD_REQUEST",
          "bad-request",
          "사유(2~300자)와 환불 계좌 형식을 확인해 주십시오."
        )
      if (o.status === "cancel_requested")
        return actionReject("ALREADY_REQUESTED")
      if (o.status !== "paid" && o.status !== "preparing")
        return actionReject("NOT_REQUESTABLE")
      if (o.payment.method === "transfer" && !c.refund)
        return actionReject("REFUND_ACCOUNT_REQUIRED")
      o.claim = {
        kind: "cancel",
        reason: c.reason,
        refundAccount: c.refund,
        requestedAt: nowIso(),
        requestedBy: "dealer",
        prevStatus: o.status,
      }
      move(o, "cancel_requested")
      return ok(toOrderDetail(o))
    }
  )
}

/** 반품 요청 — 출고 완료 · 7일 안(A32) · 반품 불가 품목 없음(A42) · 무통장은 환불 계좌 */
export function requestReturn(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null
): MockResponse<OrderDetail, OrderActionRejected | Problem> {
  return orderCommand<OrderDetail>(
    cookie,
    "return-request",
    id,
    key,
    body,
    (_acc, o) => {
      const c = claimOf(body)
      if (!c)
        return common(
          400,
          "BAD_REQUEST",
          "bad-request",
          "사유(2~300자)와 환불 계좌 형식을 확인해 주십시오."
        )
      if (o.status === "return_requested")
        return actionReject("ALREADY_REQUESTED")
      if (o.status !== "shipped") return actionReject("NOT_REQUESTABLE")
      if (now() > (returnDeadlineOf(o) ?? 0))
        return actionReject("RETURN_PERIOD_OVER")
      if (o.lines.some((l) => !l.returnable))
        return actionReject("NON_RETURNABLE")
      if (o.payment.method === "transfer" && !c.refund)
        return actionReject("REFUND_ACCOUNT_REQUIRED")
      o.claim = {
        kind: "return",
        reason: c.reason,
        refundAccount: c.refund,
        requestedAt: nowIso(),
        requestedBy: "dealer",
        prevStatus: o.status,
      }
      move(o, "return_requested")
      return ok(toOrderDetail(o))
    }
  )
}

/** 요청 거두기(계약 1.10.0 · 6-②) — 거래처가 낸 열린 요청만 · 담당자가 처리했거나 열린 요청이 없으면 409 CLAIM_CLOSED · 요청 전 상태로 · 이력 claim_withdrawn */
export function withdrawClaim(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<OrderDetail, OrderActionRejected | Problem> {
  return orderCommand<OrderDetail>(
    cookie,
    "claim-withdraw",
    id,
    key,
    null,
    (_acc, o) => {
      if (
        (o.status !== "cancel_requested" && o.status !== "return_requested") ||
        o.claim?.requestedBy !== "dealer"
      )
        return actionReject("CLAIM_CLOSED")
      closeClaim(o, "withdrawn", null)
      return ok(toOrderDetail(o))
    }
  )
}

/** 이 세션의 비밀번호 다시 확인이 살아 있나(계약 1.9.0 · 10분 — lib/mock/account.ts reauthUntil과 같은 규칙) */
const reauthed = (cookie: string | undefined) => {
  const until = cookie ? reauths().get(cookie) : undefined
  return until !== undefined && now() < until
}

/** 환불 계좌 고치기(계약 1.10.0 · R16) — 무통장 · 결제 환불 대기만(아니면 409 REFUND_ACCOUNT_LOCKED) · 다시 확인 뒤 10분 안에만.
 *  차례 401 → 403(승인) → 403(다시 확인) → 400 → 404 → 409(백엔드 updateRefundAccount와 같게) */
export function updateRefundAccount(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null
): MockResponse<OrderDetail, OrderActionRejected | AuthRejected | Problem> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  if (!reauthed(cookie))
    return reject("auth", 403, "REAUTH_REQUIRED", "auth-rejected")
  const refund = bankOf(body)
  if (!refund)
    return common(
      400,
      "BAD_REQUEST",
      "bad-request",
      "환불 계좌(은행 · 계좌 번호 · 예금주)를 확인해 주십시오."
    )
  return orderCommand<OrderDetail>(
    cookie,
    "refund-account",
    id,
    key,
    body,
    (_acc, o) => {
      if (
        o.payment.status !== "refund_pending" ||
        o.payment.method !== "transfer"
      )
        return actionReject("REFUND_ACCOUNT_LOCKED")
      if (o.claim) o.claim.refundAccount = refund
      return ok(toOrderDetail(o))
    }
  )
}

/** 재주문 — 지금 가격 · 지금 판매 가능으로 장바구니에(A14). 못 담은 줄은 사유와 함께(모두 못 담아도 200) */
export function reorder(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<CartChange, Problem> {
  return orderCommand<CartChange>(
    cookie,
    "reorder",
    id,
    key,
    null,
    (acc, o) => {
      const rejected = addLines(
        acc,
        o.lines.map((l) => ({ productId: l.productId, quantity: l.quantity }))
      )
      return ok({ cart: toCart(acc), rejected })
    }
  )
}

// ── 카드 결제(W1은 목 결제 창 — PG는 W4b) ─────────────────────

/** 카드로 결제할 수 있는가 — 결제 대기 · 카드 · 아직 결제 안 됨 · **결제 기한 안**(자동 취소 작업이 돌기 전 틈을 막는다 — 사용자 결정 2026-10-24) */
const payable = (o: StoredOrder) =>
  o.status === "awaiting_payment" &&
  o.payment.method === "card" &&
  o.payment.status !== "paid" &&
  now() <= Date.parse(o.payment.deadline)

export function startCardPayment(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<PaymentSession, OrderRejected | Problem> {
  return orderCommand<PaymentSession>(
    cookie,
    "pay-start",
    id,
    key,
    null,
    (_acc, o) =>
      payable(o)
        ? ok({ checkoutUrl: `/checkout/pay/${o.id}`, amount: o.totals.total })
        : reject("order", 409, "PAYMENT_NOT_ALLOWED", "order-rejected")
  )
}

/** 결제 결과 — 성공이면 결제 완료, 실패면 결제 실패(주문은 결제 대기로 남아 다시 결제 — A39), 창을 닫으면 그대로 */
export function confirmCardPayment(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null
): MockResponse<OrderDetail, OrderRejected | Problem> {
  return orderCommand<OrderDetail>(
    cookie,
    "pay-confirm",
    id,
    key,
    body,
    (_acc, o) => {
      const b = (body ?? {}) as {
        result?: unknown
        amount?: unknown
        failReason?: unknown
      }
      if (
        !["success", "fail", "cancel"].includes(b.result as string) ||
        typeof b.amount !== "number"
      )
        return common(
          400,
          "BAD_REQUEST",
          "bad-request",
          "결과(result — success · fail · cancel)와 금액(amount)을 보내 주십시오."
        )
      if (!payable(o))
        return reject("order", 409, "PAYMENT_NOT_ALLOWED", "order-rejected")
      if (b.amount !== o.totals.total)
        return reject("order", 409, "PAYMENT_MISMATCH", "order-rejected")
      if (b.result === "success") {
        Object.assign(o.payment, {
          status: "paid",
          paidAt: nowIso(),
          failReason: null,
          // 카드 영수증(계약 1.10.0 · 단골-15) — 실제는 결제 대행사 승인 응답의 receipt.url. 목은 예약 도메인(RFC 2606)의 견본 주소
          receiptUrl: `https://example.com/receipt/${o.number}`,
        })
        move(o, "paid")
        mailOrder(
          o,
          "결제가 끝났습니다",
          `카드 결제 ${o.totals.total}원이 승인되었습니다.`
        )
      } else if (b.result === "fail")
        Object.assign(o.payment, {
          status: "failed",
          failReason:
            typeof b.failReason === "string"
              ? b.failReason
              : "카드사가 결제를 거절했습니다",
        })
      return ok(toOrderDetail(o))
    }
  )
}

// ── 결제 내역 · 내 거래 수 ───────────────────────────────────

export function listPayments(
  cookie: string | undefined,
  query: { page?: number; size?: number }
): MockResponse<PaymentPage> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const rows = state()
    .orders.filter((o) => o.accountId === g.acc.id)
    .map((o) => ({
      orderId: o.id,
      orderNumber: o.number,
      method: o.payment.method,
      status: o.payment.status,
      amount: o.totals.total,
      at: o.payment.paidAt ?? o.placedAt,
    }))
    .sort((a, b) => b.at.localeCompare(a.at))
  return paginate(rows, query)
}

export function getMySummary(
  cookie: string | undefined
): MockResponse<MySummary> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const s = state()
  const mine = s.orders.filter((o) => o.accountId === g.acc.id)
  const count = (st: OrderStatus) => mine.filter((o) => o.status === st).length
  return ok({
    quotesInProgress: s.quotes.filter(
      (q) =>
        q.accountId === g.acc.id &&
        ["requested", "offered"].includes(quoteStatusOf(q))
    ).length,
    awaitingPayment: count("awaiting_payment"),
    shipping: count("shipped"),
    cartLines: cartOf(g.acc).length,
  })
}
