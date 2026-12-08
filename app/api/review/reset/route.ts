import { REVIEW_MODE } from "@/components/review/mode"
import { resetState } from "@/lib/mock/store"

// 시험 약속 testReset(계약 x-test-only) — 목 데이터를 처음으로. 로그인(세션)은 남는다(lib/mock/store.ts)
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404(pnpm check:review-off가 본다)
export function POST() {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  resetState()
  return new Response(null, { status: 204 })
}
