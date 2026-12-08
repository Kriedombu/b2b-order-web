import { REVIEW_MODE } from "@/components/review/mode"
import { jsonBody, respond } from "@/lib/mock/http"
import { clockNow, setClock } from "@/lib/mock/staff"

// 시험 약속 testGetClock(GET — 시계 읽기 · UW-14) · testSetClock(POST — 고정 · 옮기기 · 실제 시각) — 계약 x-test-only /api/review/clock
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404(pnpm check:review-off가 본다)
export async function GET() {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  return respond({ ok: true, status: 200, body: clockNow() })
}

export async function POST(req: Request) {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  const body = await jsonBody(req)
  return respond(setClock(body))
}
