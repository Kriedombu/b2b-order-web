import { respond, sessionCookie } from "@/lib/mock/http"
import { getCart } from "@/lib/mock/commerce"

// GET /api/cart — 계약 getCart. 장바구니(줄마다 알림)
export async function GET() {
  const session = await sessionCookie()
  return respond(getCart(session))
}
