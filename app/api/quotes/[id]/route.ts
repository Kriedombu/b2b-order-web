import { respond, sessionCookie } from "@/lib/mock/http"
import { getQuote } from "@/lib/mock/quotes"

// GET /api/quotes/{id} — 계약 getQuote. 견적 상세
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const [{ id }, session] = await Promise.all([params, sessionCookie()])
  return respond(getQuote(session, id))
}
