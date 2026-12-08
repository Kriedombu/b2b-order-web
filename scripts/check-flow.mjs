// 기능 흐름 게이트 — 목 API가 계약 · 규칙대로 판정하는지 + 화면에서 명령이 실제로 되는지 (backlog 29 · B33)
//   0. 검토 빌드인가 — 목 리셋 204 · 첫 화면에 검토 막대가 있다
//   1. API 판정 표 — 줄마다 [이름, 요청, 기대]. 위에서 아래로 상태가 이어진다(처음과 끝에 목 리셋)
//      이 레포의 판정: 보는 사람(손님 · 승인 전 · 거래처) × 보이는 상품(A4) · 가격(A5 · A38) · 조회 조건 · 세션(여기) +
//      장바구니 · 주문 · 결제 · 취소 · 반품 · 견적 · 고객 지원 · 시험 약속(scripts/lib/flow-commerce.mjs) — 계약 거절 코드를 모두 덮는지도 센다
//   2. 화면 명령 흐름 — 명령 화면마다 scripts/flow/의 모듈로(결과 · 거절 · 두 번 누르기 · 끊김 → 같은 키로 다시 시도):
//      U02 한꺼번에 담기 = scripts/flow/list-cart.mjs. 주문서 · 견적 · 취소는 그 화면 단위에서 더한다
//   1-1. 같은 키 다시 보내기 — 표가 끝나면 키를 받는 명령(계약 Idempotency-Key)을 같은 키 · 같은 본문으로 모두 다시 보내 처음 응답과 똑같은지
//   3. scripts/flow/*.mjs — 다른 화면의 동작 시험. 모양: `export const name = "…"` · `export async function run({ browser, base })`
//      실패면 Error를 던진다. 문자열을 돌려주면(예: 건너뜀) 끝 줄에 적는다. 파일마다 앞에서 목을 리셋한다
// 사용: pnpm build:review 뒤 `pnpm check:flow`(서버는 scripts/lib/server.mjs가 빈 포트에 띄우고 끈다)
// 기준 주소 셋(scripts/lib/server.mjs): 목 · Next 경유(API_BACKEND_URL)는 전부 돈다. 백엔드 직접(FLOW_BASE)은 API 절(1 · 1-1)만 —
//   화면 절(0 · 3 — 브라우저 · scripts/flow)은 건너뛴다: 화면은 Next가 그리고 백엔드 주소에는 화면이 없다. 그래서 「한 번도 부르지 않은 연산」도
//   실패가 아니라 끝 줄에 센다(화면만 부르는 연산은 Next 경유에서 덮는다) · 「계약에 없는 요청」은 그대로 막는다(UW-13 · 판정 #4)
// 계정은 목 데이터(lib/mock/fixtures/data.json)의 id — 판정 기대값도 그 데이터에서 왔다(목 데이터를 바꾸면 이 표도 본다)
// 로그인은 시험 로그인(scripts/lib/login.mjs — 검토 모드 전용 POST /api/review/login). 쿠키를 손으로 만들지 않는다(일반 빌드는 받지 않는다 · backlog 55)
import { existsSync, readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { chromium } from "playwright"

import { contractChecker } from "./lib/contract-check.mjs"
import { contractOps } from "./lib/contract-ops.mjs"
import { accountRows } from "./lib/flow-account.mjs"
import { commerceRows } from "./lib/flow-commerce.mjs"
import { quoteRows } from "./lib/flow-quotes.mjs"
import { gateUser, logIn, sessionCookieFor } from "./lib/login.mjs"
import { startServer } from "./lib/server.mjs"

// 목 데이터의 계정 — 이야기는 lib/mock/fixtures/build.mjs
const HANBIT = "acc-hanbit" // 거래처 A 등급 · 할인 7.5% · 상품별 공급가 8 · 절단 방지 장갑만 닫힘
const DAWON = "acc-dawon" // 거래처 C 등급 · 박스 · 봉투 · 테이프만 · 할인 없음
const PENDING = "acc-saebom" // 승인 대기
const REJECTED = "acc-mirae" // 반려
const ON_SALE = 24 // 판매 중인 상품(판매 중지 1 빼고)
// 상품 사진 키(계약 1.4.0 — 관리자가 정한 순서) · 대표(1.5.0 — 순서와 따로). 목 데이터가 원본이고 백엔드 시드가 같은 키 · 순서 · 대표를 받는다
const FIXTURE_PRODUCTS = JSON.parse(
  readFileSync("lib/mock/fixtures/data.json", "utf8")
).products
const PHOTOS = Object.fromEntries(FIXTURE_PRODUCTS.map((p) => [p.id, p.images]))
const PHOTO_COVER = Object.fromEntries(
  FIXTURE_PRODUCTS.map((p) => [p.id, p.cover])
)
const MODULES = "scripts/flow"
const failures = []
let checks = 0
const fail = (m) => failures.push(m)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// FLOW_PART=table — 판정 표 · 화면 절 · 주소 대조만(scripts/flow 모듈은 건너뜀 — 모듈은 check:flow-chromium-1 · -2가 엔진 스크립트로 반씩 · 1.10.0에서 한 명령이 10분을 넘었다)
const TABLE_ONLY = process.env.FLOW_PART === "table"
const DIRECT = Boolean(process.env.FLOW_BASE) // 백엔드 직접 — 화면 절을 건너뛴다(머리 「기준 주소 셋」)
const server = await startServer("FLOW_PORT")
const BASE = server.base
// 목 리셋은 멱등 키 기록도 지운다 — 아래 「같은 키 다시 보내기」는 리셋 뒤에 보낸 것만 다시 보낸다
// 주소 대조(실행) — 게이트가 보낸 /api 요청(판정 표 · 목 리셋 · 브라우저 화면 · 흐름 모듈의 ctx.request)을 모두 모아 끝에서 계약 연산과 맞춘다
const requested = [] // [메서드, 경로]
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

// 같은 키 다시 보내기 — 계약에서 Idempotency-Key를 받는 연산(메서드 · 경로 정규식). 표의 요청이 키를 주지 않으면 자동으로 붙인다
// (실제 화면 lib/api/client.ts도 명령마다 키를 붙인다). 표가 끝나면 보낸 것을 같은 키 · 같은 본문으로 모두 다시 보내 처음 응답과 똑같은지 본다 —
// 그 사이 상태가 바뀌어도(취소 · 기한 작업 · 담당자 동작) 「처음 결과 그대로」여야 한다(목이 저장한 응답이 상태를 가리키면 여기서 걸린다)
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

// 계정마다 시험 로그인 쿠키(검토 모드 전용 POST /api/review/login — backlog 55) — 한 번 받아 쓴다(세션은 목 리셋에도 남는다)
const cookies = new Map()
const cookieOf = async (user) => {
  if (!cookies.has(user)) cookies.set(user, await sessionCookieFor(BASE, user))
  return cookies.get(user)
}

/** user: 계정 id(시험 로그인 쿠키로) · "guest"나 null이면 쿠키 없음(손님). raw면 그 쿠키 헤더를 그대로 */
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
  // 응답 ↔ 계약 대조 — 표의 기대와 상관없이 응답마다(scripts/lib/contract-check.mjs)
  const misses = checkContract(method, url, out.status, out.type, out.body)
  if (misses) contractChecked++
  for (const m of misses ?? [])
    contractMisses.add(`${m} (${method} ${url.split("?")[0]})`)
  return out
}
const checkContract = contractChecker()
const contractMisses = new Set()
let contractChecked = 0
const all = (list, test, what) =>
  list.every(test) ||
  `${what}이 아닌 줄: ${list
    .filter((x) => !test(x))
    .map((x) => x.id ?? x.sku)
    .join(", ")}`
const ids = (page) => page.items.map((p) => p.id)

// ── 1. API 판정 표 ─────────────────────────────────────────
// [이름, 요청, 기대] — 기대: status · code(problem+json이어야 한다) · see(본문 → true 또는 틀린 까닭)
const TABLE_ACCOUNT = [
  // 세션 — 로그인 쿠키는 세션 토큰이다(계정 id를 넣은 쿠키는 손님 · backlog 55)
  [
    "손님 /me → 401",
    () => api("guest", "GET", "/api/me"),
    {
      status: 401,
      code: "UNAUTHORIZED",
      see: (b) => b.type === "/problems/unauthorized" || `type ${b.type}`,
    },
  ],
  [
    "계정 id를 손으로 넣은 쿠키 → 손님 401",
    () =>
      api(null, "GET", "/api/me", undefined, undefined, `session=${HANBIT}`),
    { status: 401, code: "UNAUTHORIZED" },
  ],
  [
    "시험 로그인한 거래처 /me — A 등급 권한 셋",
    () => api(HANBIT, "GET", "/api/me"),
    {
      status: 200,
      see: (b) =>
        (b.id === HANBIT &&
          b.status === "approved" &&
          b.grade === "A 등급" &&
          same(b.permissions, { quote: true, card: true, transfer: true })) ||
        `${b.id} ${b.status} ${b.grade} ${JSON.stringify(b.permissions)}`,
    },
  ],
  [
    "승인 대기 /me — 등급 없음 · 권한 없음(A2)",
    () => api(PENDING, "GET", "/api/me"),
    {
      status: 200,
      see: (b) =>
        (b.status === "pending" &&
          b.grade === null &&
          same(b.permissions, {
            quote: false,
            card: false,
            transfer: false,
          })) ||
        `${b.status} ${b.grade} ${JSON.stringify(b.permissions)}`,
    },
  ],
  [
    "반려 /me — 사유가 있다",
    () => api(REJECTED, "GET", "/api/me"),
    {
      status: 200,
      see: (b) =>
        (b.status === "rejected" && Boolean(b.rejectReason)) ||
        `${b.status} ${b.rejectReason}`,
    },
  ],
  [
    "시험 로그인 — 없는 계정 → 404",
    () => api(null, "POST", "/api/review/login", { userId: "nobody" }),
    { status: 404, code: "NOT_FOUND" },
  ],
  [
    "시험 로그인 — 계정 id가 없는 본문 → 400",
    () => api(null, "POST", "/api/review/login", { user: HANBIT }),
    { status: 400, code: "BAD_REQUEST" },
  ],
  // 보이는 상품(A1 · A4) · 가격(A5 · A38)
  [
    "손님 목록 — 판매 중 전부 · 가격 없음 · 판매 중지 빠짐",
    () => api("guest", "GET", "/api/products?size=48"),
    {
      status: 200,
      see: (b) =>
        b.total !== ON_SALE
          ? `total ${b.total}(기대 ${ON_SALE})`
          : ids(b).includes("tp-0299")
            ? "판매 중지 tp-0299가 목록에 있다"
            : all(b.items, (p) => p.price === null, "가격 null"),
    },
  ],
  [
    "기본 쪽 크기 12",
    () => api("guest", "GET", "/api/products"),
    {
      status: 200,
      see: (b) =>
        (b.size === 12 && b.items.length === 12 && b.page === 1) ||
        `size ${b.size} · ${b.items.length}줄`,
    },
  ],
  [
    "승인 대기 목록 — 가격 없음(A1 · A2)",
    () => api(PENDING, "GET", "/api/products?size=48"),
    {
      status: 200,
      see: (b) =>
        (b.total === ON_SALE &&
          all(b.items, (p) => p.price === null, "가격 null")) ||
        `total ${b.total}`,
    },
  ],
  [
    "한빛 목록 — 닫힌 절단 방지 장갑 빠짐 · 모두 가격 있음",
    () => api(HANBIT, "GET", "/api/products?size=48"),
    {
      status: 200,
      see: (b) =>
        b.total !== ON_SALE - 1
          ? `total ${b.total}(기대 ${ON_SALE - 1})`
          : ids(b).includes("gl-0810")
            ? "닫힌 gl-0810이 보인다"
            : all(b.items, (p) => p.price !== null, "가격 있음"),
    },
  ],
  [
    "한빛 상품별 공급가 — 택배 박스 1호 21,600원 · 낱개 432원",
    () => api(HANBIT, "GET", "/api/products/bx-0101"),
    {
      status: 200,
      see: (b) =>
        same(b.price, { packPrice: 21600, unitPrice: 432 }) ||
        JSON.stringify(b.price),
    },
  ],
  [
    "한빛 할인가 끝수 버림 — 15,750 × 0.925 = 14,568.75 → 14,568 · 낱개 1,456(A38)",
    () => api(HANBIT, "GET", "/api/products/bd-0705"),
    {
      status: 200,
      see: (b) =>
        same(b.price, { packPrice: 14568, unitPrice: 1456 }) ||
        JSON.stringify(b.price),
    },
  ],
  [
    "다온 기본가 — 할인율 없음",
    () => api(DAWON, "GET", "/api/products/bx-0103"),
    {
      status: 200,
      see: (b) =>
        same(b.price, { packPrice: 27000, unitPrice: 900 }) ||
        JSON.stringify(b.price),
    },
  ],
  [
    "다온 — 열리지 않은 분류의 상품을 주소로 열면 404(A4)",
    () => api(DAWON, "GET", "/api/products/cs-0401"),
    { status: 404, code: "PRODUCT_NOT_OFFERED" },
  ],
  [
    "한빛 — 닫힌 상품을 주소로 열면 404",
    () => api(HANBIT, "GET", "/api/products/gl-0810"),
    { status: 404, code: "PRODUCT_NOT_OFFERED" },
  ],
  [
    "손님 — 같은 상품은 열린다(가격 없음)",
    () => api("guest", "GET", "/api/products/gl-0810"),
    {
      status: 200,
      see: (b) =>
        (b.price === null && b.returnable === false) ||
        `price ${JSON.stringify(b.price)} · returnable ${b.returnable}`,
    },
  ],
  [
    "없는 상품 → 404",
    () => api("guest", "GET", "/api/products/nope"),
    { status: 404, code: "PRODUCT_NOT_FOUND" },
  ],
  [
    "판매 중지 상품 상세 — 열리고 discontinued",
    () => api("guest", "GET", "/api/products/tp-0299"),
    {
      status: 200,
      see: (b) =>
        (b.discontinued === true && b.stock === "out") ||
        `discontinued ${b.discontinued} · stock ${b.stock}`,
    },
  ],
  // 상품 사진(계약 1.4.0) — 응답 모양 · 순서 · 대표. 주소는 서버가 만든 절대 주소(형식은 응답 ↔ 계약 대조가 본다)
  [
    "사진 0장 — 상세 images [] · image null",
    () => api("guest", "GET", "/api/products/bd-0705"),
    {
      status: 200,
      see: (b) =>
        (same(b.images, []) && b.image === null) ||
        `images ${b.images?.length} · image ${JSON.stringify(b.image)}`,
    },
  ],
  [
    "사진 1장 — 상세 images 1 · 대표 = 그 한 장 · small ≠ large",
    () => api(DAWON, "GET", "/api/products/bx-0103"),
    {
      status: 200,
      see: (b) =>
        (same(
          b.images.map((x) => x.key),
          PHOTOS["bx-0103"]
        ) &&
          PHOTOS["bx-0103"].length === 1 &&
          same(b.image, b.images[0]) &&
          b.image.small !== b.image.large) ||
        JSON.stringify(b.images),
    },
  ],
  [
    "사진 여러 장 — 택배 박스 1호 3장 · 목 데이터 순서 · 대표 = 첫째",
    () => api(HANBIT, "GET", "/api/products/bx-0101"),
    {
      status: 200,
      see: (b) =>
        (PHOTOS["bx-0101"].length === 3 &&
          same(
            b.images.map((x) => x.key),
            PHOTOS["bx-0101"]
          ) &&
          same(b.image, b.images[0])) ||
        b.images.map((x) => x.key).join(","),
    },
  ],
  [
    "사진 5장(상한) — OPP 테이프 · 순서 그대로",
    () => api("guest", "GET", "/api/products/tp-0301"),
    {
      status: 200,
      see: (b) =>
        (b.images.length === 5 &&
          same(
            b.images.map((x) => x.key),
            PHOTOS["tp-0301"]
          )) ||
        b.images.map((x) => x.key).join(","),
    },
  ],
  [
    "대표가 첫째가 아닌 상품(1.5.0) — OPP 테이프 대표 = 셋째 · 상세 images는 정한 순서 그대로 · image는 images 안의 한 장",
    () => api(HANBIT, "GET", "/api/products/tp-0301"),
    {
      status: 200,
      see: (b) =>
        (PHOTO_COVER["tp-0301"] === PHOTOS["tp-0301"][2] &&
          b.image?.key === PHOTOS["tp-0301"][2] &&
          same(
            b.images.map((x) => x.key),
            PHOTOS["tp-0301"]
          ) &&
          same(
            b.images.find((x) => x.key === b.image.key),
            b.image
          )) ||
        `image ${b.image?.key} · images ${b.images.map((x) => x.key).join(",")}`,
    },
  ],
  [
    "목록 요약(1.5.0) — OPP 테이프 image = 대표(셋째 · 첫째 아님)",
    () => api("guest", "GET", "/api/products?size=48"),
    {
      status: 200,
      see: (b) => {
        const p = b.items.find((x) => x.id === "tp-0301")
        return (
          (p?.image?.key === PHOTOS["tp-0301"][2] &&
            p.image.key !== PHOTOS["tp-0301"][0]) ||
          `tp-0301 요약 image ${p?.image?.key ?? "(목록에 없음)"}`
        )
      },
    },
  ],
  [
    "판매 중지 상품에도 사진 — 그대로 둔다(설계안 Q9)",
    () => api("guest", "GET", "/api/products/tp-0299"),
    {
      status: 200,
      see: (b) =>
        (b.images.length > 0 &&
          same(
            b.images.map((x) => x.key),
            PHOTOS["tp-0299"]
          )) ||
        `images ${b.images.length}`,
    },
  ],
  [
    "목록 요약 — 사진 있는 상품은 대표(목 데이터 cover — 1.5.0) · 없는 상품은 null",
    () => api("guest", "GET", "/api/products?size=48"),
    {
      status: 200,
      see: (b) =>
        all(
          b.items,
          (p) => (p.image?.key ?? null) === (PHOTO_COVER[p.id] ?? null),
          "대표 사진"
        ),
    },
  ],
  [
    "장바구니 줄 — 요약을 따라 대표 사진(있는 줄 · 없는 줄)",
    () => api(HANBIT, "GET", "/api/cart"),
    {
      status: 200,
      see: (b) =>
        (b.lines.some((l) => l.product.image) &&
          b.lines.some((l) => !l.product.image) &&
          all(
            b.lines.map((l) => l.product),
            (p) => (p.image?.key ?? null) === (PHOTO_COVER[p.id] ?? null),
            "대표 사진"
          ) === true) ||
        "장바구니 줄의 대표 사진이 목 데이터와 다르다",
    },
  ],
  [
    "견적함 줄 — 요약을 따라 대표 사진",
    () => api(HANBIT, "GET", "/api/quote-basket"),
    {
      status: 200,
      see: (b) =>
        all(
          b.lines.map((l) => l.product),
          (p) => (p.image?.key ?? null) === (PHOTO_COVER[p.id] ?? null),
          "대표 사진"
        ),
    },
  ],
  [
    "사진 주소 — 받은 주소에서 small · large가 JPEG로 온다",
    async () => {
      const d = await api("guest", "GET", "/api/products/bx-0101")
      const got = []
      for (const x of d.body.images)
        for (const u of [x.small, x.large]) {
          const r = await fetch(u)
          got.push(`${r.status} ${r.headers.get("content-type")}`)
          await r.arrayBuffer()
        }
      return { status: d.status, type: d.type, body: got }
    },
    {
      status: 200,
      see: (got) => got.every((x) => x === "200 image/jpeg") || got.join(" · "),
    },
  ],
  // 조회 조건
  [
    "모르는 정렬 → 400",
    () => api("guest", "GET", "/api/products?sort=cheap"),
    { status: 400, code: "BAD_REQUEST" },
  ],
  [
    "쪽 크기 49 → 400(상한 48)",
    () => api("guest", "GET", "/api/products?size=49"),
    { status: 400, code: "BAD_REQUEST" },
  ],
  [
    "없는 분류 → 400",
    () => api("guest", "GET", "/api/products?category=nowhere"),
    { status: 400, code: "BAD_REQUEST" },
  ],
  [
    "품번 검색(대소문자 무시 — A43)",
    () => api("guest", "GET", "/api/products?q=bx-01&sort=sku"),
    {
      status: 200,
      see: (b) =>
        same(
          b.items.map((p) => p.sku),
          ["BX-0101", "BX-0103", "BX-0105"]
        ) || b.items.map((p) => p.sku).join(","),
    },
  ],
  [
    "품번 검색 — 하이픈 · 빈칸 없이도(bx0101 · bx 01 01 → BX-0101 — 백엔드 src/search.ts와 같은 비교)",
    async () => {
      const r = await api("guest", "GET", "/api/products?q=bx0101&sort=sku")
      const spaced = await api(
        "guest",
        "GET",
        `/api/products?q=${encodeURIComponent("bx 01 01")}&sort=sku`
      )
      return { ...r, body: { first: r.body, spaced: spaced.body } }
    },
    {
      status: 200,
      see: (b) =>
        (same(
          b.first.items.map((p) => p.sku),
          ["BX-0101"]
        ) &&
          same(
            b.spaced.items.map((p) => p.sku),
            ["BX-0101"]
          )) ||
        `${b.first.items.map((p) => p.sku)} · ${b.spaced.items.map((p) => p.sku)}`,
    },
  ],
  [
    "품번 검색 — 정말 없는 품번(bx9999)은 빈 쪽",
    () => api("guest", "GET", "/api/products?q=bx9999"),
    {
      status: 200,
      see: (b) => (b.total === 0 && b.items.length === 0) || `total ${b.total}`,
    },
  ],
  [
    "규격 검색 — 1000mm",
    () => api("guest", "GET", "/api/products?q=1000mm"),
    { status: 200, see: (b) => ids(b).includes("cs-0402") || ids(b).join(",") },
  ],
  [
    "검색 칸 고르기(1.11.0 field) — 품번 칸(bx0101 → BX-0101) · 규격 칸(1000mm → cs-0402) · 품명 칸에는 규격 말이 안 잡힘",
    async () => {
      const get = async (q, field) =>
        (
          await api(
            "guest",
            "GET",
            `/api/products?q=${encodeURIComponent(q)}&field=${field}&size=48&sort=sku`
          )
        ).body
      const r = await api(
        "guest",
        "GET",
        "/api/products?q=bx0101&field=sku&sort=sku"
      )
      return {
        ...r,
        body: {
          sku: r.body,
          spec: await get("1000mm", "spec"),
          nameSpec: await get("1000mm", "name"),
          skuName: await get("박스", "sku"),
          nameName: await get("박스", "name"),
          allName: await get("박스", "all"),
        },
      }
    },
    {
      status: 200,
      see: (b) =>
        (same(
          b.sku.items.map((p) => p.sku),
          ["BX-0101"]
        ) &&
          ids(b.spec).includes("cs-0402") &&
          b.nameSpec.total === 0 &&
          b.skuName.total === 0 &&
          b.nameName.total > 0 &&
          same(ids(b.nameName), ids(b.allName))) ||
        JSON.stringify([
          b.sku.items.map((p) => p.sku),
          ids(b.spec),
          b.nameSpec.total,
          b.skuName.total,
          b.nameName.total,
          b.allName.total,
        ]),
    },
  ],
  [
    "검색 칸 — q가 비면 field를 보지 않음(전체와 같은 결과)",
    async () => {
      const r = await api("guest", "GET", "/api/products?field=sku&size=48")
      const all = await api("guest", "GET", "/api/products?size=48")
      return { ...r, body: { f: r.body, all: all.body } }
    },
    {
      status: 200,
      see: (b) =>
        (b.f.total === b.all.total && same(ids(b.f), ids(b.all))) ||
        `${b.f.total} · ${b.all.total}`,
    },
  ],
  [
    "목록 밖 검색 칸(field=price) → 400",
    () => api("guest", "GET", "/api/products?q=bx&field=price"),
    { status: 400, code: "BAD_REQUEST" },
  ],
  [
    "신상품 탭",
    () => api("guest", "GET", "/api/products?tab=new&size=48"),
    {
      status: 200,
      see: (b) =>
        (b.total === 8 && all(b.items, (p) => p.isNew, "신상품")) ||
        `total ${b.total}`,
    },
  ],
  [
    "재고 있음만",
    () => api("guest", "GET", "/api/products?inStock=true&size=48"),
    {
      status: 200,
      see: (b) =>
        (b.total === 22 &&
          all(b.items, (p) => p.stock !== "out", "재고 있음")) ||
        `total ${b.total}`,
    },
  ],
  [
    "손님 가격순 → 추천순으로 대신(기본가 순서가 드러나지 않게 — 2026-10-24)",
    async () => {
      const [a, b] = await Promise.all([
        api("guest", "GET", "/api/products?sort=price_asc&size=48"),
        api("guest", "GET", "/api/products?sort=recommended&size=48"),
      ])
      return {
        status: a.status,
        type: a.type,
        body: [ids(a.body), ids(b.body)],
      }
    },
    {
      status: 200,
      see: ([a, b]) => same(a, b) || `가격순 ${a.join(",")} ≠ 추천순`,
    },
  ],
  [
    "다온 가격 낮은 순 — 거래처 가격으로",
    () => api(DAWON, "GET", "/api/products?sort=price_asc&size=48"),
    {
      status: 200,
      see: (b) =>
        b.items.every(
          (p, i, a) => i === 0 || a[i - 1].price.packPrice <= p.price.packPrice
        ) || b.items.map((p) => p.price.packPrice).join(","),
    },
  ],
  [
    "다온 분류 수 — 열린 셋만 · 완충재 0 · 테이프 4(다온만 보는 「고른 거래처만」 tp-0330 — 계약 1.10.0)",
    () => api(DAWON, "GET", "/api/categories"),
    {
      status: 200,
      see: (b) => {
        const n = Object.fromEntries(b.map((c) => [c.id, c.count]))
        return (
          (n.box === 5 && n.mailer === 3 && n.tape === 4 && n.cushion === 0) ||
          JSON.stringify(n)
        )
      },
    },
  ],
  [
    "손님 분류 수 합 = 판매 중 상품",
    () => api("guest", "GET", "/api/categories"),
    {
      status: 200,
      see: (b) =>
        b.reduce((a, c) => a + c.count, 0) === ON_SALE ||
        `합 ${b.reduce((a, c) => a + c.count, 0)}`,
    },
  ],
  // 쪽 크기 — 서버가 요청보다 작게 답할 수 있다(계약 ProductPage.size · backlog 51)
  [
    "쪽 크기 상한 5 걸기(검토 도구)",
    () => api(null, "POST", "/api/review/page-size", { cap: 5 }),
    { status: 204 },
  ],
  [
    "상한 5 — 응답 size 5",
    () => api("guest", "GET", "/api/products?size=12"),
    {
      status: 200,
      see: (b) =>
        (b.size === 5 && b.items.length === 5) ||
        `size ${b.size} · ${b.items.length}줄`,
    },
  ],
  [
    "목 리셋 → 상한도 처음으로",
    async () => {
      await reset()
      return api("guest", "GET", "/api/products")
    },
    { status: 200, see: (b) => b.size === 12 || `size ${b.size}` },
  ],
  // 기준값 · 배너
  [
    "설정 — 입금 기한 3일 · 반품 7일 · 부가세 0.1",
    () => api("guest", "GET", "/api/settings"),
    {
      status: 200,
      see: (b) =>
        (b.transferDeadlineDays === 3 &&
          b.returnPeriodDays === 7 &&
          b.vatRate === 0.1) ||
        `${b.transferDeadlineDays} · ${b.returnPeriodDays} · ${b.vatRate}`,
    },
  ],
  [
    "배너 — 노출한 것만 정한 순서로(숨긴 bn-4 빠짐 · visible 칸 없음 — v0.7 · CC-31) · 사이트 안 주소",
    () => api("guest", "GET", "/api/banners"),
    {
      status: 200,
      see: (b) =>
        (b.map((x) => x.id).join() === "bn-1,bn-2,bn-3" &&
          b.every((x) => !("visible" in x)) &&
          all(b, (x) => x.href.startsWith("/"), "사이트 안 주소")) ||
        `${b.map((x) => x.id)}`,
    },
  ],
  // 로그아웃 — 그 세션만 지운다(다른 쿠키는 그대로)
  [
    "로그아웃 → 204 · 그 쿠키는 손님",
    async () => {
      const own = await sessionCookieFor(BASE, HANBIT)
      const out = await api(
        null,
        "POST",
        "/api/auth/logout",
        undefined,
        undefined,
        own
      )
      if (out.status !== 204) return out
      return api(null, "GET", "/api/me", undefined, undefined, own)
    },
    { status: 401, code: "UNAUTHORIZED" },
  ],
  ["다른 세션은 그대로", () => api(HANBIT, "GET", "/api/me"), { status: 200 }],
]

// 단위 2 — 장바구니 · 주문 · 결제 · 취소 · 반품 · 견적 · 고객 지원 · 시험 약속(scripts/lib/flow-commerce.mjs)
// 계정 명령 표(W1 단위 13)는 맨 끝 — 새 가입 · 탈퇴 · 비밀번호가 앞 표의 상태를 건드리지 않게
const TABLE = [
  ...TABLE_ACCOUNT,
  ...commerceRows(api),
  // 견적 1.10.0(UW-22 — 거절 · 거둠 · 답 · 차수 · 되살림 — scripts/lib/flow-quotes.mjs)
  ...quoteRows(api),
  ...accountRows(api, BASE, track),
]

// 거절 코드 덮기 — 계약의 거절 enum 값마다 판정 표의 한 줄 이상(기대 code 또는 covers). 계정 묶음(가입 · 로그인 · 탈퇴)은 그 단위에서
const COVER = [
  "ProductRejectionCode",
  "CartRejectionCode",
  "OrderRejectionCode",
  "OrderActionRejectionCode",
  "QuoteRejectionCode",
  "AuthRejectionCode",
  "SignupRejectionCode",
  "WithdrawRejectionCode",
]
function contractEnum(name) {
  const lines = readFileSync("contract/openapi.yaml", "utf8").split("\n")
  const start = lines.indexOf(`    ${name}:`)
  for (const line of lines.slice(start + 1)) {
    if (/^ {0,4}\S/.test(line)) break
    const m = line.match(/^\s+enum:\s*\[(.*)\]\s*$/)
    if (m) return m[1].split(",").map((v) => v.trim())
  }
  return []
}

// ── 2. 화면 ────────────────────────────────────────────────
async function screen(browser, user, width, run) {
  const ctx = await browser.newContext({
    viewport: { width, height: 900 },
    locale: "ko-KR",
  })
  if (!(await logIn(ctx, BASE, user)))
    throw new Error("시험 로그인이 404 — 검토 빌드(pnpm build:review)인가")
  const page = await ctx.newPage()
  try {
    await run(page)
  } finally {
    await ctx.close()
  }
}
const expect = (name, got, want) => {
  checks++
  if (!same(got, want))
    fail(`${name}: ${JSON.stringify(got)} (기대 ${JSON.stringify(want)})`)
}

// ── 실행 ───────────────────────────────────────────────────
let modules = []
let routeNote = ""
let sentCount = 0 // 같은 키로 다시 보낸 명령 수
const notes = [] // 모듈이 돌려준 한 줄(예: 「견본 없음 — 건너뜀」)
try {
  if ((await reset()) !== 204)
    throw new Error("목 리셋이 204가 아니다 — 검토 빌드(pnpm build:review)인가")

  for (const [name, run, want] of TABLE) {
    checks++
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

  // 같은 키 다시 보내기 — 리셋 뒤 표가 키를 붙여 보낸 명령 모두
  if (!KEYED.length) fail("계약에서 Idempotency-Key를 받는 연산을 찾지 못했다")
  // 처음 응답이 5xx면 빼다 — 서버가 기억하지 않는 답이다(계약 1.9.0 cancelOrder 502 PG_UNAVAILABLE — 같은 키로 다시 보내면 다시 판정한다)
  // 403 REAUTH_REQUIRED도 뺀다 — 다시 확인 문은 재전송 기록 앞에서 답한다(계약 1.10.0 updateRefundAccount 차례 401 → 403 → 400 → 404 → 409 · 백엔드 needReauth와 같음).
  //   표가 다시 확인한 뒤라 같은 키로 다시 보내면 처음으로 처리된다(기억된 답이 없다)
  // 401 UNAUTHORIZED · 403 ACCOUNT_NOT_APPROVED · 403 ACCOUNT_SUSPENDED도 뺀다 — 로그인 · 승인 · 정지 문도 재전송 기록 앞에서 답하고 기억하지 않는다
  //   (백엔드 — 다시 확인과 같은 까닭: 로그인 · 승인 · 정지가 풀린 뒤 같은 키로 다시 보내면 처리돼야 한다). 그 세션이 나중에 끝나면
  //   다시 보낸 답이 갈린다(1.10.0 후속 W2 — 회사 연락처 승인 대기 403 ACCOUNT_NOT_APPROVED가 다시 보낼 때 401)
  const UNREMEMBERED = new Set([
    "REAUTH_REQUIRED",
    "UNAUTHORIZED",
    "ACCOUNT_NOT_APPROVED",
    "ACCOUNT_SUSPENDED",
  ])
  const replayed = sent.filter(
    (s) => s.first.status < 500 && !UNREMEMBERED.has(s.first.body?.code)
  )
  sentCount = replayed.length
  const again = await Promise.all(
    replayed.map((s) => send(s.cookie, s.method, s.url, s.body, s.key))
  )
  replayed.forEach((s, i) => {
    checks++
    const r = again[i]
    if (r.status !== s.first.status || !same(r.body, s.first.body))
      fail(
        `같은 키 다시 보내기 ${s.method} ${s.url}(${s.key}): 처음 응답과 다르다 — status ${s.first.status} → ${r.status}${r.status === s.first.status ? ` · 본문 ${JSON.stringify(r.body).slice(0, 160)}` : ""}`
      )
  })

  checks++
  if (contractMisses.size)
    fail(
      `응답 ↔ 계약 대조 ${contractMisses.size}건:\n  ${[...contractMisses].join("\n  ")}`
    )

  const covered = new Set(
    TABLE.flatMap(([, , w]) => [w.code, ...(w.covers ?? [])]).filter(Boolean)
  )
  for (const name of COVER) {
    const values = contractEnum(name)
    if (!values.length) fail(`계약에서 ${name}을 찾지 못했다`)
    for (const v of values)
      if (!covered.has(v)) fail(`판정 표가 계약 ${name}.${v}을 덮지 않는다`)
  }

  // 브라우저 — 맥락을 열 때마다 화면 요청 · ctx.request를 주소 대조에 적는다(흐름 모듈도 이 browser를 받는다)
  // 백엔드 직접이면 열지 않는다(화면 절 0 · 3 건너뜀)
  const raw = DIRECT ? null : await chromium.launch()
  const browser =
    raw &&
    new Proxy(raw, {
      get(target, prop) {
        if (prop === "newContext")
          return async (...args) => {
            const ctx = await target.newContext(...args)
            ctx.on("request", (r) => track(r.method(), r.url()))
            for (const m of [
              "get",
              "post",
              "fetch",
              "put",
              "delete",
              "patch",
            ]) {
              const orig = ctx.request[m].bind(ctx.request)
              ctx.request[m] = (url, opts) => {
                track(m === "fetch" ? (opts?.method ?? "GET") : m, url)
                return orig(url, opts)
              }
            }
            return ctx
          }
        const v = target[prop]
        return typeof v === "function" ? v.bind(target) : v
      },
    })
  try {
    // 0. 검토 빌드 — 첫 화면 맨 위에 검토 막대(계정 바꾸기)
    if (browser)
      await screen(browser, gateUser(), 1280, async (page) => {
        await page.goto(`${BASE}/`, { waitUntil: "load" })
        expect(
          "검토 빌드 — 첫 화면에 검토 막대",
          await page.locator("[data-slot=review-bar]").count(),
          1
        )
      })

    // ── 3. scripts/flow/*.mjs ──
    modules =
      !browser || TABLE_ONLY
        ? []
        : existsSync(MODULES)
          ? readdirSync(MODULES)
              .filter((f) => f.endsWith(".mjs"))
              .sort()
          : []
    for (const file of modules) {
      const mod = await import(pathToFileURL(path.resolve(MODULES, file)).href)
      const name = mod.name ?? file
      await reset()
      checks++
      try {
        if (typeof mod.run !== "function")
          throw new Error("export async function run({ browser, base })이 없다")
        const note = await mod.run({ browser, base: BASE })
        if (typeof note === "string") notes.push(`${name} — ${note}`)
      } catch (e) {
        fail(`흐름 ${name}(${file}): ${e.message.split("\n")[0]}`)
      }
    }
  } finally {
    await browser?.close()
  }
  await reset()

  // 주소 대조(실행) — 계약에 없는 요청 · 한 번도 부르지 않은 연산(자리만 · 어드민 레포 몫 /admin/* 빼고)
  const live = contractOps().filter((o) => o.mine)
  const OUTSIDE = new Set(["POST /api/review/page-size"]) // 계약 밖 검토 도구(scripts/check-routes.mjs OUTSIDE와 같다)
  const hit = new Set()
  const stray = new Set()
  for (const [method, p] of requested) {
    const op = live.find((o) => o.method === method && o.re.test(p))
    if (op) hit.add(op.key)
    else if (!OUTSIDE.has(`${method} ${p}`)) stray.add(`${method} ${p}`)
  }
  checks++
  if (stray.size)
    fail(
      `주소 대조(실행): 계약에 없는 요청 — ${[...stray].slice(0, 8).join(" · ")}`
    )
  const missed = live.filter((o) => !hit.has(o.key)).map((o) => o.key)
  if (DIRECT && missed.length)
    notes.push(
      `백엔드 직접 — 화면 절 건너뜀 · 표가 부르지 않은 연산 ${missed.length}(${missed.join(" · ")} — Next 경유에서 덮는다)`
    )
  else if (missed.length)
    fail(
      `주소 대조(실행): 게이트가 한 번도 부르지 않은 연산 — ${missed.join(" · ")}`
    )
  routeNote = `응답 ↔ 계약 대조 ${contractChecked}건 · 주소 대조(실행) 요청 ${requested.length}건 · 연산 ${hit.size}/${live.length}`
} catch (e) {
  fail(`실행 오류: ${e.message.split("\n")[0]}`)
} finally {
  server.stop()
}

if (failures.length) {
  console.error(
    `기능 게이트 실패 ${failures.length}건 (검토 빌드 pnpm build:review 뒤에 돈다)\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `기능 게이트 통과 — API 판정 ${TABLE.length}줄 · 같은 키 다시 보내기 ${sentCount}건(거절 코드 ${COVER.length}묶음 모두 덮음) · ${routeNote} · scripts/flow ${DIRECT ? "건너뜀(백엔드 직접)" : TABLE_ONLY ? "건너뜀(FLOW_PART=table — 모듈은 check:flow-chromium-1 · -2)" : `${modules.length}개`}${notes.length ? `(${notes.join(" · ")})` : ""} · 확인 ${checks}`
)
