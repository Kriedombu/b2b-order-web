// U08 견적함(견적 요청 작성) · U09 견적 내역의 검토 상태(?state=)
// 견적 상태 여섯(견적 요청 · 견적서 발행 · 주문 전환 · 기한 만료 · 견적 거절 · 요청 취소)은 목 데이터 한빛의 견적(qt-01~08 — qt-07은 2차 견적서 · 답)이 처음부터 보인다 · 권한 없는 등급은 계정 바꾸기(다온)
import type { ReviewStateDef } from "@/components/review/mode"
import { componentsQuotesStates as tx, common as tc } from "@/lib/copy/ko"

export const BASKET_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.gyeonjeokhamJohoeSilpae },
  { id: "empty", label: tx.binGyeonjeokham },
] as const satisfies readonly ReviewStateDef[]

export const QUOTES_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.gyeonjeokNaeyeokJohoe },
  { id: "empty", label: tx.gyeonjeokEopeum },
] as const satisfies readonly ReviewStateDef[]

export const QUOTE_DETAIL_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.gyeonjeokJohoeSilpae },
] as const satisfies readonly ReviewStateDef[]
