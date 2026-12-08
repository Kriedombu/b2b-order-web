import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { requestCancel } from "@/lib/mock/commerce"

// POST /api/orders/{id}/cancel-request — 계약 requestCancel. 취소 요청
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
    requestCancel(session, id, body, req.headers.get("Idempotency-Key"))
  )
}
