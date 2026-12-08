import { respond, sessionCookie } from "@/lib/mock/http"
import { getOrder } from "@/lib/mock/commerce"

// GET /api/orders/{id} — 계약 getOrder. 주문 상세
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const [{ id }, session] = await Promise.all([params, sessionCookie()])
  return respond(getOrder(session, id))
}
