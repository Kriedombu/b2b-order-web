import { updateCompany } from "@/lib/mock/account"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// PATCH /api/me/company — 계약 updateCompany(1.10.0 · 8-② · 결정 ⑩). 회사 전화 · 우편번호 · 주소만(비밀번호 다시 확인 뒤 10분 안)
export async function PATCH(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    updateCompany(session, body, req.headers.get("Idempotency-Key"))
  )
}
