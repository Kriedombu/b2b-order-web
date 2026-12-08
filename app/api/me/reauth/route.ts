import { getReauth, reauthenticate } from "@/lib/mock/account"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// GET /api/me/reauth — 계약 getReauth(1.9.0 — 이 세션의 비밀번호 다시 확인 상태)
export async function GET() {
  return respond(getReauth(await sessionCookie()))
}

// POST /api/me/reauth — 계약 reauthenticate(1.9.0 · 손 시험 ⑤ — 맞으면 이 세션에 10분 · 셈은 로그인과 같이)
export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(reauthenticate(session, body))
}
