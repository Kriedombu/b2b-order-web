import { REVIEW_MODE } from "@/components/review/mode"
import { jsonBody, respond } from "@/lib/mock/http"
import { setPg } from "@/lib/mock/staff"

// 시험 약속 testSetPg(계약 x-test-only · 1.9.0) — 결제 대행사 흉내: down이면 카드 입금 대기 바로 취소가 502 PG_UNAVAILABLE
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404(pnpm check:review-off가 본다)
export async function POST(req: Request) {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  return respond(setPg(await jsonBody(req)))
}
