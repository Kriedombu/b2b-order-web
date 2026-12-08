import { respond, sessionCookie } from "@/lib/mock/http"
import { listCategories } from "@/lib/mock/service"

// GET /api/categories — 계약 listCategories. 개수는 부르는 사람에게 보이는 상품 수
export async function GET() {
  return respond(listCategories(await sessionCookie()))
}
