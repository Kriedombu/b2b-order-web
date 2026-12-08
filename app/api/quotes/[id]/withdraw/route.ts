import { respond, sessionCookie, slow } from "@/lib/mock/http"
import { withdrawQuote } from "@/lib/mock/quotes"

// POST /api/quotes/{id}/withdraw — 계약 withdrawQuote(1.10.0 · 9-③). 견적 요청 거두기(요청됨만 — 그 밖은 409 QUOTE_CLOSED)
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const [{ id }, session] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(withdrawQuote(session, id, req.headers.get("Idempotency-Key")))
}
