import { requestPasswordReset } from "@/lib/mock/account"
import { jsonBody, slow } from "@/lib/mock/http"

// POST /api/password-reset/request — 계약 requestPasswordReset. 없는 이메일이어도 같은 답 202(가입 여부를 드러내지 않음)
export async function POST(req: Request) {
  const body = await jsonBody(req)
  await slow()
  requestPasswordReset(body)
  return new Response(null, { status: 202 })
}
