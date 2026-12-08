import { resubmitSignup } from "@/lib/mock/account"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// POST /api/signup/resubmit — 계약 resubmitSignup. 반려 계정이 회사 정보 · 사업자등록증을 고쳐 다시 신청(A2)
export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    resubmitSignup(session, body, req.headers.get("Idempotency-Key"))
  )
}
