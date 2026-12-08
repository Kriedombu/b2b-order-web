import { withdraw } from "@/lib/mock/account"
import {
  jsonBody,
  respond,
  sessionCookie,
  sessionCookieHeader,
  slow,
} from "@/lib/mock/http"

// POST /api/me/withdraw — 계약 withdraw(검수 7-2 · A22). 되면 204 + 로그인 쿠키를 지운다
export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  const r = withdraw(session, body, req.headers.get("Idempotency-Key"))
  const res = respond(r)
  if (r.ok) res.headers.append("set-cookie", sessionCookieHeader(req, null))
  return res
}
