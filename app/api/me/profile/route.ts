import { updateProfile } from "@/lib/mock/account"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// POST /api/me/profile — 계약 updateProfile. 담당자 정보만(R14 · Q7)
export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(updateProfile(session, body))
}
