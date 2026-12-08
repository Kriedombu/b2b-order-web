import { login } from "@/lib/mock/account"
import { jsonBody, respond, sessionCookieHeader, slow } from "@/lib/mock/http"

// POST /api/auth/login — 계약 login. 성공하면 Me + 로그인 쿠키(HttpOnly · 새 세션 토큰). 실패 401 · 시도 초과 429(retryAfter)
export async function POST(req: Request) {
  const body = await jsonBody(req)
  await slow()
  const r = login(body)
  const res = respond(r)
  if (r.ok && r.token)
    res.headers.append("set-cookie", sessionCookieHeader(req, r.token))
  return res
}
