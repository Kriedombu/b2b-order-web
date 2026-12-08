import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { requestReturn } from "@/lib/mock/commerce"

// POST /api/orders/{id}/return-request — 계약 requestReturn. 반품 요청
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
    requestReturn(session, id, body, req.headers.get("Idempotency-Key"))
  )
}
