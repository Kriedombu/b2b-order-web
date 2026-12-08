import { respond, sessionCookie, slow } from "@/lib/mock/http"
import { withdrawClaim } from "@/lib/mock/commerce"

// POST /api/orders/{id}/claim/withdraw — 계약 withdrawClaim(1.10.0). 취소 · 반품 요청 거두기(담당자 처리 전만)
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const [{ id }, session] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(withdrawClaim(session, id, req.headers.get("Idempotency-Key")))
}
