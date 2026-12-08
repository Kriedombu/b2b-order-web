// U04 장바구니의 검토 상태(?state=) — 줄 알림 넷(가격 바뀜 · 재고 모자람 · 주문 불가)은 목 데이터 한빛의 장바구니가 처음부터 보인다
// 수량 규칙(qty_rule — 1.10.0)은 장바구니 아래 검토 도구 「상품 주문 단위」로 만든다(components/review/staff-plans.ts cartStaff)
// 손님 · 승인 전 · 견적 권한 없는 등급은 검토 막대의 계정 바꾸기로
import type { ReviewStateDef } from "@/components/review/mode"
import { componentsCartStates as tx, common as tc } from "@/lib/copy/ko"

export const CART_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.jangbaguniJohoeSilpae },
  { id: "empty", label: tx.binJangbaguni },
] as const satisfies readonly ReviewStateDef[]
