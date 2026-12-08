// 계약(contract/openapi.yaml)에서 만든 타입(schema.d.ts)의 짧은 이름 + 응답 모양
// 타입을 고치려면 계약을 고치고 `pnpm contract:types` — 이 파일 · schema.d.ts에 모양을 손으로 쓰지 않는다
// 시험 약속(x-test-only)의 본문 타입(TestClock 등)은 목 · 게이트만 쓰므로 여기 두지 않는다
import type { components, operations } from "./schema"

type S = components["schemas"]

export type Problem = S["Problem"]
export type AccountStatus = S["AccountStatus"]
export type Permissions = S["Permissions"]
export type Company = S["Company"]
export type CompanyInput = S["CompanyInput"]
export type CompanyContactPatch = S["CompanyContactPatch"]
export type Manager = S["Manager"]
export type ManagerInput = S["ManagerInput"]
export type Me = S["Me"]
export type MySummary = S["MySummary"]
export type LoginRequest = S["LoginRequest"]
export type AuthRejectionCode = S["AuthRejectionCode"]
export type AuthRejected = S["AuthRejected"]
export type Agreement = S["Agreement"]
export type UploadedFile = S["UploadedFile"]
export type SignupRequest = S["SignupRequest"]
export type ResubmitRequest = S["ResubmitRequest"]
export type SignupRejectionCode = S["SignupRejectionCode"]
export type SignupRejected = S["SignupRejected"]
export type PasswordResetConfirm = S["PasswordResetConfirm"]
export type ProfileUpdate = S["ProfileUpdate"]
export type TaxInfo = S["TaxInfo"]
export type WithdrawRejectionCode = S["WithdrawRejectionCode"]
export type WithdrawRejected = S["WithdrawRejected"]
export type Category = S["Category"]
export type StockLevel = S["StockLevel"]
export type Price = S["Price"]
export type Pack = S["Pack"]
export type ProductSort = S["ProductSort"]
export type ProductImage = S["ProductImage"]
export type ProductSummary = S["ProductSummary"]
export type ProductDetail = S["ProductDetail"]
export type ProductPage = S["ProductPage"]
export type ProductRejectionCode = S["ProductRejectionCode"]
export type ProductRejected = S["ProductRejected"]
export type Banner = S["Banner"]
export type LineInput = S["LineInput"]
export type CartLinesRequest = S["CartLinesRequest"]
export type CartLine = S["CartLine"]
export type CartLineNotice = S["CartLineNotice"]
export type Totals = S["Totals"]
export type Cart = S["Cart"]
export type LineRejection = S["LineRejection"]
export type CartChange = S["CartChange"]
export type CartRejectionCode = S["CartRejectionCode"]
export type CartRejected = S["CartRejected"]
export type QuoteBasket = S["QuoteBasket"]
export type OrderStatus = S["OrderStatus"]
export type PaymentMethod = S["PaymentMethod"]
export type PaymentStatus = S["PaymentStatus"]
export type Address = S["Address"]
export type PlaceOrderRequest = S["PlaceOrderRequest"]
export type BankAccount = S["BankAccount"]
export type OrderLine = S["OrderLine"]
export type Payment = S["Payment"]
export type Shipment = S["Shipment"]
export type OrderAction = S["OrderAction"]
export type OrderSummary = S["OrderSummary"]
export type OrderDetail = S["OrderDetail"]
export type Claim = S["Claim"]
export type ClaimRequest = S["ClaimRequest"]
export type OrderPage = S["OrderPage"]
export type OrderRejectionCode = S["OrderRejectionCode"]
export type OrderRejected = S["OrderRejected"]
export type OrderActionRejectionCode = S["OrderActionRejectionCode"]
export type OrderActionRejected = S["OrderActionRejected"]
export type PaymentSession = S["PaymentSession"]
export type PaymentConfirm = S["PaymentConfirm"]
export type PaymentRecord = S["PaymentRecord"]
export type PaymentPage = S["PaymentPage"]
export type QuoteStatus = S["QuoteStatus"]
export type QuoteRequest = S["QuoteRequest"]
export type QuoteLine = S["QuoteLine"]
export type QuoteLineNotice = S["QuoteLineNotice"]
export type QuoteBasketLineNotice = S["QuoteBasketLineNotice"]
export type QuoteSummary = S["QuoteSummary"]
export type QuoteDetail = S["QuoteDetail"]
export type QuotePage = S["QuotePage"]
export type QuoteRejectionCode = S["QuoteRejectionCode"]
export type QuoteRejected = S["QuoteRejected"]
export type QuoteOffer = S["QuoteOffer"]
export type QuoteRef = S["QuoteRef"]
export type QuoteOfferRecord = S["QuoteOfferRecord"]
export type ProductSearchField = S["ProductSearchField"]
export type Notice = S["Notice"]
export type NoticePage = S["NoticePage"]
export type Faq = S["Faq"]
export type InquiryRequest = S["InquiryRequest"]
export type Inquiry = S["Inquiry"]
export type InquiryPage = S["InquiryPage"]
export type Settings = S["Settings"]

type Operation = keyof operations
type JsonOf<R> = R extends { content: { "application/json": infer T } }
  ? T
  : never

/** 계약의 성공 응답 본문 — 연산 이름(operationId)과 상태 코드로 꺼낸다 */
export type OkBody<
  Op extends Operation,
  Code extends keyof operations[Op]["responses"] = 200 &
    keyof operations[Op]["responses"],
> = JsonOf<operations[Op]["responses"][Code]>

/** 계약의 조회 조건(query) */
export type QueryOf<Op extends Operation> = NonNullable<
  operations[Op]["parameters"]["query"]
>

export type ProductQuery = QueryOf<"listProducts">

/**
 * 서버 조회(lib/api/server.ts)와 브라우저 명령(lib/api/client.ts)이 같은 모양으로 돌려준다.
 * 실패는 RFC 9457 Problem Details + code. 연결이 끊기면 status 0 · code "NETWORK" ·
 * problem+json이 아닌 5xx는 code "SERVER_ERROR"(글은 계약 1.7.0 INTERNAL과 같음 — D13) · 둘 다 다시 시도할 수 있다
 */
export type ApiResult<T, P extends Problem = Problem> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; problem: P }
