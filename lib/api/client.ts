// 브라우저에서 부르는 명령 — 계약(contract/openapi.yaml)의 POST 연산 그대로(타입은 schema.d.ts에서)
// 같은 시도는 같은 Idempotency-Key로 보낸다 — 두 번 눌러도, 연결이 끊겨 다시 보내도 서버에서는 한 번이다
// 결과 모양은 서버 조회(lib/api/server.ts)와 같다: 성공 { ok, status, data } · 실패 { ok: false, status, problem }
// 응답은 interpret 한 곳에서 나눈다 — 계약 problem · 연결 끊김(status 0 — 다시 시도) · 서버 오류(problem이 아닌 5xx — 다시 시도 · D13) · 예상 밖 응답(problem이 아닌 4xx · JSON이 아닌 2xx — 다시 시도 없음)
import { rejection } from "./messages"
import type {
  ApiResult,
  AuthRejected,
  BankAccount,
  CartRejected,
  ClaimRequest,
  CompanyContactPatch,
  InquiryRequest,
  LineInput,
  Manager,
  OkBody,
  OrderActionRejected,
  OrderRejected,
  PaymentConfirm,
  PlaceOrderRequest,
  Problem,
  QuoteRejected,
  ResubmitRequest,
  SignupRejected,
  SignupRequest,
  TaxInfo,
  UploadedFile,
  WithdrawRejected,
} from "./types"

/** 연결이 끊겼을 때(요청 · 응답 읽기 실패 — status 0) — 다시 시도할 수 있다. problem+json이 아닌 5xx는 SERVER_PROBLEM(D13) */
export const NETWORK_PROBLEM: Problem = {
  type: "about:blank",
  title: "연결이 끊겼습니다",
  status: 0,
  code: "NETWORK",
  detail: "연결이 잠시 끊겼습니다. 잠시 뒤 다시 시도해 주십시오.",
}

/**
 * problem+json이 아닌 5xx(앞단 프록시 · 플랫폼의 502 · 503 HTML 등 — 계약 밖) — 서버에는 닿았으니 「끊김」이 아니다(W7 D13).
 * 글은 계약 1.7.0 ServerError(code INTERNAL)와 같은 글을 문구 원본에서 불러 쓴다(숫자 없는 글이라 운영 설정값이 필요 없다) · 다시 시도할 수 있다
 */
export const SERVER_PROBLEM: Problem = {
  type: "about:blank",
  ...rejection("common", "INTERNAL", {
    transferDeadlineDays: 0,
    returnPeriodDays: 0,
  }),
  status: 500,
  code: "SERVER_ERROR",
}

/**
 * 예상 밖 응답 — problem+json이 아닌 4xx(앞단 프록시 · 플랫폼이 막은 HTML 403 · 413 · 429 등) · JSON이 아닌 2xx.
 * 연결이 끊긴 것이 아니고 같은 요청을 곧바로 다시 보내도 같을 수 있어 다시 시도하지 않는다(isRetryable false · backlog 39)
 */
export const UNEXPECTED_PROBLEM: Problem = {
  type: "about:blank",
  title: "요청을 처리하지 못했습니다",
  status: 400,
  code: "UNEXPECTED_RESPONSE",
  detail:
    "화면을 새로고침한 후 다시 시도해 주십시오. 계속 안 되면 고객센터에 알려 주십시오.",
}

/** problem+json이 아닌 실패 응답 — 5xx는 다시 시도할 수 있는 서버 오류로(D13 — 끊김과 따로), 4xx는 예상 밖 응답으로 */
export const notProblem = (status: number): Problem =>
  status >= 500
    ? { ...SERVER_PROBLEM, status }
    : { ...UNEXPECTED_PROBLEM, status }

/** 다시 시도해도 되는 실패인가 — 연결 끊김 · 서버 오류(5xx) */
export const isRetryable = (r: { ok: boolean; status: number }) =>
  !r.ok && (r.status === 0 || r.status >= 500)

/**
 * 받은 응답 하나를 결과로 — 응답 해석은 이 함수 한 곳(브라우저 명령 · 서버 조회가 fetch로 바뀌면 그쪽도 이것을 쓴다 · backlog 39)
 *   - 2xx: 본문이 없으면(204) data null, JSON이면 그 값. JSON이 아니면(앞단이 돌려준 HTML 200 등) 서버에서 처리됐는지 모르므로
 *     성공으로 보지 않고 예상 밖 응답(다시 시도 없음)
 *   - 실패: Content-Type이 application/problem+json이고 code가 문자열이면 계약 problem 그대로, 그 밖(HTML · code 칸이 있는 다른 JSON)은 notProblem
 * 응답 읽기가 끊기면 부르는 쪽의 catch가 연결 끊김(status 0)으로 받는다
 */
export function interpret<T, P extends Problem = Problem>(
  status: number,
  contentType: string | null,
  text: string
): ApiResult<T, P | Problem> {
  const media = (contentType ?? "").split(";")[0].trim().toLowerCase()
  let json: unknown = undefined
  try {
    json = text ? JSON.parse(text) : undefined
  } catch {
    json = undefined // JSON이 아닌 본문
  }
  if (status >= 200 && status < 300) {
    if (!text) return { ok: true, status, data: null as T }
    if (json !== undefined && /^application\/([\w.+-]+\+)?json$/.test(media))
      return { ok: true, status, data: json as T }
    return { ok: false, status, problem: { ...UNEXPECTED_PROBLEM, status } }
  }
  if (
    media === "application/problem+json" &&
    json !== null &&
    typeof json === "object" &&
    typeof (json as { code?: unknown }).code === "string"
  )
    return { ok: false, status, problem: json as P }
  return { ok: false, status, problem: notProblem(status) }
}

function post<T, P extends Problem>(
  path: string,
  key: string,
  body?: unknown
): Promise<ApiResult<T, P | Problem>> {
  return send<T, P>("POST", path, key, body)
}

/** 명령 하나 — POST · PATCH(계약 1.10.0 updateCompany 등) 모두 같은 키 · 같은 해석 */
async function send<T, P extends Problem>(
  method: "POST" | "PATCH",
  path: string,
  key: string,
  body?: unknown
): Promise<ApiResult<T, P | Problem>> {
  try {
    const res = await fetch(`/api${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "Idempotency-Key": key,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    // 본문 읽기가 끊기면 catch — 연결 끊김
    const text = await res.text()
    return interpret<T, P>(res.status, res.headers.get("content-type"), text)
  } catch {
    return { ok: false, status: 0, problem: NETWORK_PROBLEM }
  }
}

// 명령은 화면 단위마다 더한다(장바구니 담기 · 주문서 제출 · 견적 요청 …) — 연산 이름 · 경로 · 거절 타입은 계약 그대로

/** POST /cart/lines — 여러 품목 한꺼번에 담기(A19). 일부만 거절이면 200(cart + rejected), 모두 거절이면 409 CartRejected(rejected 포함) */
export function addCartLines(lines: LineInput[], key: string) {
  return post<OkBody<"addCartLines">, CartRejected>("/cart/lines", key, {
    lines,
  })
}

/** POST /cart/lines/{productId}/quantity — 수량 바꾸기(MOQ · 단위 · 재고 — A6). 409면 CartRejected(이 줄의 사유) */
export function setCartQuantity(
  productId: string,
  quantity: number,
  key: string
) {
  return post<OkBody<"setCartQuantity">, CartRejected>(
    `/cart/lines/${encodeURIComponent(productId)}/quantity`,
    key,
    { quantity }
  )
}

/** POST /cart/lines/{productId}/remove — 줄 빼기(없는 줄이어도 200 · 지금 장바구니). 계약에 멱등 키가 없다 — 두 번 빼도 결과가 같다 */
export function removeCartLine(productId: string) {
  return post<OkBody<"removeCartLine">, Problem>(
    `/cart/lines/${encodeURIComponent(productId)}/remove`,
    newIdempotencyKey()
  )
}

/** POST /quote-basket/lines — 견적함에 담기(R24 — 재고가 없어도 담긴다 · Q8). 견적 권한 없음 · 수량 규칙이면 409 QuoteRejected */
export function addQuoteBasketLines(lines: LineInput[], key: string) {
  return post<OkBody<"addQuoteBasketLines">, QuoteRejected>(
    "/quote-basket/lines",
    key,
    { lines }
  )
}

/** POST /orders — 주문서 제출(R23 · R25). 단가는 이 순간 고정(A7). 409 OrderRejected — PRICE_CHANGED면 새 합계(totals) */
export function placeOrder(body: PlaceOrderRequest, key: string) {
  return post<OkBody<"placeOrder", 201>, OrderRejected>("/orders", key, body)
}

/** POST /orders/{id}/payments — 카드 결제 창 주소(W1은 목 결제 창). 결제 기한 안의 카드 결제 대기 주문만(409 PAYMENT_NOT_ALLOWED) */
export function startCardPayment(orderId: string, key: string) {
  return post<OkBody<"startCardPayment">, OrderRejected>(
    `/orders/${encodeURIComponent(orderId)}/payments`,
    key
  )
}

/** POST /orders/{id}/payments/confirm — 결제 창의 결과(성공 · 실패 · 취소 모두 200 — 결제 상태로 본다 · A39) */
export function confirmCardPayment(
  orderId: string,
  body: PaymentConfirm,
  key: string
) {
  return post<OkBody<"confirmCardPayment">, OrderRejected>(
    `/orders/${encodeURIComponent(orderId)}/payments/confirm`,
    key,
    body
  )
}

/** POST /quote-basket/lines/{productId}/quantity — 견적함 수량 바꾸기(v0.5 · MOQ · 단위만 — 재고는 보지 않는다). 409면 QuoteRejected */
export function setQuoteBasketQuantity(
  productId: string,
  quantity: number,
  key: string
) {
  return post<OkBody<"setQuoteBasketQuantity">, QuoteRejected>(
    `/quote-basket/lines/${encodeURIComponent(productId)}/quantity`,
    key,
    { quantity }
  )
}

/** POST /quote-basket/lines/{productId}/remove — 견적함 줄 빼기(계약에 멱등 키가 없다 — 두 번 빼도 결과가 같다) */
export function removeQuoteBasketLine(productId: string) {
  return post<OkBody<"removeQuoteBasketLine">, Problem>(
    `/quote-basket/lines/${encodeURIComponent(productId)}/remove`,
    newIdempotencyKey()
  )
}

/** POST /quotes — 견적 요청(견적함의 품목 · 수량 + 메모 — A8). 보내면 견적함이 빈다. 409 QuoteRejected */
export function requestQuote(memo: string | null, key: string) {
  return post<OkBody<"requestQuote", 201>, QuoteRejected>("/quotes", key, {
    memo,
  })
}

/** POST /quotes/{id}/withdraw — 견적 요청 거두기(계약 1.10.0 · 9-③ — 요청됨만). 409 QuoteRejected QUOTE_CLOSED(이미 처리된 견적) */
export function withdrawQuote(quoteId: string, key: string) {
  return post<OkBody<"withdrawQuote">, QuoteRejected>(
    `/quotes/${encodeURIComponent(quoteId)}/withdraw`,
    key
  )
}

/** POST /quotes/{id}/requote — 같은 품목으로 다시 요청(계약 1.11.0 · 6 가 — 거절 · 거둠 · 기한 지남 · 견적 하나에 한 번). 201 새 견적 · 409 QuoteRejected(NOT_REQUOTABLE · QUOTE_NOT_ALLOWED · LINE_UNAVAILABLE · QTY_RULE — 한 줄이라도 걸리면 통째로) */
export function requoteQuote(
  quoteId: string,
  memo: string | null,
  key: string
) {
  return post<OkBody<"requoteQuote", 201>, QuoteRejected>(
    `/quotes/${encodeURIComponent(quoteId)}/requote`,
    key,
    { memo }
  )
}

/** POST /orders/{id}/cancel — 바로 취소(입금 대기만 — A11 · 되돌릴 수 없다). 409 OrderActionRejected */
export function cancelOrder(orderId: string, key: string) {
  return post<OkBody<"cancelOrder">, OrderActionRejected>(
    `/orders/${encodeURIComponent(orderId)}/cancel`,
    key
  )
}

/** POST /orders/{id}/cancel-request — 취소 요청(결제 완료 · 출고 준비 — A11 · 무통장은 환불 계좌 — A12) */
export function requestCancel(
  orderId: string,
  body: ClaimRequest,
  key: string
) {
  return post<OkBody<"requestCancel">, OrderActionRejected>(
    `/orders/${encodeURIComponent(orderId)}/cancel-request`,
    key,
    body
  )
}

/** POST /orders/{id}/return-request — 반품 요청(출고 뒤 기한 안 · 반품 불가 품목 없음 — A32 · A42) */
export function requestReturn(
  orderId: string,
  body: ClaimRequest,
  key: string
) {
  return post<OkBody<"requestReturn">, OrderActionRejected>(
    `/orders/${encodeURIComponent(orderId)}/return-request`,
    key,
    body
  )
}

/** POST /orders/{id}/claim/withdraw — 취소 · 반품 요청 거두기(1.10.0 · 6-② — 담당자 처리 전만 · 이미 처리됐으면 409 CLAIM_CLOSED) */
export function withdrawClaim(orderId: string, key: string) {
  return post<OkBody<"withdrawClaim">, OrderActionRejected>(
    `/orders/${encodeURIComponent(orderId)}/claim/withdraw`,
    key
  )
}

/** PATCH /orders/{id}/refund-account — 환불 계좌 고치기(1.10.0 · R16 — 무통장 환불 대기만 · 비밀번호 다시 확인 뒤 10분 안 · 403 REAUTH_REQUIRED · 409 REFUND_ACCOUNT_LOCKED) */
export function updateRefundAccount(
  orderId: string,
  body: BankAccount,
  key: string
) {
  return send<
    OkBody<"updateRefundAccount">,
    OrderActionRejected | AuthRejected
  >("PATCH", `/orders/${encodeURIComponent(orderId)}/refund-account`, key, body)
}

/** GET /orders/{id} — 브라우저에서 주문 줄 이름이 필요할 때(재주문에서 빠진 품목을 이름으로 — W7 B08 · 목록 줄에는 이름이 첫 품목뿐). 명령이 아니라 키 없음 */
export async function fetchOrder(
  orderId: string
): Promise<ApiResult<OkBody<"getOrder">, Problem>> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`)
    const text = await res.text()
    return interpret<OkBody<"getOrder">>(
      res.status,
      res.headers.get("content-type"),
      text
    )
  } catch {
    return { ok: false, status: 0, problem: NETWORK_PROBLEM }
  }
}

/** 조회 하나(GET) — 명령이 아니라 키가 없다 · 같은 해석(interpret) */
async function read<T>(path: string): Promise<ApiResult<T, Problem>> {
  try {
    const res = await fetch(`/api${path}`)
    const text = await res.text()
    return interpret<T>(res.status, res.headers.get("content-type"), text)
  } catch {
    return { ok: false, status: 0, problem: NETWORK_PROBLEM }
  }
}

/** GET /products/{id} — 담기 막대가 견적함 거절(줄 정보 없는 409)의 걸린 줄을 찾을 때(6차 고침 23) */
export const fetchProduct = (productId: string) =>
  read<OkBody<"getProduct">>(`/products/${encodeURIComponent(productId)}`)

/** GET /quote-basket — 견적함에 이미 담긴 수량(담기는 기존 수량에 더한 값으로 판정 — 6차 고침 23) */
export const fetchQuoteBasket = () =>
  read<OkBody<"getQuoteBasket">>("/quote-basket")

/** POST /orders/{id}/reorder — 지난 주문 품목을 지금 가격 · 판매 가능 여부로 장바구니에(A14). 못 담은 줄은 rejected */
export function reorder(orderId: string, key: string) {
  return post<OkBody<"reorder">, Problem>(
    `/orders/${encodeURIComponent(orderId)}/reorder`,
    key
  )
}

// ── 계정 ──

/** POST /auth/login — 로그인(성공하면 서버가 세션 쿠키). 401 INVALID_CREDENTIALS · 429 TOO_MANY_ATTEMPTS(retryAfter) */
export function login(email: string, password: string, key: string) {
  return post<OkBody<"login">, AuthRejected>("/auth/login", key, {
    email,
    password,
  })
}

/** POST /uploads — 사업자등록증(multipart · JPG · PNG · 4MB — 형식은 서버가 내용으로 판정). 409 FILE_INVALID. 계약에 멱등 키가 없다 — 다시 올리면 새 파일 id */
export async function uploadFile(
  file: File
): Promise<ApiResult<UploadedFile, SignupRejected | Problem>> {
  try {
    const form = new FormData()
    form.append("file", file)
    const res = await fetch("/api/uploads", { method: "POST", body: form })
    const text = await res.text()
    return interpret<UploadedFile, SignupRejected>(
      res.status,
      res.headers.get("content-type"),
      text
    )
  } catch {
    return { ok: false, status: 0, problem: NETWORK_PROBLEM }
  }
}

/** POST /signup — 가입 신청(대기 · 로그인됨). 409 SignupRejected */
export function signup(body: SignupRequest, key: string) {
  return post<OkBody<"signup", 201>, SignupRejected>("/signup", key, body)
}

/** POST /signup/resubmit — 반려 뒤 다시 신청 */
export function resubmitSignup(body: ResubmitRequest, key: string) {
  return post<OkBody<"resubmitSignup">, SignupRejected>(
    "/signup/resubmit",
    key,
    body
  )
}

/** POST /signup/cancel — 가입 신청 취소(계약 1.10.0 · 정책 ⑬ — 승인 대기 · 반려 계정만 · 되면 세션도 지움). 409 NOT_PENDING */
export function cancelSignup(key: string) {
  return post<null, SignupRejected>("/signup/cancel", key)
}

/** POST /password-reset/request — 재설정 메일(없는 이메일이어도 202) */
export function requestPasswordReset(email: string, key: string) {
  return post<null, Problem>("/password-reset/request", key, { email })
}

/** POST /password-reset/confirm — 새 비밀번호(토큰 한 번 · 30분). 409 TOKEN_EXPIRED · TOKEN_USED */
export function confirmPasswordReset(
  token: string,
  password: string,
  key: string
) {
  return post<null, AuthRejected>("/password-reset/confirm", key, {
    token,
    password,
  })
}

/** POST /me/profile — 담당자 정보 */
export function updateProfile(manager: Manager, key: string) {
  return post<OkBody<"updateProfile">, Problem>("/me/profile", key, {
    manager,
  })
}

/** PATCH /me/company — 회사 전화 · 우편번호 · 주소(계약 1.10.0 · 결정 ⑩ — 세 칸 함께). 다시 확인이 없거나 지났으면 403 REAUTH_REQUIRED */
export function updateCompany(body: CompanyContactPatch, key: string) {
  return send<OkBody<"updateCompany">, AuthRejected>(
    "PATCH",
    "/me/company",
    key,
    body
  )
}

/** POST /me/reauth — 비밀번호 다시 확인(계약 1.9.0 · 손 시험 ⑤). 401 WRONG_PASSWORD · 429 TOO_MANY_ATTEMPTS(로그인과 같은 셈) · 맞으면 이 세션에 10분 */
export function reauthenticate(password: string, key: string) {
  return post<OkBody<"reauthenticate">, AuthRejected>("/me/reauth", key, {
    password,
  })
}

/** POST /me/password — 비밀번호 바꾸기(새 비밀번호만 · 계약 1.9.0). 다시 확인이 없거나 지났으면 403 REAUTH_REQUIRED */
export function changePassword(next: string, key: string) {
  return post<null, AuthRejected>("/me/password", key, { next })
}

/** POST /me/tax-info — 세금계산서 정보 저장(통째로) */
export function saveTaxInfo(info: TaxInfo, key: string) {
  return post<OkBody<"saveTaxInfo">, Problem>("/me/tax-info", key, info)
}

/** POST /me/withdraw — 탈퇴(되돌릴 수 없다). 409 WithdrawRejected */
export function withdraw(password: string, key: string) {
  return post<null, WithdrawRejected>("/me/withdraw", key, { password })
}

/** POST /inquiries — 문의하기(상품 · 주문을 붙일 수 있다 — A23 · 승인 대기도) */
export function createInquiry(body: InquiryRequest, key: string) {
  return post<OkBody<"createInquiry", 201>, Problem>("/inquiries", key, body)
}

/** POST /auth/logout — 로그아웃(세션을 지운다 · 로그인하지 않았어도 204) */
export function logout(key: string) {
  return post<null, Problem>("/auth/logout", key)
}

/** 새 시도의 키 */
export function newIdempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}
