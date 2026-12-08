// 응답 머리글 검사 (backlog 64) — next.config.ts의 headers() · poweredByHeader · experimental.mcpServer가 실제 응답에 걸렸는가
//   1. 일반 빌드(next start): 모든 레이아웃 경로(문서) · Route Handler(/api/me — 손님 401) · 정적 파일(첫 화면이 부르는 /_next/static 하나) ·
//      파비콘 · 없는 주소(404 문서)마다 보안 머리글 넷이 아래 값 그대로 · X-Powered-By 없음
//   2. 개발 서버(next dev): Origin 없는 POST /_next/mcp(tools/list) → 404 — 켜져 있으면 200 · text/event-stream · 도구 9(Next 16.3.8 실측)
//   + 배포 설정(W7): HSTS(max-age=31536000 · includeSubDomains · preload 없음) · X-Robots-Tag: noindex — 게이트 빌드는 DEPLOY_ENV가 없어(prod가 아님) 붙는다
//   3. 설정(next.config.ts headers()를 DEPLOY_ENV=prod · stg로 불러) — prod는 X-Robots-Tag 없음 · stg는 noindex · 둘 다 HSTS. headers()는 빌드 때
//      불려 값이 빌드에 박히므로(응답으로 prod 판을 재려면 빌드를 하나 더 해야 한다) 설정을 직접 본다
//   + CSP(W8 D24): 모든 응답에 한 벌(두 벌이면 브라우저가 둘 다 지킨다) · 지시어 표 CSP_MUST(default-src 'self' · object-src 'none' · frame-ancestors 'none' …) ·
//     script-src에 'unsafe-inline' 없음(운영 빌드는 'unsafe-eval'도 없음) · 문서는 요청마다 다른 nonce + 'strict-dynamic' + 테마 머리 스크립트 해시(lib/theme.ts를
//     여기서 따로 센다) · 문서의 모든 <script>가 테마 스크립트(해시)거나 그 nonce를 단다 · Permissions-Policy(카메라 · 마이크 · 위치 끔)
//   4. 브라우저(크롬 — 일반 빌드 · 개발 서버): 첫 화면 · 목록 · 로그인 · 404를 열어 CSP 위반(securitypolicyviolation) 0 · 하이드레이션 됨 ·
//      저장값 다크가 첫 그림에 걸림(테마 스크립트가 막히지 않음). 개발 서버는 'unsafe-eval'이 있어야 돈다(React 개발 스택)
//      + 일반 빌드 /signup 「우편번호 찾기」(6차 검토 3): 팝업 창 안에 카카오 검색 화면(iframe postcode.map.kakao.com)이 뜨고 팝업 콘솔에 CSP 오류 0 —
//      실제 카카오 스크립트 · 화면을 부른다(네트워크 필요 — check:audit처럼). 게이트 빌드는 http 문서라 스크립트가 http://postcode…를 끼운다(배포 판은 3에서 https만)
//   머리글 값을 바꾸면 아래 표도 같이 바꾼다
// 사용: pnpm build 뒤 `pnpm check:headers`(검토 빌드 뒤에 돌려도 같다 — 머리글은 두 빌드에 같다). 같은 폴더에 `pnpm dev`가 떠 있으면 끄고 돌린다
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { chromium } from "playwright"

import { THEME_SCRIPT } from "../lib/theme.ts"
import { layoutPaths } from "./lib/paths.mjs"
import { startServer } from "./lib/server.mjs"

// CSP · Permissions-Policy는 아래 lookCsp가 본다
const EXPECTED = {
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "strict-transport-security": "max-age=31536000",
  // 게이트 빌드는 DEPLOY_ENV가 없다 — prod가 아니니 noindex(배포 운영 판은 3에서)
  "x-robots-tag": "noindex",
}

// CSP 지시어마다 반드시 들 값 — 모든 응답(W8 D24 · 합본권고 표 D24)
const CSP_MUST = {
  "default-src": ["'self'"],
  "script-src": ["'self'", "https://js.tosspayments.com"],
  "style-src": ["'self'"],
  "img-src": ["'self'", "data:", "blob:", "https://storage.googleapis.com"],
  "connect-src": ["'self'"],
  // 카카오 우편번호 검색 화면(팝업 창 안 iframe — 6차 검토 3: 팝업 about:blank가 이 문서의 CSP를 물려받아 frame-src에 없으면 빈 창)
  "frame-src": ["https://*.tosspayments.com", "https://postcode.map.kakao.com"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
}
const PERMISSIONS_MUST = ["camera=()", "microphone=()", "geolocation=()"]
const THEME_HASH = `'sha256-${createHash("sha256").update(THEME_SCRIPT).digest("base64")}'`

/** 「a b; c d」 → { a: [b], c: [d] } — 같은 지시어가 두 번이면(두 벌이 「,」로 합쳐짐) __dup */
function parseCsp(value) {
  const out = {}
  for (const part of value.split(/[;,]/)) {
    const [name, ...vals] = part.trim().split(/\s+/)
    if (!name) continue
    if (out[name]) out.__dup = name
    out[name] = vals
  }
  return out
}

const failures = []
const nonces = new Set()
/** CSP · 권한 정책 — doc이면 nonce · strict-dynamic · 테마 해시 · 문서의 <script>마다 nonce */
function lookCsp(label, res, { doc = false, body = "", dev = false } = {}) {
  const value = res.headers.get("content-security-policy")
  if (value === null) {
    failures.push(`${label}: Content-Security-Policy 없음`)
    return
  }
  const csp = parseCsp(value)
  if (csp.__dup)
    failures.push(
      `${label}: CSP가 두 벌(${csp.__dup} 두 번) — 브라우저가 둘 다 지켜 nonce 없는 쪽이 스크립트를 막는다`
    )
  for (const [name, wants] of Object.entries(CSP_MUST))
    for (const want of wants)
      if (!(csp[name] ?? []).includes(want))
        failures.push(`${label}: CSP ${name}에 ${want} 없음(「${value}」)`)
  const script = csp["script-src"] ?? []
  if (script.includes("'unsafe-inline'"))
    failures.push(`${label}: script-src 'unsafe-inline' — nonce · 해시로`)
  if (!dev && script.includes("'unsafe-eval'"))
    failures.push(`${label}: script-src 'unsafe-eval' — 개발 서버에서만`)
  if (dev && doc && !script.includes("'unsafe-eval'"))
    failures.push(
      `${label}: 개발 서버 script-src에 'unsafe-eval' 없음(React 개발 스택)`
    )
  const perm = res.headers.get("permissions-policy") ?? ""
  for (const p of PERMISSIONS_MUST)
    if (!perm.split(/\s*,\s*/).includes(p))
      failures.push(`${label}: Permissions-Policy에 ${p} 없음(「${perm}」)`)
  if (!doc) return
  const nonce = script.find((v) => v.startsWith("'nonce-"))?.slice(7, -1)
  if (!nonce) failures.push(`${label}: 문서 script-src에 nonce 없음`)
  else if (nonces.has(nonce))
    failures.push(`${label}: nonce가 다른 응답과 같다(요청마다 새로)`)
  else nonces.add(nonce)
  if (!script.includes("'strict-dynamic'"))
    failures.push(`${label}: 문서 script-src에 'strict-dynamic' 없음`)
  if (!script.includes(THEME_HASH))
    failures.push(
      `${label}: 문서 script-src에 테마 머리 스크립트 해시 ${THEME_HASH} 없음`
    )
  // 문서의 <script>마다 — 테마 스크립트(해시)가 아니면 nonce가 머리글의 그 값이어야
  for (const m of body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (m[2] === THEME_SCRIPT) continue
    if (/\btype="application\/(ld\+)?json"/.test(m[1])) continue
    const got = m[1].match(/\bnonce="([^"]*)"/)?.[1]
    if (!nonce || got !== nonce) {
      failures.push(
        `${label}: <script${m[1].slice(0, 80)}>에 nonce ${got === undefined ? "없음" : `「${got}」`}(기대 응답 머리글의 nonce)`
      )
      break
    }
  }
}

const look = (label, res, opts) => {
  for (const [key, want] of Object.entries(EXPECTED)) {
    const got = res.headers.get(key)
    if (got !== want)
      failures.push(
        `${label}: ${key} ${got === null ? "없음" : `「${got}」`}(기대 「${want}」)`
      )
  }
  lookCsp(label, res, opts)
  const powered = res.headers.get("x-powered-by")
  if (powered !== null)
    failures.push(
      `${label}: X-Powered-By: ${powered} — 서버 이름을 흘린다(poweredByHeader: false)`
    )
}

/** 크롬으로 열어 CSP 위반 · 하이드레이션 · 테마 스크립트를 본다 */
const BROWSE = ["/", "/products", "/login", "/__headers-check-missing"]
async function browse(base, label, { postcode = false } = {}) {
  const browser = await chromium.launch()
  try {
    const ctx = await browser.newContext({ locale: "ko-KR" })
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("theme", "dark")
      } catch {
        // 저장소가 막힌 창 — 다크 확인이 빨강으로 드러난다
      }
      window.__csp = []
      document.addEventListener("securitypolicyviolation", (e) =>
        window.__csp.push(`${e.effectiveDirective} ${e.blockedURI || "inline"}`)
      )
    })
    const page = await ctx.newPage()
    const errors = []
    page.on("console", (m) => {
      if (
        m.type() === "error" &&
        /Content.Security.Policy|Permissions.Policy/i.test(m.text())
      )
        errors.push(m.text().slice(0, 200))
    })
    for (const p of BROWSE) {
      errors.length = 0
      await page.goto(base + p, { waitUntil: "load" })
      // 하이드레이션 — React가 붙으면 body에 __react… 속성이 생긴다(개발 서버는 첫 컴파일로 늦다 — 30초까지)
      const hydrated = await page
        .waitForFunction(
          () => Object.keys(document.body).some((k) => k.startsWith("__react")),
          null,
          { timeout: 30_000 }
        )
        .then(() => true)
        .catch(() => false)
      await page.waitForTimeout(500)
      const v = await page.evaluate(() => window.__csp)
      if (v.length)
        failures.push(
          `${label} ${p}: CSP 위반 ${v.length} — ${v.slice(0, 3).join(" · ")}`
        )
      if (errors.length) failures.push(`${label} ${p}: 콘솔 ${errors[0]}`)
      const theme = await page.evaluate(
        () => document.documentElement.dataset.theme
      )
      if (theme !== "dark")
        failures.push(
          `${label} ${p}: 저장값 다크인데 data-theme=${theme} — 테마 머리 스크립트가 막혔다`
        )
      if (!hydrated)
        failures.push(
          `${label} ${p}: 하이드레이션 안 됨 — Next 스크립트가 막혔다`
        )
    }
    // 로그인한 거래처 화면 · 폰 폭(1.10.0 후속 C1 — 스테이징 회귀: /my/orders의 좁은 폭 접기(components/kit/narrow-fold.tsx)가 넣는
    //   인라인 <script>에 nonce가 없어 script-src-elem 위반. 위 손님 화면만으로는 그 화면이 그려지지 않아 못 잡았다).
    //   목 계정 로그인(일반 빌드도 목 API — 비밀번호 test1234 · lib/mock/store.ts) → 360px로 열어 CSP 위반 · 콘솔 CSP 오류 0
    const BROWSE_SIGNED_IN = ["/my/orders"]
    const narrow = await browser.newContext({
      locale: "ko-KR",
      viewport: { width: 360, height: 740 },
    })
    await narrow.addInitScript(() => {
      window.__csp = []
      document.addEventListener("securitypolicyviolation", (e) =>
        window.__csp.push(`${e.effectiveDirective} ${e.blockedURI || "inline"}`)
      )
    })
    const login = await narrow.request.post(`${base}/api/auth/login`, {
      data: { email: "hanbit@example.com", password: "test1234" },
    })
    if (login.status() !== 200)
      failures.push(`${label} 로그인(한빛) → ${login.status()}(기대 200)`)
    const np = await narrow.newPage()
    const nErrors = []
    np.on("console", (m) => {
      if (m.type() === "error" && /Content.Security.Policy/i.test(m.text()))
        nErrors.push(m.text().slice(0, 200))
    })
    for (const p of BROWSE_SIGNED_IN) {
      nErrors.length = 0
      await np.goto(base + p, { waitUntil: "load" })
      await np
        .waitForFunction(
          () => Object.keys(document.body).some((k) => k.startsWith("__react")),
          null,
          { timeout: 30_000 }
        )
        .catch(() => {})
      await np.waitForTimeout(500)
      if (!(await np.locator("[data-slot=narrow-fold]").count()))
        failures.push(
          `${label} ${p} 360(로그인): 좁은 폭 접기 칸이 없다 — 이 화면을 보지 못했다`
        )
      const v = await np.evaluate(() => window.__csp)
      if (v.length)
        failures.push(
          `${label} ${p} 360(로그인): CSP 위반 ${v.length} — ${v.slice(0, 3).join(" · ")}`
        )
      if (nErrors.length)
        failures.push(`${label} ${p} 360(로그인): 콘솔 ${nErrors[0]}`)
    }
    if (postcode) await postcodePopup(browser, base, label)
  } finally {
    await browser.close()
  }
}

/** /signup 「우편번호 찾기」 팝업 — 카카오 검색 화면 iframe이 뜨고 팝업 콘솔에 CSP 오류가 없는가(6차 검토 3 · 스테이징 회귀: frame-src에 없어 about:blank로 멈춤) */
async function postcodePopup(browser, base, label) {
  const ctx = await browser.newContext({
    locale: "ko-KR",
    viewport: { width: 1280, height: 900 },
  })
  try {
    const page = await ctx.newPage()
    await page.goto(`${base}/signup`, { waitUntil: "load" })
    await page.waitForFunction(
      () => Object.keys(document.body).some((k) => k.startsWith("__react")),
      null,
      { timeout: 30_000 }
    )
    const errors = []
    const popupP = page.waitForEvent("popup", { timeout: 15_000 })
    await page.locator("[data-slot=postcode-find]").first().click()
    const popup = await popupP
    popup.on("console", (m) => {
      if (m.type() === "error" && /Content.Security.Policy/i.test(m.text()))
        errors.push(m.text().slice(0, 200))
    })
    let frame = null
    for (let i = 0; i < 60 && !frame; i++) {
      frame = popup
        .frames()
        .find((f) => /^https?:\/\/postcode\.map\.kakao\.com\//.test(f.url()))
      if (!frame) await popup.waitForTimeout(250)
    }
    const inputs = frame
      ? await frame
          .locator("input")
          .first()
          .waitFor({ timeout: 10_000 })
          .then(() => true)
          .catch(() => false)
      : false
    await popup.waitForTimeout(500)
    if (!frame)
      failures.push(
        `${label} /signup 우편번호 찾기: 팝업에 카카오 검색 화면 iframe 없음(프레임 ${popup
          .frames()
          .map((f) => f.url().slice(0, 60))
          .join(
            " · "
          )}) — frame-src(lib/csp.ts)에 postcode.map.kakao.com이 있는가 · 네트워크`
      )
    else if (!inputs)
      failures.push(
        `${label} /signup 우편번호 찾기: 검색 화면이 그려지지 않음(입력 칸 없음)`
      )
    if (errors.length)
      failures.push(`${label} /signup 우편번호 찾기 팝업: 콘솔 ${errors[0]}`)
  } catch (e) {
    failures.push(`${label} /signup 우편번호 찾기: ${e.message.split("\n")[0]}`)
  } finally {
    await ctx.close()
  }
}

let checked = 0
const server = await startServer("HEADERS_PORT")
try {
  let asset = null
  for (const p of layoutPaths()) {
    const res = await fetch(server.base + p, { redirect: "manual" })
    const body = await res.text()
    const doc = (res.headers.get("content-type") ?? "").startsWith("text/html")
    look(`${p} (${res.status})`, res, { doc, body })
    checked++
    asset ??= body.match(/\/_next\/static\/[^"'\s?]+\.js/)?.[0] ?? null
  }
  // 파비콘은 이 레포의 아이콘(app/icon.svg — 기본 favicon.ico는 잔재 검사가 지우게 한다)
  const extra = ["/api/me", "/icon.svg", "/__headers-check-missing"]
  if (asset) extra.push(asset)
  else failures.push("첫 화면 문서에서 /_next/static의 스크립트를 찾지 못했다")
  for (const p of extra) {
    const res = await fetch(server.base + p, { redirect: "manual" })
    const body = await res.text()
    const doc = (res.headers.get("content-type") ?? "").startsWith("text/html")
    look(`${p} (${res.status})`, res, { doc, body })
    checked++
  }
  await browse(server.base, "일반 빌드", { postcode: true })
} catch (e) {
  failures.push(`일반 빌드 실행 오류: ${e.message.split("\n")[0]}`)
} finally {
  server.stop()
}

let mcp = "재지 못함"
try {
  const dev = await startServer("HEADERS_DEV_PORT", { dev: true })
  try {
    const res = await fetch(`${dev.base}/_next/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      }),
    })
    const text = await res.text()
    const tools = new Set(
      [...text.matchAll(/"name":"([^"]+)"/g)].map((m) => m[1])
    ).size
    mcp = `${res.status}`
    const home = await fetch(`${dev.base}/`)
    lookCsp("개발 서버 /", home, {
      doc: true,
      body: await home.text(),
      dev: true,
    })
    // 개발 서버는 localhost로 연다 — 127.0.0.1은 Next 16 개발 서버가 다른 출처로 보아 HMR 웹소켓을 끊고 하이드레이션이 멎는다(CSP와 무관 · 옛 코드도 같음 실측)
    await browse(dev.base.replace("127.0.0.1", "localhost"), "개발 서버")
    if (res.status !== 404)
      failures.push(
        `개발 서버 POST /_next/mcp → ${res.status}(${res.headers.get("content-type")} · 도구 ${tools})(기대 404) — 개발 서버 MCP가 열려 있다(experimental.mcpServer: false)`
      )
  } finally {
    dev.stop()
  }
} catch (e) {
  failures.push(`개발 서버 실행 오류: ${e.message.split("\n")[0]}`)
}

// 3. 설정 — DEPLOY_ENV마다 headers()(Next의 설정 읽기 loadConfig — next.config.ts가 lib/csp.ts를 불러 Node 타입 지우기만으로는 못 읽는다 · 새 프로세스라 값이 섞이지 않는다)
const configured = (deployEnv) => {
  const out = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `const m = await import("next/dist/server/config.js"); const loadConfig = m.default.default ?? m.default
       const c = await loadConfig("phase-production-build", process.cwd())
       const all = (await c.headers()).flatMap((r) => r.headers)
       console.log(JSON.stringify(Object.fromEntries(all.map((h) => [h.key.toLowerCase(), h.value]))))`,
    ],
    { env: { ...process.env, DEPLOY_ENV: deployEnv }, encoding: "utf8" }
  )
  return JSON.parse(out.trim().split("\n").pop())
}
const deployed = {}
try {
  for (const env of ["prod", "stg"]) {
    const h = configured(env)
    deployed[env] = h["x-robots-tag"] ?? "없음"
    if (
      h["strict-transport-security"] !== EXPECTED["strict-transport-security"]
    )
      failures.push(
        `설정 DEPLOY_ENV=${env}: HSTS ${h["strict-transport-security"] ?? "없음"}(기대 「${EXPECTED["strict-transport-security"]}」)`
      )
    // 배포(stg · prod) 사진은 https만 — 로컬 백엔드(fs) 주소는 게이트 빌드에만
    const csp = h["content-security-policy"] ?? ""
    if (/127\.0\.0\.1|localhost/.test(csp))
      failures.push(
        `설정 DEPLOY_ENV=${env}: CSP에 로컬 주소(「${csp}」) — 배포에는 빼야`
      )
    if (!csp.includes("default-src 'self'"))
      failures.push(`설정 DEPLOY_ENV=${env}: CSP default-src 'self' 없음`)
    // 배포(https 문서)는 우편번호 검색 화면을 https로만 끼운다(6차 검토 3 — http는 로컬 http 문서 몫)
    const frameSrc = parseCsp(csp)["frame-src"] ?? []
    if (!frameSrc.includes("https://postcode.map.kakao.com"))
      failures.push(
        `설정 DEPLOY_ENV=${env}: CSP frame-src에 https://postcode.map.kakao.com 없음(「${frameSrc.join(" ")}」)`
      )
    if (frameSrc.some((v) => v.startsWith("http:")))
      failures.push(
        `설정 DEPLOY_ENV=${env}: CSP frame-src에 http 출처(「${frameSrc.join(" ")}」) — 배포에는 https만`
      )
    const want = env === "prod" ? undefined : "noindex"
    if (h["x-robots-tag"] !== want)
      failures.push(
        `설정 DEPLOY_ENV=${env}: X-Robots-Tag ${h["x-robots-tag"] ?? "없음"}(기대 ${want ?? "없음 — 운영은 검색에 잡혀야"})`
      )
  }
} catch (e) {
  failures.push(`설정 읽기 오류: ${e.message.split("\n")[0]}`)
}

if (failures.length) {
  console.error(
    `응답 머리글 검사 실패 ${failures.length}건\n- ${failures.slice(0, 40).join("\n- ")}${failures.length > 40 ? `\n- … ${failures.length - 40}건 더` : ""}`
  )
  process.exit(1)
}
console.log(
  `응답 머리글 검사 통과 — 일반 빌드 ${checked}개 응답(문서 · Route Handler · 정적 파일 · 파비콘 · 404)에 보안 머리글 셋 · CSP(한 벌 · 문서는 요청마다 nonce ${nonces.size}개 · strict-dynamic · 테마 해시 · 모든 <script>에 nonce) · Permissions-Policy · HSTS · noindex(게이트 빌드 — prod 아님) · X-Powered-By 없음 · 브라우저 ${BROWSE.length}쪽 × 일반 빌드 · 개발 서버 CSP 위반 0 · 우편번호 찾기 팝업 카카오 검색 화면 · 개발 서버 POST /_next/mcp → ${mcp} · 설정 X-Robots-Tag prod ${deployed.prod} · stg ${deployed.stg}`
)
