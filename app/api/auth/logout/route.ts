import { sessionCookie, sessionCookieHeader } from "@/lib/mock/http"
import { closeSession } from "@/lib/mock/service"

// POST /api/auth/logout — 계약 logout. 세션을 지우고 쿠키도 지운다(로그인하지 않았어도 204)
export async function POST(req: Request) {
  closeSession(await sessionCookie())
  return new Response(null, {
    status: 204,
    headers: {
      "set-cookie": sessionCookieHeader(req, null),
    },
  })
}
