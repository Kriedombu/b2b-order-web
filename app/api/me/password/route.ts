import { changePassword } from "@/lib/mock/account"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// POST /api/me/password — 계약 changePassword. 지금 비밀번호가 다르면 401 WRONG_PASSWORD
export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(changePassword(session, body))
}
