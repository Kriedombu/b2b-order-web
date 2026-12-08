import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { setQuoteBasketQuantity } from "@/lib/mock/quotes"

// POST /api/quote-basket/lines/{productId}/quantity — 계약 setQuoteBasketQuantity(v0.5). 견적함 수량 바꾸기
export async function POST(
  req: Request,
  { params }: { params: Promise<{ productId: string }> }
) {
  const [{ productId }, session, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    setQuoteBasketQuantity(
      session,
      productId,
      body,
      req.headers.get("Idempotency-Key")
    )
  )
}
