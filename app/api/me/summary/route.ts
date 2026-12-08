import { respond, sessionCookie } from "@/lib/mock/http"
import { getMySummary } from "@/lib/mock/commerce"

// GET /api/me/summary — 계약 getMySummary. 홈 「내 거래」 수
export async function GET() {
  const session = await sessionCookie()
  return respond(getMySummary(session))
}
