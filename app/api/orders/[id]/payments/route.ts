import { respond, sessionCookie, slow } from "@/lib/mock/http"
import { startCardPayment } from "@/lib/mock/commerce"

// POST /api/orders/{id}/payments — 계약 startCardPayment. 카드 결제 시작(목 결제 창 주소)
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const [{ id }, session] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(
    startCardPayment(session, id, req.headers.get("Idempotency-Key"))
  )
}
