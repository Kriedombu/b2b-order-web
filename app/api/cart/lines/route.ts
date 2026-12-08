import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { addCartLines } from "@/lib/mock/commerce"

// POST /api/cart/lines — 계약 addCartLines. 여러 품목 담기 — 같은 Idempotency-Key면 처음 결과 그대로
export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    addCartLines(session, body, req.headers.get("Idempotency-Key"))
  )
}
