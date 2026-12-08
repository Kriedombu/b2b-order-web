import { REVIEW_MODE } from "@/components/review/mode"
import { jsonBody, respond } from "@/lib/mock/http"
import { updateProduct } from "@/lib/mock/staff"

// 시험 약속 testStaffUpdateProduct(계약 x-test-only — POST /api/review/staff/products) — 담당자 동작 — 상품 바꾸기(재고 · 판매 중지 · MOQ · 주문 단위)
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404(pnpm check:review-off가 본다)
export async function POST(req: Request) {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  const body = await jsonBody(req)
  return respond(updateProduct(body))
}
