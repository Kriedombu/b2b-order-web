import { REVIEW_MODE } from "@/components/review/mode"
import { respond } from "@/lib/mock/http"
import { listMails } from "@/lib/mock/staff"

// 시험 약속 testListMails(계약 x-test-only — GET /api/review/mails) — 보낸 메일
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404(pnpm check:review-off가 본다)
export function GET() {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  return respond(listMails())
}
