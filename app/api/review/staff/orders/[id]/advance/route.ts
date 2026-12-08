import { REVIEW_MODE } from "@/components/review/mode"
import { jsonBody, respond } from "@/lib/mock/http"
import { advanceOrder } from "@/lib/mock/staff"

// 시험 약속 testStaffAdvanceOrder(계약 x-test-only — POST /api/review/staff/orders/{id}/advance) — 담당자 동작 — 주문 상태 넘기기
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404(pnpm check:review-off가 본다)
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  const [{ id }, body] = await Promise.all([params, jsonBody(req)])
  return respond(advanceOrder(id, body))
}
