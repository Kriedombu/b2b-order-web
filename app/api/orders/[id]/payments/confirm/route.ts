import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { confirmCardPayment } from "@/lib/mock/commerce"

// POST /api/orders/{id}/payments/confirm — 계약 confirmCardPayment. 카드 결제 결과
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
    confirmCardPayment(session, id, body, req.headers.get("Idempotency-Key"))
  )
}
