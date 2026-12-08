// 게이트 · 캡처의 시험 로그인 — 검토 모드에서만 받는 POST /api/review/login(본문 { userId } → 로그인 쿠키 · backlog 55)
// 목은 쿠키가 없거나 모르는 값이면 손님이고, 일반 빌드는 늘 손님이다 — 화면을 로그인한 채로 재려면 시험 로그인을 거친다
// 게이트 계정은 scripts/paths/site.json의 flow.user(목 데이터 lib/mock/fixtures/data.json의 계정 id). 없으면 손님으로 잰다
import { existsSync, readFileSync } from "node:fs"

const SITE = "scripts/paths/site.json"
const LOGIN = "/api/review/login"

/** 게이트가 화면을 잴 때 로그인할 계정 id — 없으면 null(손님) */
export function gateUser() {
  return existsSync(SITE)
    ? (JSON.parse(readFileSync(SITE, "utf8")).flow?.user ?? null)
    : null
}

/** 이 경로를 잴 계정 — scripts/paths/site.json의 flow.users[경로](계정 id · "guest")가 먼저, flow.guest에 있으면 손님(null), 아니면 게이트 계정.
 *  로그인 · 가입처럼 로그인하면 폼 대신 안내가 나오는 화면 · 계정마다 다른 화면(반려 · 대기)을 재려고(W1 단위 13).
 *  같은 화면을 다른 계정으로 재려면 화면이 쓰지 않는 질의를 붙여 경로를 가른다(예: 「/my/status?as=rejected」) */
export function userFor(path) {
  const flow = existsSync(SITE)
    ? (JSON.parse(readFileSync(SITE, "utf8")).flow ?? {})
    : {}
  if (flow.users?.[path]) return flow.users[path]
  return (flow.guest ?? []).includes(path) ? null : gateUser()
}

/** 브라우저 맥락(context)에 로그인 — 맥락의 쿠키 저장소에 들어간다. user가 없거나 "guest"면 손님 그대로.
 *  시험 로그인이 없으면(일반 빌드 — 404) false */
export async function logIn(context, base, user) {
  if (!user || user === "guest") return true
  const r = await context.request.post(base + LOGIN, { data: { userId: user } })
  if (r.status() === 404) return false
  if (r.status() !== 204)
    throw new Error(`시험 로그인 ${user} → ${r.status()}(기대 204)`)
  return true
}

/** fetch에 붙일 쿠키 헤더 값 — 시험 로그인의 Set-Cookie에서 name=value만. user가 없거나 "guest"면 null */
export async function sessionCookieFor(base, user) {
  if (!user || user === "guest") return null
  const r = await fetch(base + LOGIN, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId: user }),
  })
  const set = r.headers.get("set-cookie")
  if (r.status !== 204 || !set)
    throw new Error(`시험 로그인 ${user} → ${r.status}(기대 204 + 쿠키)`)
  return set.split(";")[0]
}
