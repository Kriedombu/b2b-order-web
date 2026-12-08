import { respond, sessionCookie, slow } from "@/lib/mock/http"
import { reorder } from "@/lib/mock/commerce"

// POST /api/orders/{id}/reorder — 계약 reorder. 재주문(지금 가격으로 장바구니에)
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const [{ id }, session] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(reorder(session, id, req.headers.get("Idempotency-Key")))
}
