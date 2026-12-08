import { respond, sessionCookie, slow } from "@/lib/mock/http"
import { removeQuoteBasketLine } from "@/lib/mock/quotes"

// POST /api/quote-basket/lines/{productId}/remove — 계약 removeQuoteBasketLine. 견적함 줄 빼기
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ productId: string }> }
) {
  const [{ productId }, session] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(removeQuoteBasketLine(session, productId))
}
