import { confirmPasswordReset } from "@/lib/mock/account"
import { jsonBody, respond, slow } from "@/lib/mock/http"

// POST /api/password-reset/confirm — 계약 confirmPasswordReset. 토큰 한 번 · 30분 · 바뀌면 204(그 계정의 세션은 모두 끝난다)
export async function POST(req: Request) {
  const body = await jsonBody(req)
  await slow()
  return respond(confirmPasswordReset(body))
}
