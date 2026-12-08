import { respond, sessionCookie, slow } from "@/lib/mock/http"
import { cancelOrder } from "@/lib/mock/commerce"

// POST /api/orders/{id}/cancel — 계약 cancelOrder. 바로 취소(입금 대기만)
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const [{ id }, session] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(cancelOrder(session, id, req.headers.get("Idempotency-Key")))
}
