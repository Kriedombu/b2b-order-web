// 담당자 동작 단추 고르기(검토 도구 — components/review/staff-actions.tsx) — 화면의 지금 상태로 할 수 있는 담당자 동작만.
// 상태 전이는 목(lib/mock/staff.ts)의 규칙 그대로(A41) — 여기서는 단추를 고르기만 하고, 못 하는 동작이면 목이 거절한다
import type { Cart, Me, OrderDetail, QuoteDetail } from "@/lib/api/types"

import type { StaffAction } from "./staff-actions"

const DAY = 86_400_000
const KST = 9 * 3_600_000

/** 견적서 보내기 — 지금 공급가의 95%(원 미만 버림 · 공급가가 없으면 기본 1만 원) · 유효기한은 목 시계로 운영 설정의 견적 유효 일수
 *  (settings.quoteValidDays — 기본 30 · 어드민 CC-08) 뒤 그날 끝(한국 시간) */
export function quoteStaff(
  q: QuoteDetail,
  mockNow: string,
  validDays = 30
): StaffAction[] {
  const day = Math.floor((Date.parse(mockNow) + KST) / DAY) + validDays + 1
  const validUntil = new Date(day * DAY - KST).toISOString()
  if (q.status === "requested")
    return [
      {
        label: `견적서 보내기(지금 공급가의 95% · ${validDays}일)`,
        path: `staff/quotes/${q.id}/offer`,
        body: {
          lines: q.lines.map((l) => ({
            productId: l.productId,
            quotedPackPrice: Math.floor(
              (l.currentPrice?.packPrice ?? 10000) * 0.95
            ),
          })),
          validUntil,
          reply:
            "요청하신 수량 기준 단가입니다. 다음 달 납품도 같은 단가로 이어 드릴 수 있습니다.",
        },
      },
    ]
  // 다시 보내기(계약 1.10.0 왕복-16 — 차수 · 앞 판 합계를 보는 검토 도구). 거절은 어드민 연산이라 시험 약속이 없다 — 목 데이터 qt-06이 보인다
  if (q.status === "offered" || q.status === "expired")
    return [
      {
        label: `견적서 다시 보내기(95%)`,
        path: `staff/quotes/${q.id}/offer`,
        body: {
          lines: q.lines.map((l) => ({
            productId: l.productId,
            quotedPackPrice: Math.floor((l.quotedPackPrice ?? 10000) * 0.95),
          })),
          validUntil,
          reply: "말씀하신 수량을 보고 단가를 한 번 더 맞췄습니다.",
        },
      },
    ]
  return []
}

/** 주문 — 입금 확인 · 출고 준비 · 출고(송장) · 취소 처리 · 반품 완료 · 환불 완료 */
export function orderStaff(o: OrderDetail): StaffAction[] {
  const at = (to: string, extra?: object) => ({
    path: `staff/orders/${o.id}/advance`,
    body: { to, ...extra },
  })
  const out: StaffAction[] = []
  if (o.status === "awaiting_payment" && o.payment.method === "transfer")
    out.push({
      label: "입금 확인",
      path: `staff/orders/${o.id}/confirm-transfer`,
    })
  if (o.status === "paid") out.push({ label: "출고 준비", ...at("preparing") })
  if (o.status === "preparing")
    out.push({
      label: "출고(송장 등록)",
      ...at("shipped", {
        shipment: {
          carrier: "CJ대한통운",
          trackingNo: `5${o.number.replace(/\D/g, "")}`,
        },
      }),
    })
  if (o.status === "cancel_requested")
    out.push({ label: "취소 처리", ...at("canceled") })
  if (o.status === "return_requested")
    out.push({ label: "반품 완료", ...at("returned") })
  if (o.payment.status === "refund_pending")
    out.push({ label: "환불 완료", ...at("refunded") })
  return out
}

/** 가입 — 승인(A 등급) · 반려(사유) */
export function signupStaff(me: Me): StaffAction[] {
  if (me.status !== "pending") return []
  return [
    {
      label: "승인(A 등급)",
      path: `staff/signups/${me.id}/decide`,
      body: { approve: true, grade: "A" },
    },
    {
      label: "반려",
      path: `staff/signups/${me.id}/decide`,
      body: {
        approve: false,
        reason: "사업자등록증의 번호를 읽을 수 없습니다(검토용 반려).",
      },
    },
  ]
}

/** 장바구니 — 알림 없는 첫 줄의 최소 · 주문 단위를 지금 수량 + 1묶음으로(계약 1.10.0 D21 — 줄 알림 qty_rule을 목에서 보는 검토 도구 · 시험 약속 testStaffUpdateProduct).
 *  한빛 장바구니 목 데이터에 그 줄을 두지 않은 까닭: 판정 표의 합계 · 주문 가능 · 주문 성공 줄이 그 장바구니에 기댄다 */
export function cartStaff(cart: Cart): StaffAction[] {
  const l = cart.lines.find((x) => x.notice === "none")
  if (!l) return []
  const n = l.quantity + 1
  return [
    {
      label: `「${l.product.name}」 최소 · 주문 단위를 ${n}묶음으로`,
      path: "staff/products",
      body: { productId: l.product.id, moq: n, step: n },
    },
  ]
}
