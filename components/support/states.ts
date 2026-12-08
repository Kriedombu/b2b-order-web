// U23 공지 · U24 FAQ · U25 내 문의의 검토 상태(?state=)
import type { ReviewStateDef } from "@/components/review/mode"
import { componentsSupportStates as tx, common as tc } from "@/lib/copy/ko"

export const NOTICES_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.gongjiJohoeSilpae },
  { id: "empty", label: tx.gongjiEopeum },
] as const satisfies readonly ReviewStateDef[]

export const FAQ_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.faqJohoeSilpae },
  { id: "empty", label: tx.faqEopeum },
] as const satisfies readonly ReviewStateDef[]

export const INQUIRIES_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.munuiJohoeSilpae },
  { id: "empty", label: tx.munuiEopeum },
] as const satisfies readonly ReviewStateDef[]
