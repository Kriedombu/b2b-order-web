import { respond, sessionCookie } from "@/lib/mock/http"
import { getQuoteBasket } from "@/lib/mock/quotes"

// GET /api/quote-basket — 계약 getQuoteBasket. 견적함
export async function GET() {
  const session = await sessionCookie()
  return respond(getQuoteBasket(session))
}
