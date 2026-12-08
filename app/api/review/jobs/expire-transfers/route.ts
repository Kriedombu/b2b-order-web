import { REVIEW_MODE } from "@/components/review/mode"
import { respond } from "@/lib/mock/http"
import { runExpireJob } from "@/lib/mock/staff"

// 시험 약속 testRunExpireJob(계약 x-test-only — POST /api/review/jobs/expire-transfers) — 입금 기한 작업을 지금 실행
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404(pnpm check:review-off가 본다)
export function POST() {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  return respond(runExpireJob())
}
