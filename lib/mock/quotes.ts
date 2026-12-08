// 목 API — 견적함 · 견적 요청 · 견적 내역 · 견적서(contract/openapi.yaml 「장바구니」의 견적함 · 「견적」)
// 규칙(A8 · Q8 · Q18): 견적 권한이 있는 등급만(A18) · 목록 상품만 · 수량 규칙은 보되 재고는 보지 않는다 · 보내면 견적함을 비운다 ·
//   유효기한이 지난 견적서는 조회 때 expired · 주문 전환은 POST /orders(source=quote — lib/mock/commerce.ts)
import "server-only"

import type {
  Problem,
  QuoteBasket,
  QuoteBasketLineNotice,
  QuoteDetail,
  QuoteLineNotice,
  QuoteOfferRecord,
  QuotePage,
  QuoteRef,
  QuoteRejected,
  QuoteSummary,
} from "@/lib/api/types"

import { QTY_MAX, linesOf, totalsOf } from "./commerce"
import { type MockResponse, ok } from "./http"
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
  type BasketItem,
  type StoredAccount,
  type StoredProduct,
  type StoredQuote,
  kstYymmdd,
  lineSnapshotOf,
  liveQuoteOrderId,
  now,
  nowIso,
  quoteStatusOf,
  state,
} from "./store"

const productOf = (id: string) => state().products.find((p) => p.id === id)

/** 견적 줄 판정 — 열리지 않음 · 판매 중지 → LINE_UNAVAILABLE, 수량 규칙 → QTY_RULE(재고는 보지 않는다 — Q8) */
function quoteLineCode(
  acc: StoredAccount,
  p: StoredProduct | undefined,
  quantity: number
): "LINE_UNAVAILABLE" | "QTY_RULE" | null {
  if (!p || p.discontinued || !offered(acc, p)) return "LINE_UNAVAILABLE"
  // 1억 넘는 수량도 수량 규칙(B04 — 백엔드 src/shop/quotes.ts와 같게)
  if (quantity < p.moq || quantity % p.step || quantity > QTY_MAX)
    return "QTY_RULE"
  return null
}

function basketOf(acc: StoredAccount): BasketItem[] {
  const b = state().baskets
  if (!b.has(acc.id)) b.set(acc.id, [])
  return b.get(acc.id)!
}

/** 견적함 줄 알림(계약 1.12.0 · 6차 고침 10) — 장바구니 noticeOf와 같은 차례(unavailable → qty_rule → stock_short) · 담은 가격이 없어 price_changed 없음.
 *  unavailable · qty_rule은 견적 요청하면 409(quoteLineCode) · stock_short는 알림만(견적은 재고를 보지 않는다 — Q8) — 백엔드 src/shop/rules.ts noticeOf와 같다 */
function basketNoticeOf(
  acc: StoredAccount,
  p: StoredProduct,
  quantity: number
): QuoteBasketLineNotice {
  if (p.discontinued || !offered(acc, p)) return "unavailable"
  if (quantity < p.moq || quantity % p.step) return "qty_rule"
  if (quantity > p.stockQty) return "stock_short"
  return "none"
}

function toBasket(acc: StoredAccount): QuoteBasket {
  return {
    lines: basketOf(acc).flatMap((item) => {
      const p = productOf(item.productId)
      return p
        ? [
            {
              product: toSummary(acc, p),
              quantity: item.quantity,
              notice: basketNoticeOf(acc, p, item.quantity),
            },
          ]
        : []
    }),
  }
}

export function getQuoteBasket(
  cookie: string | undefined
): MockResponse<QuoteBasket> {
  const g = requireDealer(cookie)
  return g.fail ?? ok(toBasket(g.acc))
}

/** 견적함에 담기 — 권한 없음이면 409 QUOTE_NOT_ALLOWED. 한 줄이라도 걸리면 아무것도 담지 않는다 */
export function addQuoteBasketLines(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<QuoteBasket, QuoteRejected | Problem> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const acc = g.acc
  return remember(`basket-add:${acc.id}`, key, body, () => {
    const lines = linesOf(body)
    if (!lines)
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "담을 줄(lines — 1~50줄 · 상품 id · 수량 1 이상)을 보내 주십시오."
      )
    if (!permissionsOf(acc).quote)
      return reject("quote", 409, "QUOTE_NOT_ALLOWED", "quote-rejected")
    const basket = basketOf(acc)
    const merged = lines.map((l) => ({
      ...l,
      quantity:
        (basket.find((b) => b.productId === l.productId)?.quantity ?? 0) +
        l.quantity,
    }))
    const codes = merged.map((l) =>
      quoteLineCode(acc, productOf(l.productId), l.quantity)
    )
    const code = codes.includes("LINE_UNAVAILABLE")
      ? "LINE_UNAVAILABLE"
      : codes.includes("QTY_RULE")
        ? "QTY_RULE"
        : null
    if (code) return reject("quote", 409, code, "quote-rejected")
    for (const l of merged) {
      const have = basket.find((b) => b.productId === l.productId)
      if (have) have.quantity = l.quantity
      else basket.push({ ...l })
    }
    return ok(toBasket(acc))
  })
}

/** 견적함 수량 바꾸기(v0.5) — 수량 규칙만 본다(재고는 보지 않는다 — Q8). 없는 줄은 404 */
export function setQuoteBasketQuantity(
  cookie: string | undefined,
  productId: string,
  body: unknown,
  key: string | null
): MockResponse<QuoteBasket, QuoteRejected | Problem> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const acc = g.acc
  return remember(`basket-qty:${acc.id}:${productId}`, key, body, () => {
    const quantity = (body as { quantity?: unknown } | undefined)?.quantity
    if (!(
      typeof quantity === "number" &&
      Number.isInteger(quantity) &&
      quantity >= 1
    ))
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "수량(quantity — 1 이상 정수)을 보내 주십시오."
      )
    if (!permissionsOf(acc).quote)
      return reject("quote", 409, "QUOTE_NOT_ALLOWED", "quote-rejected")
    const item = basketOf(acc).find((b) => b.productId === productId)
    if (!item)
      return common(
        404,
        "NOT_FOUND",
        "not-found",
        "견적함에 없는 상품입니다. 견적함을 새로고침해 주십시오."
      )
    const code = quoteLineCode(acc, productOf(productId), quantity)
    if (code) return reject("quote", 409, code, "quote-rejected")
    item.quantity = quantity
    return ok(toBasket(acc))
  })
}

export function removeQuoteBasketLine(
  cookie: string | undefined,
  productId: string
): MockResponse<QuoteBasket> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  state().baskets.set(
    g.acc.id,
    basketOf(g.acc).filter((b) => b.productId !== productId)
  )
  return ok(toBasket(g.acc))
}

// ── 견적 ───────────────────────────────────────────────────

function toQuoteSummary(q: StoredQuote): QuoteSummary {
  const priced = q.lines.every((l) => l.quotedPackPrice != null)
  return {
    id: q.id,
    number: q.number,
    status: quoteStatusOf(q),
    requestedAt: q.requestedAt,
    lineCount: q.lines.length,
    // 요청 때 사본(1.12.0) — 상품을 고치거나 지워도 그대로
    firstLineName: q.lines[0]?.name ?? "",
    validUntil: q.validUntil,
    // 차수 · 마지막 견적서를 보낸 때 · 바로 앞 판 합계(계약 1.10.0 왕복-16 — 차수 2 이상일 때만)
    revision: q.revision,
    offeredAt: q.offeredAt,
    previousTotal: q.revision >= 2 ? q.previousTotal : null,
    total: priced
      ? totalsOf(
          q.lines.map((l) => ({
            packPrice: l.quotedPackPrice!,
            quantity: l.quantity,
          }))
        ).total
      : null,
  }
}

/** 지금 이 수량으로 주문할 수 있는가(v0.6) — 주문 판정(lib/mock/commerce.ts placeOrder)의 품목 규칙과 같은 순서. 끝난 견적은 늘 none */
function quoteNoticeOf(
  acc: StoredAccount,
  q: StoredQuote,
  p: StoredProduct,
  quantity: number
): QuoteLineNotice {
  const status = quoteStatusOf(q)
  // 전환됨 · 기한 지남 · 거절 · 거둠은 주문할 일이 없다(계약 QuoteLineNotice — 늘 none)
  if (status !== "requested" && status !== "offered") return "none"
  if (p.discontinued || !offered(acc, p)) return "unavailable"
  if (quantity > p.stockQty) return "stock_short"
  return "none"
}

/** 다시 요청할 수 있는 상태(계약 1.11.0 · 6 가) — 거절 · 거둠 · 기한 지남 */
const REQUOTABLE = ["rejected", "withdrawn", "expired"]

/** 이 견적에서 다시 요청한 새 견적(견적 하나에 한 번) */
const nextQuoteOf = (q: StoredQuote) =>
  state().quotes.find((x) => x.previousQuoteId === q.id)

const refOf = (q: StoredQuote | undefined): QuoteRef | null =>
  q ? { id: q.id, number: q.number, status: quoteStatusOf(q) } : null

/** 견적서 판 기록(계약 1.11.0 · 8) — 최근 판부터 · 합계는 견적 수량으로 다시 셈 · 보낸 관리자는 주지 않는다 · 답은 판마다(목 데이터 판은 마지막 판만 견적의 답) — 백엔드 offerRecords와 같은 규칙 */
function offerRecordsOf(q: StoredQuote): QuoteOfferRecord[] {
  const qty = new Map(q.lines.map((l) => [l.productId, l.quantity]))
  return q.offers
    .map((v, i) => ({
      no: i + 1,
      sentAt: v.sentAt,
      validUntil: v.validUntil,
      total: totalsOf(
        v.lines.map((l) => ({
          packPrice: l.quotedPackPrice,
          quantity: qty.get(l.productId) ?? 0,
        }))
      ).total,
      reply:
        v.reply !== undefined
          ? v.reply
          : i === q.offers.length - 1
            ? q.reply
            : null,
      lines: v.lines.map((l) => ({ ...l })),
    }))
    .reverse()
}

/** 견적 상세 — 견적 단가 옆에 지금 공급가(비교 · 해석) · 품목마다 주문할 수 있는지(v0.6 — 재고 모자람 · 판매 중지면 전환을 막는다) */
export function toQuoteDetail(acc: StoredAccount, q: StoredQuote): QuoteDetail {
  const priced = q.lines.every((l) => l.quotedPackPrice != null)
  // 줄은 언제나 견적 줄에서(1.12.0 — 품목 글은 요청 때 사본 · 상품이 없어도 빠지지 않는다) · 지금 상태(가격 · 알림)는 지금 상품으로 —
  //   상품이 없으면 currentPrice null · notice unavailable(끝난 견적은 none) — 백엔드 toQuoteDetail과 같은 규칙
  const active = ["requested", "offered"].includes(quoteStatusOf(q))
  const lines = q.lines.map((l) => {
    const p = productOf(l.productId)
    return {
      productId: l.productId,
      sku: l.sku,
      name: l.name,
      spec: l.spec,
      pack: { ...l.pack },
      quantity: l.quantity,
      quotedPackPrice: l.quotedPackPrice,
      currentPrice: p && offered(acc, p) ? priceFor(acc, p) : null,
      notice: p
        ? quoteNoticeOf(acc, q, p, l.quantity)
        : active
          ? ("unavailable" as const)
          : ("none" as const),
    }
  })
  return {
    ...toQuoteSummary(q),
    lines,
    memo: q.memo,
    totals: priced
      ? totalsOf(
          q.lines.map((l) => ({
            packPrice: l.quotedPackPrice!,
            quantity: l.quantity,
          }))
        )
      : null,
    // 전환한 주문 — 취소되면 null(견적은 견적서 보냄으로 돌아간다 · 계약 1.10.0 9-⑤ · 결정 ⑧)
    orderId: liveQuoteOrderId(q),
    // 담당자 답(견적서와 함께 · 9-②) · 거절 사유(거절일 때 · 9-①)
    reply: q.reply,
    rejectReason: q.status === "rejected" ? q.rejectReason : null,
    canConvert:
      quoteStatusOf(q) === "offered" && lines.every((l) => l.notice === "none"),
    // 같은 품목으로 다시 요청(계약 1.11.0 · 6 가) — 끝남 · 아직 다시 요청하지 않음 · 견적 권한. 품목 판정은 보내야 안다
    canRequote:
      REQUOTABLE.includes(quoteStatusOf(q)) &&
      !nextQuoteOf(q) &&
      permissionsOf(acc).quote,
    previousQuote: refOf(
      state().quotes.find((x) => x.id === q.previousQuoteId)
    ),
    nextQuote: refOf(nextQuoteOf(q)),
    offers: offerRecordsOf(q),
  }
}

const QUOTE_STATUSES = [
  "requested",
  "offered",
  "converted",
  "expired",
  "rejected",
  "withdrawn",
]

export function listQuotes(
  cookie: string | undefined,
  query: { status?: string; page?: number; size?: number }
): MockResponse<QuotePage> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  if (query.status !== undefined && !QUOTE_STATUSES.includes(query.status))
    return common(
      400,
      "BAD_REQUEST",
      "bad-query",
      "상태(status) 값을 확인해 주십시오."
    )
  const rows = state()
    .quotes.filter((q) => q.accountId === g.acc.id)
    .filter((q) => !query.status || quoteStatusOf(q) === query.status)
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
  return paginate(rows.map(toQuoteSummary), query)
}

export function getQuote(
  cookie: string | undefined,
  id: string
): MockResponse<QuoteDetail> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const q = state().quotes.find((x) => x.id === id && x.accountId === g.acc.id)
  return q
    ? ok(toQuoteDetail(g.acc, q))
    : common(
        404,
        "NOT_FOUND",
        "not-found",
        "견적을 찾을 수 없습니다. 견적 내역에서 다시 찾아 주십시오."
      )
}

/** 견적 요청 — 견적함의 품목 · 수량 + 메모(A8). 보내면 견적함을 비운다 */
export function requestQuote(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<QuoteDetail, QuoteRejected | Problem> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const acc = g.acc
  return remember(`quote:${acc.id}`, key, body, () => {
    const memo = (body as { memo?: unknown } | undefined)?.memo
    if (!(memo == null || (typeof memo === "string" && memo.length <= 500)))
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "메모(memo)는 500자까지입니다."
      )
    if (!permissionsOf(acc).quote)
      return reject("quote", 409, "QUOTE_NOT_ALLOWED", "quote-rejected")
    const basket = basketOf(acc)
    if (!basket.length)
      return reject("quote", 409, "BASKET_EMPTY", "quote-rejected")
    const codes = basket.map((b) =>
      quoteLineCode(acc, productOf(b.productId), b.quantity)
    )
    if (codes.includes("LINE_UNAVAILABLE"))
      return reject("quote", 409, "LINE_UNAVAILABLE", "quote-rejected")
    if (codes.includes("QTY_RULE"))
      return reject("quote", 409, "QTY_RULE", "quote-rejected")
    const s = state()
    const n = s.seq.quote++
    const q: StoredQuote = {
      id: `qt-${n}`,
      number: `Q${kstYymmdd(now())}-${String(n).padStart(3, "0")}`,
      accountId: acc.id,
      status: "requested",
      requestedAt: nowIso(),
      memo: typeof memo === "string" && memo.trim() ? memo.trim() : null,
      validUntil: null,
      orderId: null,
      // 요청 때 사본(1.12.0) — 위 판정이 상품이 있음을 보았다
      lines: basket.map((b) => ({
        ...b,
        quotedPackPrice: null,
        ...lineSnapshotOf(productOf(b.productId)!),
      })),
      reply: null,
      rejectReason: null,
      revision: 0,
      offeredAt: null,
      previousTotal: null,
      offers: [],
      previousQuoteId: null,
    }
    s.quotes.push(q)
    s.baskets.set(acc.id, [])
    return ok(toQuoteDetail(acc, q), 201)
  })
}

/** 같은 품목으로 다시 요청(계약 1.11.0 requoteQuote · 6 가) — 거절 · 거둠 · 기한 지난 견적의 줄 순서 · 품목 · 수량 그대로 새 견적(새 번호 · 요청됨 · 차수 0).
 *  견적함은 건드리지 않는다. 견적 하나에 한 번(두 번째는 409 NOT_REQUOTABLE + nextQuoteId). 줄 판정은 견적 요청과 같고 한 줄이라도 걸리면 통째로 거절.
 *  거절 차례(계약 설명): 404 → NOT_REQUOTABLE → QUOTE_NOT_ALLOWED → LINE_UNAVAILABLE → QTY_RULE. 글은 requote 묶음(견적함에서 다시 요청하라는 안내) */
export function requoteQuote(
  cookie: string | undefined,
  id: string,
  body: unknown,
  key: string | null
): MockResponse<QuoteDetail, QuoteRejected | Problem> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const acc = g.acc
  return remember(`requote:${acc.id}:${id}`, key, body, () => {
    const memo = (body as { memo?: unknown } | undefined)?.memo
    if (!(memo == null || (typeof memo === "string" && memo.length <= 500)))
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "메모(memo)는 500자까지입니다."
      )
    const s = state()
    const old = s.quotes.find((x) => x.id === id && x.accountId === acc.id)
    if (!old)
      return common(
        404,
        "NOT_FOUND",
        "not-found",
        "견적을 찾을 수 없습니다. 견적 내역에서 다시 찾아 주십시오."
      )
    const next = nextQuoteOf(old)
    if (next || !REQUOTABLE.includes(quoteStatusOf(old)))
      return reject(
        "requote",
        409,
        "NOT_REQUOTABLE",
        "quote-rejected",
        next ? { nextQuoteId: next.id } : undefined
      )
    if (!permissionsOf(acc).quote)
      return reject("requote", 409, "QUOTE_NOT_ALLOWED", "quote-rejected")
    const codes = old.lines.map((l) =>
      quoteLineCode(acc, productOf(l.productId), l.quantity)
    )
    if (codes.includes("LINE_UNAVAILABLE"))
      return reject("requote", 409, "LINE_UNAVAILABLE", "quote-rejected")
    if (codes.includes("QTY_RULE"))
      return reject("requote", 409, "QTY_RULE", "quote-rejected")
    const n = s.seq.quote++
    const q: StoredQuote = {
      id: `qt-${n}`,
      number: `Q${kstYymmdd(now())}-${String(n).padStart(3, "0")}`,
      accountId: acc.id,
      status: "requested",
      requestedAt: nowIso(),
      memo: typeof memo === "string" && memo.trim() ? memo.trim() : null,
      validUntil: null,
      orderId: null,
      // 다시 요청도 새 요청 — 그 순간의 상품 값을 사본으로(옛 견적의 사본을 물려받지 않는다 · 1.12.0)
      lines: old.lines.map((l) => ({
        productId: l.productId,
        quantity: l.quantity,
        quotedPackPrice: null,
        ...lineSnapshotOf(productOf(l.productId)!),
      })),
      reply: null,
      rejectReason: null,
      revision: 0,
      offeredAt: null,
      previousTotal: null,
      offers: [],
      previousQuoteId: old.id,
    }
    s.quotes.push(q)
    return ok(toQuoteDetail(acc, q), 201)
  })
}

/** 견적 요청 거두기(계약 1.10.0 withdrawQuote · 9-③) — 요청됨만. 견적서 보냄 · 전환 · 거절 · 이미 거둠은 409 QUOTE_CLOSED */
export function withdrawQuote(
  cookie: string | undefined,
  id: string,
  key: string | null
): MockResponse<QuoteDetail, QuoteRejected | Problem> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const acc = g.acc
  return remember(`quote-withdraw:${acc.id}:${id}`, key, null, () => {
    const q = state().quotes.find((x) => x.id === id && x.accountId === acc.id)
    if (!q)
      return common(
        404,
        "NOT_FOUND",
        "not-found",
        "견적을 찾을 수 없습니다. 견적 내역에서 다시 찾아 주십시오."
      )
    if (quoteStatusOf(q) !== "requested")
      return reject("quote", 409, "QUOTE_CLOSED", "quote-rejected")
    q.status = "withdrawn"
    return ok(toQuoteDetail(acc, q))
  })
}
