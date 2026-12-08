import { respond, sessionCookie } from "@/lib/mock/http"
import { getProduct } from "@/lib/mock/service"

// GET /api/products/{id} — 계약 getProduct. 손님은 price null · 거래처에 열리지 않은 상품은 404 PRODUCT_NOT_OFFERED
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  return respond(getProduct(await sessionCookie(), id))
}
