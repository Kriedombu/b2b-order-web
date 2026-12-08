import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { requoteQuote } from "@/lib/mock/quotes"

// POST /api/quotes/{id}/requote — 계약 requoteQuote(1.11.0 · 6 가). 같은 품목으로 다시 요청(거절 · 거둠 · 기한 지남 — 견적 하나에 한 번)
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const [{ id }, session, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    requoteQuote(session, id, body, req.headers.get("Idempotency-Key"))
  )
}
