// 그 줄의 판정 표 — W4b 얇은 한 줄(상품 목록 조회 + 주문 제출 · 무통장)의 줄만 골라 돈다(수주 워크플로 W4b 검증 ① · ② · ③)
//   줄은 잠긴 파일에서 그대로 읽는다 — 복사하지 않는다: scripts/check-flow.mjs의 TABLE_ACCOUNT(글을 읽어 평가) · scripts/lib/flow-commerce.mjs의 commerceRows.
//   이 파일이 가진 것은 「어느 줄을 고를지」(이름 목록 — 표 순서 그대로)와 실행기(check-flow.mjs와 같은 꼴: 키 자동 · 같은 키 다시 보내기 · 응답 ↔ 계약 대조)뿐이다.
//   잠금(pnpm check:lock)이 다섯 파일의 해시를 지키므로 여기서 줄을 고쳐 초록을 만들 수 없다. W5는 이 파일이 아니라 check:flow 전부를 같은 기준 주소로 돈다
// 기준 주소(scripts/lib/server.mjs): FLOW_BASE가 있으면 그 주소(백엔드 직접), 없으면 빈 포트에 next start(검토 빌드 — API_BACKEND_URL이 있으면 Next 경유 · 없으면 목)
// --flows=list-cart.mjs,checkout.mjs — 그 줄의 브라우저 흐름(scripts/flow/의 모듈 · Next 경유에서만 뜻이 있다)
// MOCK_CALL_LOG — 백엔드 모드 Next가 목에 닿으면 한 줄씩 적는 파일(lib/mock/store.ts) — 주면 끝에 0줄인지 본다(검증 ② 「목 핸들러 호출 0」)
// 사용 예: FLOW_BASE=http://127.0.0.1:18081 pnpm check:flow-line · API_BACKEND_URL=… MOCK_CALL_LOG=… pnpm check:flow-line --flows=list-cart.mjs
import { existsSync, readFileSync, rmSync } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { chromium } from "playwright"

import { contractChecker } from "./lib/contract-check.mjs"
import { contractOps } from "./lib/contract-ops.mjs"
import { commerceRows } from "./lib/flow-commerce.mjs"
import { sessionCookieFor } from "./lib/login.mjs"
import { startServer } from "./lib/server.mjs"

// ── 고를 줄(이름 — 잠긴 표의 이름 그대로 · 표 순서대로 돈다) ─────────────
/** check-flow.mjs TABLE_ACCOUNT에서 뺄 줄 — 나머지(세션 · 보이는 상품 · 가격 · 조회 조건 · 설정 · 로그아웃)는 모두 */
const ACCOUNT_SKIP = new Set([
  "쪽 크기 상한 5 걸기(검토 도구)", // 계약 밖 검토 도구 POST /api/review/page-size — Next 목에서만
  "상한 5 — 응답 size 5", // 위 도구에 기댄다
  "배너 — 노출한 것만 정한 순서로(숨긴 bn-4 빠짐 · visible 칸 없음 — v0.7 · CC-31) · 사이트 안 주소", // listBanners — W5
])
/** flow-commerce.mjs에서 고를 줄 — 장바구니(주문 출처) · 주문서 제출 · 가격 바꿈 · 동시 요청 · 주문 뒤 가격(R22) */
const COMMERCE_TAKE = [
  "손님 장바구니 → 401",
  "승인 대기 장바구니 → 403(A2)",
  "한빛 장바구니 — 줄 알림 넷 · 주문 불가 · 합계는 판매 중지 줄 빼고 · 부가세 끝수 버림(256,225 → 25,622)",
  "여러 줄 담기 — 담긴 줄 + 거절 줄 다섯(열리지 않음 · 판매 중지 · MOQ 미만 · 단위 배수 아님 · 재고)",
  "모든 줄이 거절이면 409 + 걸린 줄",
  "같은 Idempotency-Key로 두 번 담기 → 한 번만",
  "같은 키를 다른 본문에 → 422",
  "수량 바꾸기 → 그 줄 알림 없음",
  "수량 0 → 400",
  "없는 줄 수량 → 404",
  "재고보다 많은 수량 → 409",
  "담기 본문 깨짐 → 400",
  "재고 모자람 · 판매 중지 줄 빼기 → 주문 가능(가격 바뀜 줄은 확인 뒤 주문 — A7)",
  "화면 합계와 다르면 409 PRICE_CHANGED + 새 합계",
  "다온 카드 결제 → 등급 권한 밖(장바구니가 비어도 이 사유가 먼저 — 우선순위)",
  "다온 빈 장바구니 주문 → 409",
  "배송지 우편번호 형식 → 400",
  "한빛 무통장 주문 — 입금 대기 · 계좌 · 기한(주문한 한국 날짜 + 3일 24:00 — A40) · 단가는 지금 거래처 가격",
  "같은 키로 다시 제출 → 같은 주문(두 번 눌러도 한 번 — 검수 2-5)",
  "주문 뒤 장바구니는 비었다",
  "주문 순간 수량 규칙 — 담은 뒤 MOQ가 바뀌면 409 QTY_RULE + 품목",
  "(정리) 그 줄 빼기",
  "동시 주문 — 재고 3에 2 + 2가 함께 들어오면 하나만 성공(A27)",
  "(정리) 진 쪽 장바구니 빼기",
  "담당자 상품별 공급가 → 그 가격 · 지우면 할인가로",
  "담은 뒤 기본가가 오르면 — 장바구니 줄 알림 · 제출하면 PRICE_CHANGED(A7)",
  "시험 약속 본문 깨짐 → 400",
  "(정리) 한빛 · 다온 장바구니 · 견적함 비우기",
  "동시 주문 다섯 번 — 재고 3에 2 + 2가 함께 들어오면 언제나 하나만 성공 · 진 쪽은 재고(A27 · 검수 1-4)",
  "같은 키로 동시에 두 번 제출 — 주문은 하나 · 두 응답이 같다(검수 2-5 · Idempotency-Key)",
  "R22 — 주문 뒤 상품별 공급가 · 할인율 · 기본가를 바꿔도 그 주문의 줄 단가 · 합계는 그대로 · 장바구니는 새 가격(A7 · A37)",
]

// ── 실행기(check-flow.mjs와 같은 꼴) ─────────────────────────
const HANBIT = "acc-hanbit"
const DAWON = "acc-dawon"
const PENDING = "acc-saebom"
const REJECTED = "acc-mirae"
const ON_SALE = 24
// 상품 사진 키 · 대표 — check-flow.mjs 머리의 PHOTOS · PHOTO_COVER와 같은 값(TABLE_ACCOUNT 사진 줄이 표 밖 이 이름을 쓴다 · 목 데이터가 원본)
const FIXTURE_PRODUCTS = JSON.parse(
  readFileSync("lib/mock/fixtures/data.json", "utf8")
).products
const PHOTOS = Object.fromEntries(FIXTURE_PRODUCTS.map((p) => [p.id, p.images]))
const PHOTO_COVER = Object.fromEntries(
  FIXTURE_PRODUCTS.map((p) => [p.id, p.cover])
)
const failures = []
const fail = (m) => failures.push(m)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const flows = (
  process.argv.find((a) => a.startsWith("--flows="))?.slice(8) ?? ""
)
  .split(",")
  .filter(Boolean)
const mockLog = process.env.MOCK_CALL_LOG
if (mockLog) rmSync(mockLog, { force: true })

const server = await startServer("FLOW_PORT")
const BASE = server.base
const requested = []
const track = (method, url) => {
  const p = new URL(url, BASE).pathname
  if (p.startsWith("/api/")) requested.push([method.toUpperCase(), p])
}
const reset = () => {
  sent.length = 0
  track("POST", "/api/review/reset")
  return fetch(`${BASE}/api/review/reset`, { method: "POST" }).then(
    (r) => r.status
  )
}
function keyedOps() {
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
    if (at && method && line.includes("#/components/parameters/IdempotencyKey"))
      ops.push([
        method,
        new RegExp("^/api" + at.replace(/\{[^}]+\}/g, "[^/]+") + "$"),
      ])
  }
  return ops
}
const KEYED = keyedOps()
const sent = []
let autoKey = 0
const cookies = new Map()
const cookieOf = async (user) => {
  if (!cookies.has(user)) cookies.set(user, await sessionCookieFor(BASE, user))
  return cookies.get(user)
}
async function api(user, method, url, body, key, raw) {
  const cookie = raw ?? (await cookieOf(user))
  const keyed = KEYED.some(
    ([m, re]) => m === method && re.test(url.split("?")[0])
  )
  const k = key ?? (keyed ? `auto-${++autoKey}` : undefined)
  const r = await send(cookie, method, url, body, k)
  if (keyed) sent.push({ cookie, method, url, body, key: k, first: r })
  return r
}
const checkContract = contractChecker()
const contractMisses = new Set()
let contractChecked = 0
async function send(cookie, method, url, body, key) {
  track(method, url)
  const r = await fetch(BASE + url, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      "content-type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const out = {
    status: r.status,
    type: r.headers.get("content-type") ?? "",
    body: await r.json().catch(() => null),
  }
  const misses = checkContract(method, url, out.status, out.type, out.body)
  if (misses) contractChecked++
  for (const m of misses ?? [])
    contractMisses.add(`${m} (${method} ${url.split("?")[0]})`)
  return out
}
const all = (list, test, what) =>
  list.every(test) ||
  `${what}이 아닌 줄: ${list
    .filter((x) => !test(x))
    .map((x) => x.id ?? x.sku)
    .join(", ")}`
const ids = (page) => page.items.map((p) => p.id)

/** check-flow.mjs의 TABLE_ACCOUNT — 잠긴 파일의 글을 그대로 평가한다(같은 이름의 값 · 함수를 넘긴다) */
function accountTable() {
  const src = readFileSync("scripts/check-flow.mjs", "utf8")
  const m = src.match(/\nconst TABLE_ACCOUNT = (\[[\s\S]*?\n\])\n/)
  if (!m)
    throw new Error("scripts/check-flow.mjs에서 TABLE_ACCOUNT를 찾지 못했다")
  const names = [
    "api",
    "HANBIT",
    "DAWON",
    "PENDING",
    "REJECTED",
    "ON_SALE",
    "PHOTOS",
    "PHOTO_COVER",
    "same",
    "all",
    "ids",
    "reset",
    "sessionCookieFor",
    "BASE",
  ]
  const values = [
    api,
    HANBIT,
    DAWON,
    PENDING,
    REJECTED,
    ON_SALE,
    PHOTOS,
    PHOTO_COVER,
    same,
    all,
    ids,
    reset,
    sessionCookieFor,
    BASE,
  ]
  return new Function(...names, `return ${m[1]}`)(...values)
}

const account = accountTable()
const commerce = commerceRows(api)
const missing = [
  ...[...ACCOUNT_SKIP].filter((n) => !account.some(([name]) => name === n)),
  ...COMMERCE_TAKE.filter((n) => !commerce.some(([name]) => name === n)),
]
if (missing.length)
  fail(`고를 줄 이름이 잠긴 표에 없다(표가 바뀌었나): ${missing.join(" · ")}`)
const TABLE = [
  ...account.filter(([name]) => !ACCOUNT_SKIP.has(name)),
  ...commerce.filter(([name]) => COMMERCE_TAKE.includes(name)),
]

let sentCount = 0
const flowNotes = []
try {
  if ((await reset()) !== 204)
    throw new Error(
      "시험 약속 리셋이 204가 아니다 — 검토 모드(백엔드 REVIEW_MODE=1 · 검토 빌드)인가"
    )
  for (const [name, run, want] of TABLE) {
    try {
      const r = await run()
      const bad = []
      if (r.status !== want.status)
        bad.push(`status ${r.status}(기대 ${want.status})`)
      if (want.code) {
        if (r.body?.code !== want.code)
          bad.push(`code ${r.body?.code}(기대 ${want.code})`)
        if (!r.type.includes("application/problem+json"))
          bad.push(`content-type ${r.type}`)
      }
      if (want.see && r.status === want.status) {
        const v = want.see(r.body)
        if (v !== true) bad.push(String(v))
      }
      if (bad.length) fail(`API ${name}: ${bad.join(" · ")}`)
    } catch (e) {
      fail(`API ${name}: ${e.message.split("\n")[0]}`)
    }
  }
  const replayed = [...sent]
  sentCount = replayed.length
  const again = await Promise.all(
    replayed.map((s) => send(s.cookie, s.method, s.url, s.body, s.key))
  )
  replayed.forEach((s, i) => {
    const r = again[i]
    if (r.status !== s.first.status || !same(r.body, s.first.body))
      fail(
        `같은 키 다시 보내기 ${s.method} ${s.url}(${s.key}): 처음 응답과 다르다 — status ${s.first.status} → ${r.status}`
      )
  })
  if (contractMisses.size)
    fail(
      `응답 ↔ 계약 대조 ${contractMisses.size}건:\n  ${[...contractMisses].join("\n  ")}`
    )

  if (flows.length) {
    const browser = await chromium.launch()
    try {
      for (const file of flows) {
        const full = path.resolve("scripts/flow", file)
        if (!existsSync(full)) {
          fail(`흐름 ${file}: 파일이 없다`)
          continue
        }
        const mod = await import(pathToFileURL(full).href)
        await reset()
        try {
          const note = await mod.run({ browser, base: BASE })
          flowNotes.push(
            `${mod.name ?? file}${typeof note === "string" ? ` — ${note}` : ""}`
          )
        } catch (e) {
          fail(`흐름 ${mod.name ?? file}(${file}): ${e.message}`)
        }
      }
    } finally {
      await browser.close()
    }
  }
  await reset()
} catch (e) {
  fail(`실행 오류: ${e.message.split("\n")[0]}`)
} finally {
  server.stop()
}

// 목 호출 0(검증 ②) — 백엔드 모드 Next가 목 상태에 닿으면 lib/mock/store.ts가 이 파일에 한 줄씩 적는다
let mockNote = ""
if (mockLog) {
  const calls = existsSync(mockLog)
    ? readFileSync(mockLog, "utf8").split("\n").filter(Boolean)
    : []
  mockNote = ` · 목 호출 ${calls.length}건`
  if (calls.length)
    fail(
      `백엔드 모드에서 목에 닿았다 ${calls.length}건 — ${calls.slice(0, 3).join(" | ")}`
    )
}

const live = contractOps().filter((o) => o.mine)
const hit = new Set()
for (const [method, p] of requested) {
  const op = live.find((o) => o.method === method && o.re.test(p))
  if (op) hit.add(op.key)
}
const where = process.env.FLOW_BASE
  ? `백엔드 직접 ${BASE}`
  : process.env.API_BACKEND_URL
    ? `Next 경유 ${BASE} → ${process.env.API_BACKEND_URL}`
    : `목 ${BASE}`
if (failures.length) {
  console.error(
    `그 줄의 판정 표 실패 ${failures.length}건(${where})\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `그 줄의 판정 표 통과(${where}) — API ${TABLE.length}줄(잠긴 표에서 고름) · 같은 키 다시 보내기 ${sentCount}건 · 응답 ↔ 계약 대조 ${contractChecked}건 · 부른 연산 ${hit.size}개${mockNote}${flowNotes.length ? ` · 흐름 ${flowNotes.length}(${flowNotes.join(" · ")})` : ""}`
)
