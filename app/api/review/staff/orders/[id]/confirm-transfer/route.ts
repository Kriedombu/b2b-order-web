import { REVIEW_MODE } from "@/components/review/mode"
import { respond } from "@/lib/mock/http"
import { confirmTransfer } from "@/lib/mock/staff"

// 시험 약속 testStaffConfirmTransfer(계약 x-test-only — POST /api/review/staff/orders/{id}/confirm-transfer) — 담당자 동작 — 무통장 입금 확인
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404(pnpm check:review-off가 본다)
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  const { id } = await params
  return respond(confirmTransfer(id))
}
