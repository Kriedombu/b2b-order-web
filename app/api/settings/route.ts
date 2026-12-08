import { respond } from "@/lib/mock/http"
import { getSettings } from "@/lib/mock/service"

// GET /api/settings — 계약 getSettings
export function GET() {
  return respond(getSettings())
}
