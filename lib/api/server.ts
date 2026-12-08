// 서버 화면이 부르는 조회 — 계약(contract/openapi.yaml)의 연산 이름 · 응답 모양 그대로(타입은 schema.d.ts에서)
// 목 모드는 같은 프로세스의 목(lib/mock/service.ts)을 바로 부른다 — 서버 컴포넌트는 자기 Route Handler를
// HTTP로 거치지 않고 원천에서 가져온다(Next 문서 guides/backend-for-frontend 「Server Components」).
// 백엔드 모드(W4b — lib/api/backend.ts의 API_BACKEND_URL)는 call이 fetch(백엔드 주소 + /api + 계약 경로, 쿠키 session + 공유 비밀 머리글 x-internal-secret)로 간다 — 부르는 쪽 화면은 그대로다.
// 그때 응답은 브라우저 명령과 같은 규칙으로 읽는다: lib/api/client.ts의 interpret(2xx는 JSON만 성공 · problem은 Content-Type까지 · backlog 39)
// Next 데이터 캐시(fetch 캐시 옵션 · unstable_cache · "use cache")는 쓰지 않는다(App Router 보수적 규칙)
import "server-only"

import { cookies } from "next/headers"

import fixture from "@/lib/mock/fixtures/data.json"
import { BACKEND_URL, withSecret } from "@/lib/api/backend"
import { NETWORK_PROBLEM, interpret } from "@/lib/api/client"
import { SESSION_COOKIE } from "@/lib/api/session"
import { sessionCookie } from "@/lib/mock/http"
import type { MockResponse } from "@/lib/mock/http"
import {
  getCart as mockCart,
  getMySummary as mockMySummary,
  getOrder as mockOrder,
  listOrders as mockOrders,
  listPayments as mockPayments,
} from "@/lib/mock/commerce"
import {
  getQuote as mockQuote,
  getQuoteBasket as mockQuoteBasket,
  listQuotes as mockQuotes,
} from "@/lib/mock/quotes"
import {
  getReauth as mockReauth,
  getTaxInfo as mockTaxInfo,
} from "@/lib/mock/account"
import * as mock from "@/lib/mock/service"
import * as support from "@/lib/mock/support"
import { clockNow } from "@/lib/mock/staff"

import type {
  AccountStatus,
  ApiResult,
  OkBody,
  Problem,
  ProductQuery,
  ProductRejected,
  QueryOf,
} from "./types"

/** 계약 경로(쿼리 포함 — /api 앞 없이) — 값이 없는 칸은 뺀다 */
function pathOf(path: string, query?: Record<string, unknown>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {}))
    if (v !== undefined && v !== null) q.set(k, String(v))
  const s = q.toString()
  return s ? `${path}?${s}` : path
}

/** 백엔드 모드 — 백엔드 GET(쿠키 session만 전달 · 공유 비밀). 캐시 없음(App Router 보수적 규칙) */
async function backend<T, P extends Problem>(
  path: string
): Promise<ApiResult<T, P>> {
  const session = (await cookies()).get(SESSION_COOKIE)?.value
  const headers = withSecret(new Headers({ accept: "application/json" }))
  if (session)
    headers.set("cookie", `${SESSION_COOKIE}=${encodeURIComponent(session)}`)
  try {
    const res = await fetch(`${BACKEND_URL}/api${path}`, {
      headers,
      cache: "no-store",
    })
    return interpret<T, P>(
      res.status,
      res.headers.get("content-type"),
      await res.text()
    ) as ApiResult<T, P>
  } catch {
    // 백엔드에 닿지 못함 · 응답 읽기 끊김 — 브라우저 명령과 같은 연결 끊김(status 0 · 다시 시도할 수 있다)
    return { ok: false, status: 0, problem: NETWORK_PROBLEM } as ApiResult<T, P>
  }
}

async function call<T, P extends Problem>(
  run: (session: string | undefined) => MockResponse<T, P>,
  path: string
): Promise<ApiResult<T, P>> {
  if (BACKEND_URL) return backend<T, P>(path)
  const r = run(await sessionCookie())
  // 목의 응답은 상태(주문 이력 · 계정의 회사 정보 등)를 가리킬 수 있다 — 복사해 넘겨 화면이 상태를 건드리지 못하게.
  // 백엔드(fetch)로 바뀌면 JSON을 새로 읽으니 저절로 복사다(브라우저 명령 · Route Handler는 이미 JSON으로 나간다)
  return r.ok
    ? { ok: true, status: r.status, data: structuredClone(r.body) }
    : { ok: false, status: r.status, problem: structuredClone(r.body) }
}

/** GET /me — 로그인하지 않았으면 401 */
export function getMe(): Promise<ApiResult<OkBody<"getMe">>> {
  return call((s) => mock.getMe(s), "/me")
}

/** GET /me/summary — 홈 「내 거래」 수. 손님 401 · 승인 전 403 */
export function getMySummary(): Promise<ApiResult<OkBody<"getMySummary">>> {
  return call((s) => mockMySummary(s), "/me/summary")
}

/** GET /cart — 장바구니(줄 알림 넷 · 합계 · 주문 가능). 손님 401 · 승인 전 403 */
export function getCart(): Promise<ApiResult<OkBody<"getCart">>> {
  return call((s) => mockCart(s), "/cart")
}

/** GET /orders — 내 주문(최근 순 · 쪽). 손님 401 · 승인 전 403 */
export function listOrders(
  query: QueryOf<"listOrders">
): Promise<ApiResult<OkBody<"listOrders">>> {
  return call((s) => mockOrders(s, query), pathOf("/orders", query))
}

/** GET /payments — 결제 내역(최근 순 · 쪽 — R30). 손님 401 · 승인 전 403 */
export function listPayments(
  query: QueryOf<"listPayments">
): Promise<ApiResult<OkBody<"listPayments">>> {
  return call((s) => mockPayments(s, query), pathOf("/payments", query))
}

/** GET /orders/{id} — 내 주문이 아니거나 없으면 404 */
export function getOrder(id: string): Promise<ApiResult<OkBody<"getOrder">>> {
  return call((s) => mockOrder(s, id), `/orders/${encodeURIComponent(id)}`)
}

/** GET /quote-basket — 견적함(머리글 견적함 수 · U08). 손님 401 · 승인 전 403 */
export function getQuoteBasket(): Promise<ApiResult<OkBody<"getQuoteBasket">>> {
  return call((s) => mockQuoteBasket(s), "/quote-basket")
}

/** GET /quotes — 내 견적(최근 순 · 상태 거르기 · 쪽). 상태 값이 틀리면 400 · 손님 401 · 승인 전 403 */
export function listQuotes(
  query: QueryOf<"listQuotes">
): Promise<ApiResult<OkBody<"listQuotes">>> {
  return call((s) => mockQuotes(s, query), pathOf("/quotes", query))
}

/** GET /quotes/{id} — 견적 상세(견적서 · 지금 공급가 비교 · 전환 가능). 내 견적이 아니거나 없으면 404 */
export function getQuote(id: string): Promise<ApiResult<OkBody<"getQuote">>> {
  return call((s) => mockQuote(s, id), `/quotes/${encodeURIComponent(id)}`)
}

/** GET /me/tax-info — 세금계산서 정보(아직 없으면 null). 손님 401 · 승인 전 403 */
/** GET /me/reauth — 이 세션의 비밀번호 다시 확인 상태(계약 1.9.0 · until 또는 null). 손님 401 */
export function getReauth(): Promise<ApiResult<OkBody<"getReauth">>> {
  return call((s) => mockReauth(s), "/me/reauth")
}

export function getTaxInfo(): Promise<ApiResult<OkBody<"getTaxInfo">>> {
  return call((s) => mockTaxInfo(s), "/me/tax-info")
}

/** GET /notices — 공지(고정 먼저 · 최근 순 · 쪽). 누구나 */
export function listNotices(
  query: QueryOf<"listNotices">
): Promise<ApiResult<OkBody<"listNotices">>> {
  return call(() => support.listNotices(query), pathOf("/notices", query))
}

/** GET /notices/{id} — 없으면 404 */
export function getNotice(id: string): Promise<ApiResult<OkBody<"getNotice">>> {
  return call(() => support.getNotice(id), `/notices/${encodeURIComponent(id)}`)
}

/** GET /faqs — 분류마다. 누구나 */
export function listFaqs(): Promise<ApiResult<OkBody<"listFaqs">>> {
  return call(() => support.listFaqs(), "/faqs")
}

/** GET /inquiries — 내 문의(최근 순 · 쪽). 손님 401(승인 대기도 쓴다 — A23) */
export function listInquiries(
  query: QueryOf<"listInquiries">
): Promise<ApiResult<OkBody<"listInquiries">>> {
  return call(
    (s) => support.listInquiries(s, query),
    pathOf("/inquiries", query)
  )
}

/** GET /inquiries/{id} — 내 문의가 아니거나 없으면 404 */
export function getInquiry(
  id: string
): Promise<ApiResult<OkBody<"getInquiry">>> {
  return call(
    (s) => support.getInquiry(s, id),
    `/inquiries/${encodeURIComponent(id)}`
  )
}

/** GET /categories — 개수는 부르는 사람에게 보이는 상품 수 */
export function listCategories(): Promise<ApiResult<OkBody<"listCategories">>> {
  return call((s) => mock.listCategories(s), "/categories")
}

/** GET /products — 조건이 틀리면 400. 손님 · 승인 전은 price null */
export function listProducts(
  query: ProductQuery
): Promise<ApiResult<OkBody<"listProducts">>> {
  return call((s) => mock.listProducts(s, query), pathOf("/products", query))
}

/** GET /products/{id} — 없으면 404 PRODUCT_NOT_FOUND · 거래처에 열리지 않았으면 404 PRODUCT_NOT_OFFERED */
export function getProduct(
  id: string
): Promise<ApiResult<OkBody<"getProduct">, ProductRejected>> {
  return call(
    (s) => mock.getProduct(s, id),
    `/products/${encodeURIComponent(id)}`
  )
}

/** GET /banners */
export function listBanners(): Promise<ApiResult<OkBody<"listBanners">>> {
  return call(() => mock.listBanners(), "/banners")
}

/** GET /settings */
export function getSettings(): Promise<ApiResult<OkBody<"getSettings">>> {
  return call(() => mock.getSettings(), "/settings")
}

/** 검토 막대용 계정 목록(계약 밖 — 목에만 있다). 백엔드 모드는 목 데이터 파일(= 백엔드 시드)의 계정 — 상태는 시드 때 값(가입 승인 뒤 바뀐 상태는 안 보인다 · W5) */
export async function reviewAccounts() {
  if (BACKEND_URL)
    return fixture.accounts.map(({ id, company, status, short, story }) => ({
      id,
      name: company.name,
      status: status as AccountStatus,
      short,
      story,
    }))
  return mock.reviewAccounts()
}

/** 검토 막대용 시계 — 지금 시각 · 실제 시각에서 옮긴 날수. 목은 같은 프로세스의 목 시계, 백엔드 모드는 시험 약속 testGetClock(UW-14).
 *  백엔드가 아직 그 연산이 없으면(404 · 계약 초안을 원본이 받기 전) 실제 시각 · 0일로 그린다 — 막대가 깨지지 않게 */
export async function reviewClock(): Promise<{
  now: string
  shiftDays: number
}> {
  if (!BACKEND_URL) return clockNow()
  const r = await backend<OkBody<"testGetClock">, Problem>("/review/clock")
  return r.ok ? r.data : { now: new Date().toISOString(), shiftDays: 0 }
}

/** 검토 막대용 — 지금 쿠키가 가리키는 계정 id(로그인하지 않았으면 null) */
export async function currentAccountId(): Promise<string | null> {
  if (BACKEND_URL) {
    const me = await getMe()
    return me.ok ? me.data.id : null
  }
  return mock.resolveAccount(await sessionCookie())?.id ?? null
}
