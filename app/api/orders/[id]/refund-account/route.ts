import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { updateRefundAccount } from "@/lib/mock/commerce"

// PATCH /api/orders/{id}/refund-account — 계약 updateRefundAccount(1.10.0 · R16). 환불 계좌 고치기(환불 대기 · 다시 확인 뒤)
export async function PATCH(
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
    updateRefundAccount(session, id, body, req.headers.get("Idempotency-Key"))
  )
}
