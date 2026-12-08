import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { addQuoteBasketLines } from "@/lib/mock/quotes"

// POST /api/quote-basket/lines — 계약 addQuoteBasketLines. 견적함에 담기
export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    addQuoteBasketLines(session, body, req.headers.get("Idempotency-Key"))
  )
}
