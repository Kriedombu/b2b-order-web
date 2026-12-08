import { respond, sessionCookie, slow } from "@/lib/mock/http"
import { removeCartLine } from "@/lib/mock/commerce"

// POST /api/cart/lines/{productId}/remove — 계약 removeCartLine. 줄 빼기
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ productId: string }> }
) {
  const [{ productId }, session] = await Promise.all([params, sessionCookie()])
  await slow()
  return respond(removeCartLine(session, productId))
}
