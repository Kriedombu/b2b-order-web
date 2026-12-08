// 검토 막대 — 화면 디자인이 아니라 검토 도구다: 사용자 바꾸기(로그인 흉내) · 상태 스위치(?state=) · 처음 상태로(목 리셋)
// 검토 모드(개발 서버 · 검토 빌드)에서만 그린다. 일반 빌드에서는 아무것도 남지 않는다(pnpm check:review-off가 본다)
// 쓰는 쪽(견본 레이아웃)이 사용자 목록 · 화면별 상태 목록을 넘긴다 — 이 부품에는 도메인이 없다
import { Suspense } from "react"

import { REVIEW_MODE } from "./mode"
import { ReviewBarClient, type ReviewBarProps } from "./review-bar-client"

export type { ReviewBarProps }

export function ReviewBar(props: ReviewBarProps) {
  if (!REVIEW_MODE) return null
  return (
    <Suspense fallback={null}>
      <ReviewBarClient {...props} />
    </Suspense>
  )
}
