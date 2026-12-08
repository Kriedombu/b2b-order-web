import { respond } from "@/lib/mock/http"
import { listFaqs } from "@/lib/mock/support"

// GET /api/faqs — 계약 listFaqs. FAQ
export function GET() {
  return respond(listFaqs())
}
