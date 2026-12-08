import { signup } from "@/lib/mock/account"
import { jsonBody, respond, sessionCookieHeader, slow } from "@/lib/mock/http"

// POST /api/signup — 계약 signup. 대기 계정을 만들고 로그인 쿠키를 준다(R15 — 가입 상태 화면으로)
export async function POST(req: Request) {
  const body = await jsonBody(req)
  await slow()
  const r = signup(body, req.headers.get("Idempotency-Key"))
  const res = respond(r)
  if (r.ok && r.token)
    res.headers.append("set-cookie", sessionCookieHeader(req, r.token))
  return res
}
