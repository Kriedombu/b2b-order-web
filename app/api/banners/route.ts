import { respond } from "@/lib/mock/http"
import { listBanners } from "@/lib/mock/service"

// GET /api/banners — 계약 listBanners
export function GET() {
  return respond(listBanners())
}
