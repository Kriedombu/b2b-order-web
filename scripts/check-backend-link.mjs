// 백엔드 연결 검사 — W4b 검증 ④(쿠키)(공유 비밀) · 첫 요청 지연. 검토 빌드를 백엔드 모드로 띄워(API_BACKEND_URL) 잰다
//   1. 백엔드 Set-Cookie → 브라우저: Next 경유 시험 로그인 → 204 + session 쿠키 HttpOnly · SameSite=Lax · Path=/ · Max-Age 30일 · http면 Secure 없음
//   2. 앞단이 TLS를 끝낸 배포(X-Forwarded-Proto: https)면 Secure — Next가 그 머리글을 백엔드에 그대로 넘기는가
//   3. 브라우저 쿠키 → Next 서버 → 백엔드: 같은 쿠키로 서버 화면(/cart)이 그 거래처로 그려지는가(서버 조회 lib/api/server.ts가 쿠키를 넘김) · 같은 출처 /api도
//   4. 공유 비밀(INTERNAL_SECRET이 있으면): 백엔드 주소로 바로 부르면 403 DIRECT_ACCESS · Next 경유는 통과 — 게이트 실행(REQUIRE_INTERNAL_SECRET=1)에서 꺼져 있으면 빨강
//   5. 첫 요청 지연 — 띄운 뒤 첫 /api · 첫 화면(ms — 로컬 흉내라 참고값)
//   6. 어드민 연산은 넘기지 않는다(W6 W-01 · 검수 7-6 — proxy.ts 허용 목록): Next 경유 POST /api/admin/session → 404(목 모드와 같은 답) — 백엔드에는 있는 주소다
//      + 「넘기지 않았다」를 닿은 요청으로(W6 재검토 WR-01): 엿보기 백엔드(scripts/lib/spy-backend.mjs)에 짝지은 Next로 /api/admin/session ·
//        퍼센트 인코딩 /api/%61dmin/session · /api/%72eview/reset이 백엔드에 닿지 않는가(대조군 /api/settings는 닿는다). 진짜 백엔드도 `%` 경로에
//        404를 내므로(체크포인트 10 겹막이) 응답 코드만으로는 Proxy가 넘겨도 초록이 된다
// 사용: 백엔드(REVIEW_MODE=1)를 띄우고 pnpm build:review 뒤 API_BACKEND_URL=<백엔드> [INTERNAL_SECRET=<같은 값>] pnpm check:backend-link
import { startServer } from "./lib/server.mjs"
import { forwardedBy } from "./lib/spy-backend.mjs"

const backend = process.env.API_BACKEND_URL?.replace(/\/+$/, "")
if (!backend) {
  console.error(
    "API_BACKEND_URL이 없다 — 백엔드 주소를 준다(검토 빌드를 백엔드 모드로 띄운다)"
  )
  process.exit(2)
}
const secret = process.env.INTERNAL_SECRET?.trim() || null
const failures = []
const notes = []
const check = (ok, why) => {
  if (!ok) failures.push(why)
}
const attrs = (setCookie) =>
  new Set(
    setCookie
      .split(";")
      .slice(1)
      .map((a) => a.trim().toLowerCase())
  )

const server = await startServer("LINK_PORT")
const BASE = server.base
try {
  // 5. 첫 요청 지연
  let t = performance.now()
  const first = await fetch(`${BASE}/api/settings`)
  notes.push(`첫 /api ${Math.round(performance.now() - t)}ms(${first.status})`)
  check(first.status === 200, `첫 /api/settings → ${first.status}`)

  // 1. Set-Cookie → 브라우저(http)
  const login = (headers = {}) =>
    fetch(`${BASE}/api/review/login`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({ userId: "acc-hanbit" }),
    })
  const plain = await login()
  const set = plain.headers.get("set-cookie") ?? ""
  const a = attrs(set)
  check(
    plain.status === 204,
    `Next 경유 시험 로그인 → ${plain.status}(검토 모드 백엔드인가)`
  )
  check(
    set.startsWith("session="),
    `Set-Cookie가 session이 아니다: ${set.slice(0, 40)}`
  )
  for (const want of ["httponly", "samesite=lax", "path=/", "max-age=2592000"])
    check(
      a.has(want),
      `Set-Cookie에 ${want}가 없다: ${set.replace(/=[^;]+/, "=…")}`
    )
  check(!a.has("secure"), "http인데 Secure가 붙었다(브라우저가 쿠키를 버린다)")
  const cookie = set.split(";")[0]

  // 2. 앞단 TLS(X-Forwarded-Proto: https) → Secure
  const tls = await login({ "x-forwarded-proto": "https" })
  check(
    attrs(tls.headers.get("set-cookie") ?? "").has("secure"),
    "X-Forwarded-Proto: https인데 Secure가 없다 — Next가 머리글을 넘기지 않거나 백엔드가 보지 않는다"
  )

  // 3. 쿠키 → Next 서버 → 백엔드(서버 화면) · 같은 출처 /api
  const me = await fetch(`${BASE}/api/me`, { headers: { cookie } })
  check(me.status === 200, `같은 출처 /api/me(쿠키) → ${me.status}`)
  t = performance.now()
  const page = await fetch(`${BASE}/cart`, { headers: { cookie } })
  const html = await page.text()
  notes.push(
    `첫 화면 /cart ${Math.round(performance.now() - t)}ms(${page.status})`
  )
  check(
    page.status === 200 && html.includes("한빛물산 님"),
    `서버 화면 /cart가 쿠키의 거래처로 그려지지 않았다(${page.status}) — 서버 조회가 쿠키를 넘기는가`
  )
  const guest = await fetch(`${BASE}/cart`)
  check(
    !(await guest.text()).includes("한빛물산 님"),
    "쿠키 없는 /cart에 거래처 이름이 보인다"
  )

  // 6. 어드민 연산은 넘기지 않는다(proxy.ts 허용 목록)
  const admin = await fetch(`${BASE}/api/admin/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "a@b.c", password: "x" }),
  })
  check(
    admin.status === 404,
    `Next 경유 POST /api/admin/session → ${admin.status}(기대 404 — 사용자 웹 주소로 어드민 연산이 백엔드까지 간다)`
  )
  notes.push(`어드민 연산 Next 경유 ${admin.status}`)

  // 4. 공유 비밀
  const direct = await fetch(`${backend}/api/settings`)
  if (secret) {
    check(
      direct.status === 403,
      `공유 비밀이 있는데 백엔드 직접 호출이 ${direct.status}(기대 403)`
    )
    const body = await direct.json().catch(() => null)
    check(body?.code === "DIRECT_ACCESS", `직접 호출 code ${body?.code}`)
    const spoof = await fetch(`${backend}/api/settings`, {
      headers: { "x-internal-secret": "x".repeat(40) },
    })
    check(spoof.status === 403, `틀린 비밀로 직접 호출이 ${spoof.status}`)
    notes.push("공유 비밀 켬 — 직접 403 · Next 경유 통과")
  } else if (process.env.REQUIRE_INTERNAL_SECRET === "1")
    // 게이트 실행(pnpm gate:backend — with-backend --require-secret)에서는 공유 비밀이 켜져 있어야 한다(W6 재검토 WR-02 — 꺼져도 통과하던 것)
    failures.push(
      `공유 비밀이 꺼져 있다(INTERNAL_SECRET 없음 · 직접 호출 ${direct.status}) — 게이트 실행은 켠 채로 잰다(scripts/with-backend.mjs가 실행마다 무작위로 만든다)`
    )
  else notes.push(`공유 비밀 꺼짐(로컬 손 실행) — 직접 호출 ${direct.status}`)
} catch (e) {
  failures.push(`실행 오류: ${e.message}`)
} finally {
  server.stop()
}

// 6-2. 넘기지 않았다 — 닿은 요청으로(엿보기 백엔드 · 이 검사의 본 서버와 따로)
try {
  const leaks = await forwardedBy([
    { method: "POST", path: "/api/admin/session", want: false },
    { method: "POST", path: "/api/%61dmin/session", want: false },
    { method: "POST", path: "/api/%72eview/reset", want: false },
    { method: "GET", path: "/api/settings", want: true },
  ])
  for (const c of leaks)
    check(
      c.reached === c.want,
      c.want
        ? `대조군 ${c.method} ${c.path}가 엿보기 백엔드에 닿지 않았다 — 짝이 안 맞는다(${c.status})`
        : `${c.method} ${c.path}를 Next가 백엔드로 넘겼다(${c.status}) — proxy.ts 허용 목록 · 퍼센트 인코딩(WR-01)`
    )
  notes.push(
    `넘기지 않음(닿은 요청 0) — /api/admin/session · /api/%61dmin/session · /api/%72eview/reset`
  )
} catch (e) {
  failures.push(`엿보기 백엔드 실행 오류: ${e.message}`)
}

if (failures.length) {
  console.error(
    `백엔드 연결 검사 실패 ${failures.length}건(${BASE} → ${backend})\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `백엔드 연결 검사 통과(${BASE} → ${backend}) — 쿠키 속성 · Secure(https 앞단) · 쿠키 전달(서버 화면 · /api) · ${notes.join(" · ")}`
)
