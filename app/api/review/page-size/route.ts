import { REVIEW_MODE } from "@/components/review/mode"
import { jsonBody, problem, respond } from "@/lib/mock/http"
import { state } from "@/lib/mock/store"

// 검토 도구 — 목록 응답의 쪽 크기 상한(계약 밖 · 목 전용 — 시험 약속이 아니라 화면 동작 시험의 도구). 본문 { cap } → 204. cap(1 이상 정수)이면 목이 요청보다 작은 쪽 크기로 답하고
// (서버가 상한으로 깎아 답하는 모양 — 계약 응답에는 size가 있다), null이면 요청 그대로. 「처음 상태로」(reset)도 null로 되돌린다.
// 화면이 쪽 수를 요청 상수가 아니라 응답 size로 세는지 동작 시험(scripts/flow/page-count.mjs)이 잰다(backlog 51)
// 검토 모드(개발 서버 · 검토 빌드)에서만 — 일반 빌드에서는 없는 주소처럼 404(pnpm check:review-off가 본다)
export async function POST(req: Request) {
  if (!REVIEW_MODE) return new Response(null, { status: 404 })
  const body = (await jsonBody(req)) as { cap?: unknown } | undefined
  const cap = body?.cap
  if (
    cap !== null &&
    !(typeof cap === "number" && Number.isInteger(cap) && cap >= 1)
  )
    return respond(
      problem(
        400,
        "BAD_REQUEST",
        "bad-request",
        "요청이 올바르지 않습니다",
        "쪽 크기 상한(cap)은 1 이상 정수 또는 null(상한 없음)입니다."
      )
    )
  state().pageSizeCap = cap
  return new Response(null, { status: 204 })
}
