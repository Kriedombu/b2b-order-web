// U11 주문 내역 · U12 주문 상세의 검토 상태(?state=)
// 주문 상태 아홉 · 결제 상태 여섯은 목 데이터 한빛의 주문(or-01~15)이 처음부터 보인다 — 화면 갈래는 계정 · 주문 고르기로
import type { ReviewStateDef } from "@/components/review/mode"
import { componentsOrdersStates as tx, common as tc } from "@/lib/copy/ko"

export const ORDERS_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.jumunNaeyeokJohoeSilpae },
  { id: "empty", label: tx.jumunEopeum },
] as const satisfies readonly ReviewStateDef[]

export const ORDER_DETAIL_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.jumunJohoeSilpae },
  // 담당자 취소(계약 1.8.0 Q09 — 어드민 adminCancelOrder)는 사용자 웹 목에서 만들 수 없어 이 주문을 그렇게 보인다(검토용)
  { id: "staff-canceled", label: tx.damdangjaChwiso },
  // 계약 1.10.0 — 담당자 요청 거절(adminRejectClaim · 사유) · 송장 수정(이력 shipment_updated)도 어드민 연산이라 이 주문을 그렇게 보인다(검토용)
  { id: "claim-rejected", label: tx.yocheongGeojeol },
  { id: "shipment-updated", label: tx.songjangSujeong },
] as const satisfies readonly ReviewStateDef[]
