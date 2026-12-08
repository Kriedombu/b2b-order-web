// U06 주문서 · U07 결제 · 주문 완료의 검토 상태(?state=)
// 거절(가격 바뀜 · 재고 · 결제 수단)은 제출해야 나오므로 상태 스위치가 아니라 동작 시험(scripts/flow/checkout.mjs)이 만든다
// 결제 두 갈래(무통장 대기 · 카드 완료 · 카드 실패)는 목 데이터 한빛의 주문(or-01 · or-05 · or-03)이 보인다
import type { ReviewStateDef } from "@/components/review/mode"
import { componentsCheckoutStates as tx, common as tc } from "@/lib/copy/ko"

export const CHECKOUT_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.jumunseoJohoeSilpae },
] as const satisfies readonly ReviewStateDef[]

export const COMPLETE_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.jumunJohoeSilpae },
] as const satisfies readonly ReviewStateDef[]
