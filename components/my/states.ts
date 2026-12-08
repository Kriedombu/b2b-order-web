// U16 마이페이지 · U14 결제 내역 · U15 배송 현황의 검토 상태(?state=)
import type { ReviewStateDef } from "@/components/review/mode"
import { componentsMyStates as tx, common as tc } from "@/lib/copy/ko"

export const MY_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.georaeHyeonhwangJohoe },
] as const satisfies readonly ReviewStateDef[]

export const PAYMENTS_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.gyeoljeNaeyeokJohoeSilpae },
  { id: "empty", label: tx.gyeoljeEopeum },
] as const satisfies readonly ReviewStateDef[]

export const SHIPPING_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.baesongHyeonhwangJohoe },
  { id: "empty", label: tx.baesongJunginJumunEopeum },
] as const satisfies readonly ReviewStateDef[]
