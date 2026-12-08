import { REVIEW_MODE } from "@/components/review/mode"
import {
  jsonBody,
  problem,
  respond,
  sessionCookie,
  sessionCookieHeader,
} from "@/lib/mock/http"
import { closeSession, reviewLogin } from "@/lib/mock/service"

// 시험 약속 testLogin(계약 x-test-only) — 본문 { userId: 계정 id } → 204 + 로그인 쿠키(HttpOnly · 새 세션 토큰).
// userId가 null이면 세션 · 쿠키를 지워 손님(검토 막대의 「손님」)
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404(pnpm check:review-off가 본다 · backlog 55)
export async function POST(req: Request) {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  const body = (await jsonBody(req)) as { userId?: unknown } | undefined
  const userId = body?.userId
  if (userId === null) {
    closeSession(await sessionCookie())
    return new Response(null, {
      status: 204,
      headers: {
        "set-cookie": sessionCookieHeader(req, null),
      },
    })
  }
  const token = typeof userId === "string" ? reviewLogin(userId) : null
  if (!token)
    return respond(
      typeof userId === "string"
        ? problem(
            404,
            "NOT_FOUND",
            "not-found",
            "계정을 찾을 수 없습니다",
            "목 데이터의 계정 id(lib/mock/fixtures/data.json)를 보내 주십시오."
          )
        : problem(
            400,
            "BAD_REQUEST",
            "bad-request",
            "요청이 올바르지 않습니다",
            "계정 id(userId) 또는 null(손님)을 보내 주십시오."
          )
    )
  return new Response(null, {
    status: 204,
    headers: {
      "set-cookie": sessionCookieHeader(req, token),
    },
  })
}
