import { cancelSignup } from "@/lib/mock/account"
import {
  respond,
  sessionCookie,
  sessionCookieHeader,
  slow,
} from "@/lib/mock/http"

// POST /api/signup/cancel — 계약 cancelSignup(1.10.0 · 정책 ⑬). 승인 대기 · 반려 계정만 — 되면 204 + 로그인 쿠키를 지운다(탈퇴와 같게)
export async function POST(req: Request) {
  const session = await sessionCookie()
  await slow()
  const r = cancelSignup(session, req.headers.get("Idempotency-Key"))
  const res = respond(r)
  if (r.ok) res.headers.append("set-cookie", sessionCookieHeader(req, null))
  return res
}
