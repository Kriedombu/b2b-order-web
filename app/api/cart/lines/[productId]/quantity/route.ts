import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { setCartQuantity } from "@/lib/mock/commerce"

// POST /api/cart/lines/{productId}/quantity — 계약 setCartQuantity. 수량 바꾸기
export async function POST(
  req: Request,
  { params }: { params: Promise<{ productId: string }> }
) {
  const [{ productId }, session, body] = await Promise.all([
    params,
    sessionCookie(),
    jsonBody(req),
  ])
  await slow()
  return respond(
    setCartQuantity(
      session,
      productId,
      body,
      req.headers.get("Idempotency-Key")
    )
  )
}
