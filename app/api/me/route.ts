import { respond, sessionCookie } from "@/lib/mock/http"
import { getMe } from "@/lib/mock/service"

// GET /api/me — 계약 getMe
export async function GET() {
  return respond(getMe(await sessionCookie()))
}
