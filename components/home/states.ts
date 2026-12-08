// U01 홈의 검토 상태(?state=) — 검토 막대가 고르고 화면이 reviewState()로 읽는다(일반 빌드는 무시 — check:review-off)
// 보는 사람(손님 · 승인 대기 · 반려 · 거래처 둘)은 상태가 아니라 검토 막대의 계정 바꾸기로 본다
import type { ReviewStateDef } from "@/components/review/mode"
import { componentsHomeStates as tx, common as tc } from "@/lib/copy/ko"

export const HOME_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.sangpumJohoeSilpaeJeonche },
  { id: "aux-error", label: tx.georaeHyeonhwangmanSilpae },
  { id: "banners-0", label: tx.baeneoEopeum },
  { id: "banners-1", label: tx.baeneoHana },
  { id: "empty-new", label: tx.sinsangpumEopeum },
  { id: "crash", label: tx.hwamyeonOryu500HwamyeonU28 },
] as const satisfies readonly ReviewStateDef[]
