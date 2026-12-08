// 일반 빌드 스위치 검사 — 상태 스위치(?state=) · 검토 막대 · 목 리셋이 일반 빌드(pnpm build)에서 꺼졌는지 (backlog 14 · B6)
//   1. POST /api/review/reset → 404(없는 주소처럼) · 시험 로그인 POST /api/review/login → 404 · 쪽 크기 상한 POST /api/review/page-size → 404 ·
//      손으로 만든 로그인 쿠키(session=<견본 사용자 id>)로 GET /api/me → 401 — 일반 빌드에는 로그인할 길이 없다(backlog 55)
//   1-1. 계약의 시험 약속(x-test-only 연산 — contract/openapi.yaml)마다 → 404: 시험 약속이 늘어도 표를 손으로 늘리지 않게
//   1-2. 백엔드 모드에서 검토 모드로 뜬 백엔드와 잘못 짝지어도(BACKEND_REVIEW=1 — scripts/with-backend.mjs가 준다) POST /api/review/reset → 404
//        — 일반 빌드의 proxy.ts가 시험 약속을 넘기지 않는다(W6 W-02 · 어드민 A-03 꼴). 이 줄이 빨강이면 리셋(DB 비우기)이 열려 있다
//   1-3. 「넘기지 않았다」를 닿은 요청으로(W6 재검토 WR-01) — 엿보기 백엔드(scripts/lib/spy-backend.mjs)에 짝지은 일반 빌드 Next로 시험 약속
//        /api/review/reset · 퍼센트 인코딩 /api/%72eview/reset · /api/%61dmin/session이 백엔드에 닿지 않는가(대조군 /api/settings는 닿는다).
//        진짜 백엔드 없이 돈다 — 목 벌 게이트(pnpm gate)에서도 잰다
//   2. 검토 막대([data-slot=review-bar])가 어느 경로에도 없다
//   2-1. 검토 전용 경로(scripts/paths/*.json의 reviewOnly — W0 와이어프레임 · 시안)마다 GET → 404
//   3. 상태 경로(scripts/paths/*.json의 a11y 가운데 ?state=)마다 문서 전체의 글 · 열린 창 수가 ?state= 없는 주소와 같다 —
//      스위치를 무시한다(확인 창 · 서랍은 main 밖 포털에 그려지므로 문서 전체를 본다)
//   띄우는 서버에는 일부러 NEXT_PUBLIC_REVIEW=1을 준다 — 일반 빌드는 값이 빌드 때 0으로 박혀 실행 env로 켤 수 없어야 한다
//   (서버 번들은 빌드 때 정의되지 않은 NEXT_PUBLIC_ 값을 실행 때 읽는다 — Next 16.3.4 실측 · components/review/mode.ts)
// 사용: pnpm build 뒤 `pnpm check:review-off`. 검토 빌드(pnpm build:review) 뒤에 돌리면 실패한다 — 켜져 있으니까
// 화면에 상태를 더하는 쪽은 components/review/mode.ts의 reviewState()로 읽어야 이 검사를 지난다
import { readFileSync } from "node:fs"

import { chromium } from "playwright"

import { gateUser } from "./lib/login.mjs"
import { a11yPaths, layoutPaths, reviewOnlyPaths } from "./lib/paths.mjs"
import { startServer } from "./lib/server.mjs"
import { forwardedBy } from "./lib/spy-backend.mjs"

process.env.NEXT_PUBLIC_REVIEW = "1" // 띄울 서버가 물려받는다

const failures = []
let mispaired = false // 1-2를 쟀는가(끝 줄에 적는다)
const statePaths = a11yPaths().filter((p) => /[?&]state=/.test(p))
const withoutState = (p) => {
  const u = new URL(p, "http://localhost")
  u.searchParams.delete("state")
  return u.pathname + u.search
}
const plainPaths = [
  ...new Set([...layoutPaths(), ...statePaths.map(withoutState)]),
]

// 계약의 시험 약속 — [메서드, /api 경로]. 경로 변수({id})는 아무 값(x)으로
function testOnlyOps() {
  const ops = []
  let at = null
  let method = null
  for (const line of readFileSync("contract/openapi.yaml", "utf8").split(
    "\n"
  )) {
    const p = line.match(/^  (\/\S*):/)
    if (p) at = p[1]
    const m = line.match(/^    (get|post|put|patch|delete):/)
    if (m) method = m[1].toUpperCase()
    if (at && method && /^\s+x-test-only: true\s*$/.test(line))
      ops.push([method, "/api" + at.replace(/\{[^}]+\}/g, "x")])
  }
  return ops
}
const TEST_ONLY = testOnlyOps()

const server = await startServer("REVIEW_OFF_PORT")
try {
  const reset = await fetch(`${server.base}/api/review/reset`, {
    method: "POST",
  })
  if (reset.status !== 404)
    failures.push(
      `POST /api/review/reset → ${reset.status}(기대 404) — 일반 빌드에서 목 리셋이 열려 있다`
    )
  const login = await fetch(`${server.base}/api/review/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId: gateUser() }),
  })
  if (login.status !== 404)
    failures.push(
      `POST /api/review/login → ${login.status}(기대 404) — 일반 빌드에서 시험 로그인이 열려 있다`
    )
  const pageSize = await fetch(`${server.base}/api/review/page-size`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ cap: 1 }),
  })
  if (pageSize.status !== 404)
    failures.push(
      `POST /api/review/page-size → ${pageSize.status}(기대 404) — 일반 빌드에서 쪽 크기 상한이 열려 있다`
    )
  const user = gateUser()
  if (user) {
    const me = await fetch(`${server.base}/api/me`, {
      headers: { cookie: `session=${user}` },
    })
    if (me.status !== 401)
      failures.push(
        `GET /api/me(Cookie: session=${user} — 손으로 만든 쿠키) → ${me.status}(기대 401) — 일반 빌드에서 쿠키 값만으로 로그인된다`
      )
  }
  if (!TEST_ONLY.length)
    failures.push(
      "계약에서 시험 약속(x-test-only)을 하나도 찾지 못했다 — contract/openapi.yaml을 확인한다"
    )
  for (const [method, p] of TEST_ONLY) {
    const r = await fetch(server.base + p, {
      method,
      headers: { "content-type": "application/json" },
      body: method === "GET" ? undefined : "{}",
    })
    if (r.status !== 404)
      failures.push(
        `${method} ${p} → ${r.status}(기대 404) — 일반 빌드에서 시험 약속(x-test-only)이 열려 있다`
      )
  }
  // 1-2. 검토 모드 백엔드와 잘못 짝지음(BACKEND_REVIEW=1) — 리셋이 백엔드까지 가면 204로 DB를 비운다
  if (process.env.API_BACKEND_URL && process.env.BACKEND_REVIEW === "1") {
    const r = await fetch(`${server.base}/api/review/reset`, { method: "POST" })
    if (r.status !== 404)
      failures.push(
        `검토 모드 백엔드와 잘못 짝지은 일반 빌드: POST /api/review/reset → ${r.status}(기대 404) — proxy.ts가 시험 약속을 백엔드로 넘긴다`
      )
    else mispaired = true
  }
  for (const p of reviewOnlyPaths()) {
    const r = await fetch(server.base + p)
    if (r.status !== 404)
      failures.push(
        `GET ${p} → ${r.status}(기대 404) — 검토 전용 경로가 일반 빌드에서 열린다`
      )
  }
  if (!statePaths.length)
    failures.push(
      "잴 상태 경로가 없다 — scripts/paths/*.json의 a11y에 ?state= 경로를 넣는다"
    )

  const browser = await chromium.launch()
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  // 문서 전체의 글 + 열린 창 수 — 확인 창 · 서랍은 main 밖(포털)에 그려지므로 main만 보면 놓친다.
  // 처음 상태로 여는 창은 하이드레이션 뒤에 열리니 조금 기다린다
  const look = async (p) => {
    await page.goto(server.base + p, { waitUntil: "load" })
    await page.waitForTimeout(800)
    return page.evaluate(() => ({
      text: document.body.innerText.replace(/\s+/g, " "),
      dialogs: document.querySelectorAll("[role=dialog],[role=alertdialog]")
        .length,
      // 검토 막대 · 검토 전용 칸(담당자 동작 등 — [data-review-only])
      bar: document.querySelectorAll(
        "[data-slot=review-bar],[data-review-only]"
      ).length,
    }))
  }
  const base = new Map()
  for (const p of plainPaths) {
    const r = await look(p)
    base.set(p, r)
    if (r.bar) failures.push(`${p}: 검토 막대 · 검토 전용 칸이 보인다`)
  }
  for (const p of statePaths) {
    const r = await look(p)
    const b = base.get(withoutState(p))
    if (r.bar) failures.push(`${p}: 검토 막대 · 검토 전용 칸이 보인다`)
    if (r.text !== b.text || r.dialogs !== b.dialogs)
      failures.push(
        `${p}: ?state=가 화면을 바꾼다${r.dialogs !== b.dialogs ? `(열린 창 ${b.dialogs} → ${r.dialogs})` : ""} — 일반 빌드에서는 무시해야 한다(reviewState()로 읽는가)`
      )
  }
  await browser.close()
} catch (e) {
  failures.push(`실행 오류: ${e.message.split("\n")[0]}`)
} finally {
  server.stop()
}

// 1-3. 넘기지 않았다 — 닿은 요청으로(엿보기 백엔드)
try {
  for (const c of await forwardedBy([
    { method: "POST", path: "/api/review/reset", want: false },
    { method: "POST", path: "/api/%72eview/reset", want: false },
    { method: "POST", path: "/api/%61dmin/session", want: false },
    { method: "GET", path: "/api/settings", want: true },
  ]))
    if (c.reached !== c.want)
      failures.push(
        c.want
          ? `대조군 ${c.method} ${c.path}가 엿보기 백엔드에 닿지 않았다 — 짝이 안 맞는다(${c.status})`
          : `일반 빌드가 ${c.method} ${c.path}를 백엔드로 넘겼다(${c.status}) — proxy.ts 허용 목록 · 퍼센트 인코딩(WR-01)`
      )
} catch (e) {
  failures.push(`엿보기 백엔드 실행 오류: ${e.message.split("\n")[0]}`)
}

if (failures.length) {
  console.error(
    `일반 빌드 스위치 검사 실패 ${failures.length}건 (검토 빌드 뒤에 돌렸는가 — pnpm build 뒤에 돈다)\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
// 1-2를 못 잰 때는 한 줄로 알린다 — 빨강은 아니다(목 벌 · 바른 짝은 잴 것이 없다). gate:backend는 마지막 단계에서 잘못 짝지어 잰다(W6 재검토 WR-05)
if (!mispaired)
  console.log(
    `알림: 1-2(검토 모드 백엔드와 잘못 짝지은 리셋 404) 건너뜀 — API_BACKEND_URL과 BACKEND_REVIEW=1이 둘 다 있을 때만 잰다(지금 ${process.env.API_BACKEND_URL ? `BACKEND_REVIEW=${process.env.BACKEND_REVIEW ?? "없음"}` : "API_BACKEND_URL 없음 — 목"})`
  )
console.log(
  `일반 빌드 스위치 검사 통과 — 목 리셋 404 · 시험 로그인 404 · 쪽 크기 상한 404 · 시험 약속 ${TEST_ONLY.length}개 404 · 손으로 만든 쿠키 401 · 검토 전용 경로 404(${reviewOnlyPaths().length}개) · 검토 막대 없음(${plainPaths.length}개 경로) · 상태 스위치 무시(${statePaths.length}개 상태 경로)${mispaired ? " · 검토 모드 백엔드와 잘못 짝지어도 리셋 404" : ""} · 시험 약속 · 인코딩 경로를 백엔드로 넘기지 않음(엿보기 백엔드 — 닿은 요청 0)`
)
