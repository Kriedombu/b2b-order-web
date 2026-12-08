// 시험 약속(contract/openapi.yaml x-test-only) — 시계 · 입금 기한 작업 · 보낸 메일 · 담당자 동작 여섯
// 라우트(app/api/review/**)가 검토 모드에서만 부른다(일반 빌드 404 — check:review-off). 담당자 동작의 실제 연산은 어드민 레포(x-planned)
// 상태 전이표(A41)에 없는 전이는 409 TRANSITION_NOT_ALLOWED(시험 약속 전용 code — 계약 거절 enum 밖)
import "server-only"

import type { OrderStatus } from "@/lib/api/types"

import {
  finishClaim,
  mailOrder,
  maskAccountNumber,
  move,
  note,
  restock,
  totalsOf,
} from "./commerce"
import { type MockResponse, ok, problem } from "./http"
import { common } from "./service"
import {
  CARRIERS,
  type StoredMail,
  grades,
  now,
  nowIso,
  quoteStatusOf,
  noticeTo,
  sendMail,
  state,
} from "./store"
import { COMPANY } from "@/lib/site"

const DAY = 86_400_000
const done = (): MockResponse<null> => ({ status: 204, ok: true, body: null })
const bad = (detail: string) =>
  common(400, "BAD_REQUEST", "bad-request", detail)
const notFound = (what: string) =>
  common(404, "NOT_FOUND", "not-found", `${what}이 없습니다.`)
const notAllowed = (detail: string) =>
  problem(
    409,
    "TRANSITION_NOT_ALLOWED",
    "transition-not-allowed",
    "지금 상태에서는 할 수 없습니다",
    detail
  )

// ── 시계 · 작업 · 메일 ──────────────────────────────────────

/** 시계 — at이면 그 시각으로 고정, shiftDays면 지금에서 옮김(고정이면 고정 시각을 옮김), 둘 다 없으면 실제 시각 */
/** 검토 막대가 보이는 목 시계 — 계약 밖(검토 도구). 옮긴 날수는 실제 시각과의 차이 */
export function clockNow(): { now: string; shiftDays: number } {
  const t = now()
  return {
    now: new Date(t).toISOString(),
    shiftDays: Math.round((t - Date.now()) / DAY),
  }
}

/** 결제 대행사 흉내(시험 약속 testSetPg · 계약 1.9.0) — down이면 카드 입금 대기 바로 취소의 조회가 답하지 않는 것처럼. 처음으로(testReset)가 끈다 */
export function setPg(body: unknown): MockResponse<null> {
  const down = (body as { down?: unknown } | undefined)?.down
  if (typeof down !== "boolean") return bad("down은 true · false입니다.")
  state().pgDown = down
  return done()
}

export function setClock(body: unknown): MockResponse<{ now: string }> {
  const b = (body ?? {}) as { at?: unknown; shiftDays?: unknown }
  const c = state().clock
  if (typeof b.at === "string") {
    const t = Date.parse(b.at)
    if (Number.isNaN(t)) return bad("시각(at)은 ISO 8601입니다.")
    c.fixed = t
  } else if (typeof b.shiftDays === "number" && Number.isFinite(b.shiftDays)) {
    if (c.fixed !== null) c.fixed += b.shiftDays * DAY
    else c.shift += b.shiftDays * DAY
  } else if (b.at == null && b.shiftDays == null) {
    c.fixed = null
    c.shift = 0
  } else return bad("at(시각) 또는 shiftDays(날수)를 보내 주십시오.")
  return ok({ now: nowIso() })
}

/** 입금 기한 작업(R26 · A27 · A40) — 기한이 지난 결제 대기 주문을 자동 취소하고 재고를 되돌린다(실제로는 주기 작업) */
export function runExpireJob(): MockResponse<{ canceled: number }> {
  let canceled = 0
  for (const o of state().orders) {
    if (
      o.status !== "awaiting_payment" ||
      now() <= Date.parse(o.payment.deadline)
    )
      continue
    move(o, "auto_canceled")
    o.payment.status = "canceled"
    restock(o)
    mailOrder(
      o,
      "입금 기한이 지나 주문이 취소되었습니다",
      `결제 기한 ${o.payment.deadline}까지 결제가 확인되지 않았습니다.`
    )
    canceled++
  }
  return ok({ canceled })
}

export function listMails(): MockResponse<StoredMail[]> {
  return ok(state().mails.map((m) => ({ ...m })))
}

// ── 담당자 동작 ─────────────────────────────────────────────

const isMoney = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0

/** 가격 바꾸기 — 기본가 · 거래처 상품별 공급가(null이면 지움) · 거래처 할인율(어드민 setAccountPricing · updateProduct) */
export function setPrice(body: unknown): MockResponse<null> {
  const b = (body ?? {}) as Record<string, unknown>
  const s = state()
  const p = s.products.find((x) => x.id === b.productId)
  if (!p) return notFound("상품")
  if (b.listPrice != null) {
    if (!isMoney(b.listPrice) || b.listPrice === 0)
      return bad("기본가(listPrice)는 1 이상 정수(원)입니다.")
    p.listPrice = b.listPrice
  }
  if (b.accountId != null) {
    const a = s.accounts.find((x) => x.id === b.accountId)
    if (!a) return notFound("거래처")
    if ("contractPrice" in b) {
      if (b.contractPrice === null) delete a.contractPrices[p.id]
      else if (isMoney(b.contractPrice) && b.contractPrice > 0)
        a.contractPrices[p.id] = b.contractPrice
      else
        return bad(
          "상품별 공급가(contractPrice)는 1 이상 정수(원) 또는 null입니다."
        )
    }
    if ("discountRate" in b && b.discountRate !== null) {
      const r = b.discountRate
      if (typeof r !== "number" || r < 0 || r >= 1)
        return bad("할인율(discountRate)은 0 이상 1 미만입니다.")
      a.discountRate = r
    }
  }
  return done()
}

/** 상품 바꾸기 — 재고 · 판매 중지 · MOQ · 주문 단위(어드민 updateProduct). MOQ는 주문 단위의 배수(A6) */
export function updateProduct(body: unknown): MockResponse<null> {
  const b = (body ?? {}) as Record<string, unknown>
  const p = state().products.find((x) => x.id === b.productId)
  if (!p) return notFound("상품")
  const count = (v: unknown, min: number) =>
    v == null || (typeof v === "number" && Number.isInteger(v) && v >= min)
  if (!count(b.stock, 0) || !count(b.moq, 1) || !count(b.step, 1))
    return bad(
      "재고(stock — 0 이상) · MOQ(moq) · 주문 단위(step — 1 이상)는 정수입니다."
    )
  if (b.discontinued != null && typeof b.discontinued !== "boolean")
    return bad("판매 중지(discontinued)는 true · false입니다.")
  const moq = (b.moq as number | null | undefined) ?? p.moq
  const step = (b.step as number | null | undefined) ?? p.step
  if (moq % step)
    return bad(`MOQ ${moq}은 주문 단위 ${step}의 배수여야 합니다(A6).`)
  Object.assign(p, { moq, step })
  if (b.stock != null) p.stockQty = b.stock as number
  if (b.discontinued != null) p.discontinued = b.discontinued as boolean
  return done()
}

/** 견적서 쓰기 — 품목마다 견적 단가 · 유효기한 · 담당자 답(어드민 offerQuote). 요청됨 · 도착 상태만(다시 쓰면 덮는다 — 차수 +1 · 앞 판 합계).
 *  전환됨(취소되지 않은 주문) · 거절 · 거둠은 409(계약 1.10.0) */
export function offerQuote(id: string, body: unknown): MockResponse<null> {
  const s = state()
  const q = s.quotes.find((x) => x.id === id)
  if (!q) return notFound("견적")
  const status = quoteStatusOf(q)
  if (status === "converted")
    return notAllowed("이미 주문으로 바뀐 견적입니다.")
  if (status === "rejected" || status === "withdrawn")
    return notAllowed("거절했거나 거래처가 거둔 견적입니다.")
  // 거래처가 같은 품목으로 다시 요청한 견적(기한 지남)은 닫힌 견적 — 보내지 않는다(계약 1.11.0 · 6 가 — 같은 품목의 견적 두 건이 살아 있지 않게)
  if (s.quotes.some((x) => x.previousQuoteId === q.id))
    return notAllowed("거래처가 같은 품목으로 다시 요청한 견적입니다.")
  const b = (body ?? {}) as {
    lines?: unknown
    validUntil?: unknown
    reply?: unknown
  }
  const reply = b.reply
  if (!(reply == null || (typeof reply === "string" && reply.length <= 1000)))
    return bad("답변(reply)은 1,000자까지입니다.")
  const lines = Array.isArray(b.lines)
    ? (b.lines as { productId?: unknown; quotedPackPrice?: unknown }[])
    : null
  const until =
    typeof b.validUntil === "string" ? Date.parse(b.validUntil) : NaN
  const priceOf = (pid: string) =>
    lines?.find((l) => l.productId === pid)?.quotedPackPrice
  if (
    !lines ||
    Number.isNaN(until) ||
    q.lines.some((l) => !isMoney(priceOf(l.productId)))
  )
    return bad(
      "견적 품목마다 견적 단가(lines[].quotedPackPrice — 0 이상 정수)와 유효기한(validUntil — ISO 8601)을 보내 주십시오."
    )
  // 다시 보내면 앞 판 합계를 남긴다(계약 1.10.0 왕복-16 — 거래처 화면이 「지난 견적서보다」를 보인다)
  const before = q.lines.every((l) => l.quotedPackPrice != null)
    ? totalsOf(
        q.lines.map((l) => ({
          packPrice: l.quotedPackPrice!,
          quantity: l.quantity,
        }))
      ).total
    : null
  for (const l of q.lines) l.quotedPackPrice = priceOf(l.productId) as number
  q.validUntil = new Date(until).toISOString()
  q.status = "offered"
  q.orderId = null // 취소된 주문으로 되살아난 견적(결정 ⑧)에 다시 보내면 옛 주문을 놓는다
  q.revision += 1
  q.offeredAt = nowIso()
  q.previousTotal = q.revision >= 2 ? before : null
  q.reply = typeof reply === "string" && reply.trim() ? reply.trim() : null
  // 견적서 판 기록(계약 1.11.0 · 8 — 판마다 답을 남긴다)
  q.offers.push({
    sentAt: q.offeredAt,
    validUntil: q.validUntil,
    lines: q.lines.map((l) => ({
      productId: l.productId,
      quotedPackPrice: l.quotedPackPrice as number,
    })),
    reply: q.reply,
  })
  const a = s.accounts.find((x) => x.id === q.accountId)!
  sendMail(
    noticeTo(a),
    `[${COMPANY.name}] 견적서가 도착했습니다 — 견적 ${q.number}`,
    `유효기한 ${q.validUntil}까지 주문으로 전환할 수 있습니다.`
  )
  return done()
}

const orderOf = (id: string) => state().orders.find((o) => o.id === id)

/** 무통장 입금 확인(어드민 confirmTransfer) */
export function confirmTransfer(id: string): MockResponse<null> {
  const o = orderOf(id)
  if (!o) return notFound("주문")
  if (o.status !== "awaiting_payment" || o.payment.method !== "transfer")
    return notAllowed("무통장 입금 대기 주문이 아닙니다.")
  Object.assign(o.payment, {
    status: "paid",
    paidAt: nowIso(),
    failReason: null,
  })
  move(o, "paid")
  mailOrder(
    o,
    "입금을 확인했습니다",
    `${o.totals.total}원 입금을 확인했습니다.`
  )
  return done()
}

/** 주문 상태 넘기기(어드민 updateOrderStatus · registerShipment · completeClaim) — 상태 전이표(A41) 안에서만 */
const FROM: Record<string, OrderStatus> = {
  preparing: "paid",
  shipped: "preparing",
  canceled: "cancel_requested",
  returned: "return_requested",
}

export function advanceOrder(id: string, body: unknown): MockResponse<null> {
  const o = orderOf(id)
  if (!o) return notFound("주문")
  const b = (body ?? {}) as {
    to?: unknown
    shipment?: { carrier?: unknown; trackingNo?: unknown }
  }
  const to = b.to
  if (to === "refunded") {
    // 환불 완료 — 주문 상태는 그대로, 결제만(A12 · A31)
    if (o.payment.status !== "refund_pending")
      return notAllowed("환불 대기 주문이 아닙니다.")
    o.payment.status = "refunded"
    // 환불한 때 · 이력 사건 줄(계약 1.10.0 · R18 · 마-11 — 주문 상태는 그대로)
    o.payment.refundedAt = nowIso()
    note(o, "refunded")
    // 환불을 마치면 저장한 환불 계좌 번호도 가린다(계약 1.8.0 B09 · 결정 R05 — 백엔드와 같게 · 되돌릴 수 없다)
    if (o.claim?.refundAccount)
      o.claim.refundAccount = {
        ...o.claim.refundAccount,
        number: maskAccountNumber(o.claim.refundAccount.number),
      }
    mailOrder(o, "환불이 끝났습니다", `${o.totals.total}원을 환불했습니다.`)
    return done()
  }
  if (to === "paid" || to === "awaiting_payment") return revert(o, to)
  if (typeof to !== "string" || !(to in FROM))
    return bad(
      "to는 preparing · shipped · canceled · returned · refunded · paid · awaiting_payment 가운데 하나입니다."
    )
  if (o.status !== FROM[to])
    return notAllowed(
      `${o.status}에서 ${to}로 넘길 수 없습니다(상태 전이 A41).`
    )
  if (to === "shipped") {
    const carrier = b.shipment?.carrier
    const trackingNo = b.shipment?.trackingNo
    if (
      typeof carrier !== "string" ||
      !(carrier in CARRIERS) ||
      typeof trackingNo !== "string" ||
      !trackingNo.trim()
    )
      return bad(
        `송장(shipment — 택배사 ${Object.keys(CARRIERS).join(" · ")} 가운데 하나 · 송장 번호)을 보내 주십시오.`
      )
    o.shipment = {
      carrier,
      trackingNo: trackingNo.trim(),
      trackingUrl: CARRIERS[carrier],
      shippedAt: nowIso(),
    }
    move(o, "shipped")
    mailOrder(
      o,
      "상품이 출고되었습니다",
      `${carrier} ${trackingNo} — 택배사 조회 페이지에서 배송을 확인하십시오.`
    )
    return done()
  }
  move(o, to as OrderStatus)
  // 열린 요청을 끝냄 — 결과 「완료」(계약 1.10.0 lastClaim · 취소 요청 → 취소 · 반품 요청 → 반품 완료)
  if (to === "canceled" || to === "returned") finishClaim(o)
  if (to === "canceled") {
    // 출고 전 취소 완료 — 재고를 되돌린다(A27). 카드는 PG 취소, 무통장은 환불 대기(A12)
    restock(o)
    // 결제 뒤 카드 취소는 그때 환불(계약 1.10.0 refundedAt — 환불 대기를 거치지 않음 · 백엔드 staff와 같게)
    if (o.payment.method === "card" && o.payment.paidAt)
      o.payment.refundedAt = nowIso()
    o.payment.status =
      o.payment.method === "card" ? "canceled" : "refund_pending"
    mailOrder(o, "주문이 취소되었습니다", "취소 요청을 처리했습니다.")
  }
  // 반품 완료 — 환불 대기(A31). 돌아온 상품의 재고는 담당자가 검수 뒤 따로 맞춘다(해석)
  if (to === "returned") o.payment.status = "refund_pending"
  return done()
}

/** 바로잡기(계약 변경 CC-10 — 어드민 updateOrderStatus와 같은 규칙 · v0.7): 출고 준비 → 결제 완료 ·
 *  무통장 결제 완료 → 입금 대기(입금 기한 안 — 결제는 다시 대기 · 입금 시각 지움). 이력에 한 줄 남는다 */
function revert(
  o: NonNullable<ReturnType<typeof orderOf>>,
  to: "paid" | "awaiting_payment"
): MockResponse<null> {
  if (to === "paid") {
    if (o.status !== "preparing")
      return notAllowed("출고 준비 주문만 결제 완료로 되돌릴 수 있습니다.")
    move(o, "paid")
    return done()
  }
  if (o.status !== "paid" || o.payment.method !== "transfer")
    return notAllowed("무통장 결제 완료 주문만 입금 확인을 되돌릴 수 있습니다.")
  if (now() > Date.parse(o.payment.deadline))
    return notAllowed(
      "입금 기한이 지나 입금 확인을 되돌릴 수 없습니다(REVERT_DEADLINE_PASSED)."
    )
  Object.assign(o.payment, { status: "pending", paidAt: null })
  move(o, "awaiting_payment")
  mailOrder(
    o,
    "입금 확인을 되돌렸습니다",
    "입금이 확인되지 않아 입금 대기로 되돌렸습니다."
  )
  return done()
}

/** 가입 승인 · 반려(어드민 decideSignup) — 승인 대기 계정만. 승인하면 등급(기본 B) · 판매 가능 상품 전부 */
export function decideSignup(id: string, body: unknown): MockResponse<null> {
  const a = state().accounts.find((x) => x.id === id)
  if (!a) return notFound("계정")
  if (a.status !== "pending") return notAllowed("승인 대기 계정이 아닙니다.")
  const b = (body ?? {}) as {
    approve?: unknown
    reason?: unknown
    grade?: unknown
  }
  if (typeof b.approve !== "boolean")
    return bad("approve(true · false)를 보내 주십시오.")
  if (b.approve) {
    const grade = typeof b.grade === "string" ? b.grade : "B"
    if (!grades.some((g) => g.id === grade))
      return bad(
        `등급(grade)은 ${grades.map((g) => g.id).join(" · ")} 가운데 하나입니다.`
      )
    Object.assign(a, {
      status: "approved",
      grade,
      rejectReason: null,
      offer: { all: true, except: [] },
    })
    sendMail(
      noticeTo(a),
      `[${COMPANY.name}] 거래처 가입이 승인되었습니다`,
      "이제 거래처 가격으로 주문 · 견적을 이용할 수 있습니다."
    )
  } else {
    if (typeof b.reason !== "string" || b.reason.trim().length < 2)
      return bad("반려 사유(reason — 2자 이상)를 보내 주십시오.")
    Object.assign(a, { status: "rejected", rejectReason: b.reason.trim() })
    sendMail(
      noticeTo(a),
      `[${COMPANY.name}] 거래처 가입이 반려되었습니다`,
      `사유: ${b.reason.trim()} — 수정해 재신청할 수 있습니다.`
    )
  }
  return done()
}
