// 목 API — contract/openapi.yaml의 동작을 목 데이터로 흉내 낸다. 라우트 핸들러(app/api)와 서버 조회(lib/api/server.ts)가 함께 쓴다
// 보는 사람 셋: 손님 · 승인 전(대기 · 반려) — 상품은 보되 가격 null(A1 · A2) / 거래처(승인) — 판매 가능 상품만(A4) · 거래처 가격(A5)
// 가격 순서(A5): 거래처 상품별 공급가 → 기본가 × (1 − 거래처 할인율, 원 미만 버림 — A38) → 기본가
// 점검 스크립트(scripts/check-fixtures.mjs)가 같은 규칙을 따로 계산해 목 데이터가 계약의 값을 모두 내는지 센다
// 이 파일: 공용 도우미(거절 · 로그인 · 승인 · 멱등 키) · 계정 · 상품 · 배너 · 설정. 장바구니 · 주문 · 결제는 commerce.ts · 견적은 quotes.ts ·
// 고객 지원은 support.ts · 시험 약속(담당자 동작 · 시계 · 작업 · 메일)은 staff.ts
import "server-only"

import { randomUUID } from "node:crypto"

import {
  type CodeOf,
  type CommonCode,
  type RejectionGroup,
  rejection,
} from "@/lib/api/messages"
import type {
  Banner,
  Category,
  Me,
  Permissions,
  Price,
  Problem,
  ProductDetail,
  ProductImage,
  ProductPage,
  ProductQuery,
  ProductRejected,
  ProductSort,
  ProductSummary,
  Settings,
  StockLevel,
} from "@/lib/api/types"

import { type MockResponse, ok, problem } from "./http"
import { PRODUCT_SEARCH_FIELDS, productMatches } from "@/lib/search"
import {
  type StoredAccount,
  type StoredProduct,
  categories,
  grades,
  reauths,
  sessions,
  settings,
  state,
} from "./store"

export const rules = () => settings

/** 공용 거절 — 문구는 lib/api/messages.ts */
export function common(
  status: number,
  code: CommonCode,
  slug: string,
  detail?: string
) {
  const r = rejection("common", code, rules())
  return problem(status, code, slug, r.title, detail ?? r.detail)
}

/** 계약 거절(409 등) — 묶음 · 코드의 문구를 담고, extra(걸린 품목 등)를 더한다 */
export function reject<G extends RejectionGroup, C extends CodeOf<G>>(
  group: G,
  status: number,
  code: C,
  slug: string,
  extra?: object
) {
  const r = rejection(group, code, rules())
  return problem(status, code, slug, r.title, r.detail, extra)
}

/** 멱등 키(Idempotency-Key) — 같은 범위 · 같은 키면 처음 결과 그대로, 같은 키를 다른 본문에 쓰면 422(계약 IdempotencyKeyReused).
 *  응답은 **복사해 저장하고 복사해 돌려준다** — 응답 객체가 상태(주문 이력 · 줄 등)를 가리키면, 그 뒤 상태가 바뀔 때 저장한 「처음 결과」도 따라 바뀐다.
 *  기능 게이트의 「같은 키 다시 보내기」가 이것을 잰다(scripts/check-flow.mjs) */
export function remember<T>(
  scope: string,
  key: string | null,
  payload: unknown,
  run: () => MockResponse<T, Problem>
): MockResponse<T, Problem> {
  if (!key) return run()
  const s = state()
  const id = `${scope}:${key}`
  const fingerprint = JSON.stringify(payload ?? null)
  const hit = s.idempotency.get(id)
  if (hit) {
    if (hit.fingerprint !== fingerprint)
      return common(422, "IDEMPOTENCY_KEY_REUSED", "idempotency-key-reused")
    return {
      status: hit.status,
      ok: hit.status < 400,
      body: structuredClone(hit.body),
    } as MockResponse<T, Problem>
  }
  const r = run()
  s.idempotency.set(id, {
    fingerprint,
    status: r.status,
    body: structuredClone(r.body),
  })
  return r
}

type Guard =
  | { acc: StoredAccount; fail: null }
  | { acc: null; fail: MockResponse<never, Problem> }

/** 로그인한 계정(승인 전도) — 아니면 401. 정지된 거래처면 403 ACCOUNT_SUSPENDED(계약 1.10.0 머리 설명 · components/responses/Suspended —
 *  거래처 세션이 필요한 모든 연산의 공용 앞문. getMe · logout은 이 문을 지나지 않는다 — getMe는 status suspended를 그대로 준다) */
export function requireAccount(cookie: string | undefined): Guard {
  const acc = resolveAccount(cookie)
  if (!acc)
    return { acc: null, fail: common(401, "UNAUTHORIZED", "unauthorized") }
  if (acc.status === "suspended")
    return {
      acc: null,
      fail: common(403, "ACCOUNT_SUSPENDED", "account-suspended"),
    }
  return { acc, fail: null }
}

/** 거래처(승인) — 로그인하지 않았으면 401, 정지면 403 ACCOUNT_SUSPENDED(1.10.0), 승인 전 · 반려면 403 ACCOUNT_NOT_APPROVED(A2) */
export function requireDealer(cookie: string | undefined): Guard {
  const g = requireAccount(cookie)
  if (g.fail || g.acc.status === "approved") return g
  return {
    acc: null,
    fail: common(403, "ACCOUNT_NOT_APPROVED", "account-not-approved"),
  }
}

// ── 계정 ───────────────────────────────────────────────────

/** 쿠키 값(세션 토큰) → 계정. 쿠키가 없거나 모르는 토큰 · 탈퇴 계정이면 손님(null).
 *  토큰은 로그인(시험 로그인 포함)만 만든다 — 계정 id를 손으로 넣은 쿠키는 손님이다(backlog 55 · check:review-off) */
export function resolveAccount(
  cookie: string | undefined
): StoredAccount | null {
  if (!cookie) return null
  const id = sessions().get(cookie)
  const acc = id ? state().accounts.find((a) => a.id === id) : undefined
  return acc && acc.status !== "withdrawn" ? acc : null
}

/** 거래처(승인)면 그 계정, 아니면 null — 가격 · 판매 가능 상품은 거래처에게만 */
export const dealerOf = (cookie: string | undefined) => {
  const acc = resolveAccount(cookie)
  return acc?.status === "approved" ? acc : null
}

/** 로그인 — 새 세션 토큰(쿠키 값)을 만든다 */
export function openSession(accountId: string): string {
  const token = randomUUID()
  sessions().set(token, accountId)
  return token
}

export function closeSession(cookie: string | undefined) {
  if (!cookie) return
  sessions().delete(cookie)
  reauths().delete(cookie) // 비밀번호 다시 확인도 세션과 함께 사라진다(계약 1.9.0)
}

const NO_PERMISSIONS = { quote: false, card: false, transfer: false }

/** 등급 권한(A18) — 승인 전이면 모두 false */
export function permissionsOf(a: StoredAccount): Permissions {
  const grade = grades.find((g) => g.id === a.grade)
  return a.status === "approved" && grade ? grade.permissions : NO_PERMISSIONS
}

export const toMe = (a: StoredAccount): Me => {
  const grade = grades.find((g) => g.id === a.grade)
  return {
    id: a.id,
    email: a.email,
    status: a.status,
    // 처음 가입 신청한 때(계약 1.10.0 F가-21) — 다시 신청해도 그대로 · 모르면 null
    appliedAt: state().extras.get(a.id)?.firstAppliedAt ?? null,
    rejectReason: a.rejectReason,
    company: a.company,
    manager: a.manager,
    grade: a.status === "approved" ? (grade?.name ?? null) : null,
    permissions: permissionsOf(a),
  }
}

export function getMe(cookie: string | undefined): MockResponse<Me> {
  const acc = resolveAccount(cookie)
  return acc ? ok(toMe(acc)) : common(401, "UNAUTHORIZED", "unauthorized")
}

/** 시험 로그인(검토 모드 전용 · 계약 testLogin) — 그 계정이 있으면 새 세션 토큰, 없으면 null */
export function reviewLogin(accountId: string): string | null {
  return state().accounts.some((a) => a.id === accountId)
    ? openSession(accountId)
    : null
}

/** 검토 막대용 — 계정마다 보이는 상태 설명(계약 밖) */
export function reviewAccounts() {
  return state().accounts.map(({ id, company, status, short, story }) => ({
    id,
    name: company.name,
    status,
    short,
    story,
  }))
}

// ── 상품 ───────────────────────────────────────────────────

/** 거래처에 열린 상품인가(A4) — 판매 상품 방식 · 판매 제한 **그리고** 공개 대상(계약 1.10.0 — 「고른 거래처만」이면 그 목록에 있어야 ·
 *  백엔드 구현 판단 ② 「판매 가능 판정 offered가 공개 대상까지 봄」 — 장바구니 · 견적함 · 주문도 이것을 본다) */
export function offered(acc: StoredAccount, p: StoredProduct): boolean {
  if (p.audience === "selected" && !p.audienceAccountIds.includes(acc.id))
    return false
  return "all" in acc.offer
    ? !acc.offer.except.includes(p.id)
    : acc.offer.categories.includes(p.categoryId)
}

/** 보는 사람에게 보이는 상품인가 — 손님 · 승인 전이면 공개 대상 「전체」인 상품 모두(「고른 거래처만」은 숨김 — 결정 ④), 거래처면 열린 상품만(A4).
 *  판매 중지는 여기서 거르지 않는다 — 목록 · 분류 수는 부르는 쪽이 따로 빼고, 상세는 판매 중지도 연다 */
function visible(dealer: StoredAccount | null, p: StoredProduct): boolean {
  return dealer ? offered(dealer, p) : p.audience !== "selected"
}

/** 거래처 가격(A5) — 묶음 하나 · 부가세 별도. 할인가 끝수는 원 미만 버림(A38) — 정수 곱셈으로 떠돌이 소수 오차 없이.
 *  순서는 상품별 공급가 → 기본가 × (1 − 할인율) → 기본가. 어느 근거로 정했는지 · 기본가 · 할인율은 응답에 싣지 않는다(계약 Price — 사용자 결정 2026-10-23) */
export function priceFor(acc: StoredAccount, p: StoredProduct): Price {
  const contract = acc.contractPrices[p.id]
  const rate = acc.discountRate
  const packPrice =
    contract != null
      ? contract
      : rate > 0
        ? Math.floor(
            (p.listPrice * (10_000 - Math.round(rate * 10_000))) / 10_000
          )
        : p.listPrice
  return { packPrice, unitPrice: Math.floor(packPrice / p.pack.per) }
}

/** 재고 표시 — MOQ보다 적으면 한 번도 주문할 수 없으니 「없음」(계약 1.7.0 StockLevel · B01 — 백엔드 src/shop/rules.ts와 같게). 재고 있음 필터도 이것을 본다 */
export function stockLevel(p: StoredProduct): StockLevel {
  if (p.stockQty <= 0 || p.stockQty < p.moq) return "out"
  return p.stockQty <= p.lowStock ? "low" : "in"
}

/** 견본 사진 주소의 출발점 — 계약은 서버가 만든 절대 주소(화면은 키로 주소를 조립하지 않는다). 목은 같은 서버의 정적 파일(public/mock-images)을 가리킨다:
 *  공유 주소(NEXT_PUBLIC_SITE_URL — 외부에 올린 검토 빌드) → 없으면 이 서버의 포트(next start · dev가 PORT를 채운다)의 localhost.
 *  다른 기기(휴대폰 등)에서 localhost로 열면 사진을 못 받아 자리표시가 보인다 — 깨진 그림은 나오지 않는다(화면의 onError) */
function mediaOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ??
    `http://localhost:${process.env.PORT ?? 3000}`
  ).replace(/\/+$/, "")
}

export function toImage(key: string): ProductImage {
  const base = `${mediaOrigin()}/mock-images/p/${key}`
  return { key, small: `${base}/small.jpg`, large: `${base}/large.jpg` }
}

export function toSummary(
  dealer: StoredAccount | null,
  p: StoredProduct
): ProductSummary {
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    categoryId: p.categoryId,
    spec: p.spec,
    pack: p.pack,
    moq: p.moq,
    step: p.step,
    stock: stockLevel(p),
    isNew: p.isNew,
    isPick: p.isPick,
    returnable: p.returnable,
    price: dealer ? priceFor(dealer, p) : null,
    image: p.cover ? toImage(p.cover) : null,
  }
}

/** 분류마다 보이는 상품 수 — 분류는 고정 목록(store의 categories · 바뀌지 않음), 상품은 바뀌는 상태(state().products).
 *  분류 목록을 그대로 돌며(1:1 — 상품이 0인 분류도 나간다) 그 분류의 보이는 · 판매 중 상품을 센다 */
export function listCategories(
  cookie: string | undefined
): MockResponse<Category[]> {
  const dealer = dealerOf(cookie)
  const shown = state().products.filter(
    (p) => !p.discontinued && visible(dealer, p)
  )
  return ok(
    categories.map((c) => ({
      ...c,
      count: shown.filter((p) => p.categoryId === c.id).length,
    }))
  )
}

const SORTS: readonly ProductSort[] = [
  "recommended",
  "new",
  "price_asc",
  "price_desc",
  "sku",
]
const TABS = ["new", "pick"] as const
const FIELDS = PRODUCT_SEARCH_FIELDS
const MAX_SIZE = 48
const DEFAULT_SIZE = 12

const isInt = (v: unknown, min: number, max = Infinity) =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max

export function listProducts(
  cookie: string | undefined,
  query: ProductQuery
): MockResponse<ProductPage> {
  const { category, tab, q, inStock, sort = "recommended" } = query
  const field = query.field ?? "all"
  const page = query.page ?? 1
  const size = query.size ?? DEFAULT_SIZE
  const bad = [
    !SORTS.includes(sort) && "정렬(sort)",
    tab !== undefined && !TABS.includes(tab) && "탭(tab)",
    !isInt(page, 1) && "페이지(page)",
    !isInt(size, 1, MAX_SIZE) && `페이지 크기(size — 1~${MAX_SIZE})`,
    q !== undefined && q.length > 50 && "검색어(q — 50자까지)",
    !FIELDS.includes(field) && "검색 칸(field)",
    category !== undefined &&
      !categories.some((c) => c.id === category) &&
      "카테고리(category)",
  ].filter(Boolean)
  if (bad.length)
    return common(
      400,
      "BAD_REQUEST",
      "bad-query",
      `${bad.join(" · ")} 값을 확인해 주십시오.`
    )

  const dealer = dealerOf(cookie)
  // 손님 · 승인 전의 가격순은 추천순으로 대신한다 — 순서로 기본가의 상대 크기가 드러나지 않게(사용자 결정 2026-10-24)
  const order =
    !dealer && (sort === "price_asc" || sort === "price_desc")
      ? "recommended"
      : sort
  const priceOf = (p: StoredProduct) => priceFor(dealer!, p).packPrice
  const rows = state()
    .products.filter((p) => !p.discontinued && visible(dealer, p))
    .filter((p) => !category || p.categoryId === category)
    .filter((p) => tab !== "new" || p.isNew)
    .filter((p) => tab !== "pick" || p.isPick)
    .filter((p) => !inStock || stockLevel(p) !== "out")
    // 검색 — 품명 · 품번 · 규격(A43). 그 글자가 든 것 + 빈칸 · 하이픈 · 가운뎃점 · 밑줄을 빼고 셋을 이은 글에 든 것(bx0101 → BX-0101) —
    //   백엔드 src/shop/products.ts(셋을 빈칸으로 이어 누른 글에 strpos)와 같은 비교
    //   검색 칸(field — 1.11.0)을 고르면 그 칸에만 같은 비교(q가 비면 보지 않는다 · 화면의 브라우저 거르기와 같은 함수 — lib/search.ts)
    .filter((p) => productMatches(q ?? "", field, p))
    .sort((a, b) => {
      const bySku = a.sku.localeCompare(b.sku)
      switch (order) {
        case "new":
          return Number(b.isNew) - Number(a.isNew) || bySku
        case "price_asc":
          return priceOf(a) - priceOf(b) || bySku
        case "price_desc":
          return priceOf(b) - priceOf(a) || bySku
        case "sku":
          return bySku
        default:
          return (
            Number(b.isPick) - Number(a.isPick) ||
            Number(b.isNew) - Number(a.isNew) ||
            bySku
          )
      }
    })
  return paginate(
    rows.map((p) => toSummary(dealer, p)),
    { page, size }
  )
}

export function getProduct(
  cookie: string | undefined,
  id: string
): MockResponse<ProductDetail, ProductRejected> {
  const p = state().products.find((x) => x.id === id)
  const dealer = dealerOf(cookie)
  if (!p || !visible(dealer, p)) {
    const code = p ? "PRODUCT_NOT_OFFERED" : "PRODUCT_NOT_FOUND"
    const r = rejection("product", code, rules())
    return problem(404, code, "product-not-found", r.title, r.detail)
  }
  return ok({
    ...toSummary(dealer, p),
    material: p.material,
    description: p.description,
    discontinued: p.discontinued,
    images: p.images.map(toImage),
  })
}

/** 노출한 배너만 · 정한 순서(CC-31) — 응답에 visible 칸은 싣지 않는다 */
export function listBanners(): MockResponse<Banner[]> {
  return ok(
    state()
      .banners.filter((b) => b.visible)
      .map(({ id, title, sub, href }) => ({ id, title, sub, href }))
  )
}

// ── 기준값 ─────────────────────────────────────────────────

export function getSettings(): MockResponse<Settings> {
  return ok(structuredClone(settings))
}

// ── 쪽 ─────────────────────────────────────────────────────

/** 목록 쪽(계약 *Page — items · total · page · size). 쪽 · 쪽 크기가 틀리면 400. 검토 도구의 쪽 크기 상한을 따른다 */
export function paginate<T>(
  rows: T[],
  query: { page?: number; size?: number }
): MockResponse<{ items: T[]; total: number; page: number; size: number }> {
  const page = query.page ?? 1
  const size = query.size ?? DEFAULT_SIZE
  if (!isInt(page, 1) || !isInt(size, 1, MAX_SIZE))
    return common(
      400,
      "BAD_REQUEST",
      "bad-query",
      `페이지(page — 1 이상) · 페이지 크기(size — 1~${MAX_SIZE}) 값을 확인해 주십시오.`
    )
  const cap = state().pageSizeCap
  const real = cap ? Math.min(size, cap) : size
  return ok({
    items: rows.slice((page - 1) * real, page * real),
    total: rows.length,
    page,
    size: real,
  })
}
