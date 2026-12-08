// 목 서버의 상태 — 목 데이터(lib/mock/fixtures/data.json)에서 시작한다. 담당자 동작(시험 약속) · 거래처 명령이 여기를 바꾼다
// 라우트 핸들러와 서버 화면은 번들이 달라도 한 프로세스다 — 같은 상태를 보도록 globalThis에 둔다.
// 서버를 다시 띄우거나 시험 약속 「처음으로」(POST /api/review/reset)면 데이터 · 시계가 처음으로 돌아간다.
// 로그인(세션)은 처음으로 돌려도 남는다 — 게이트가 계정마다 한 번 받은 쿠키를 리셋 사이에 다시 쓴다(scripts/check-flow.mjs)
// 목 데이터의 시각은 「처음으로 돌린 때부터 며칠」(음수 = 과거) — 여기서 그때 시각으로 바꾼다(실제 날짜가 흘러도 이야기가 그대로)
import "server-only"

import fixture from "@/lib/mock/fixtures/data.json"
import { guardBackendMode } from "@/lib/mock/guard"
import type {
  AccountStatus,
  Address,
  Agreement,
  BankAccount,
  Category,
  Claim,
  Company,
  Manager,
  OrderDetail,
  OrderLine,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Permissions,
  Settings,
  TaxInfo,
  Totals,
} from "@/lib/api/types"

export type StoredGrade = { id: string; name: string; permissions: Permissions }

type ClaimOutcome = NonNullable<OrderDetail["lastClaim"]>
type OrderHistoryEvent = OrderDetail["history"][number]["event"]

/** 다음 번호 — 목 데이터 id 끝 숫자의 가장 큰 값 + 1 */
const nextSeq = (rows: { id: string }[]) =>
  Math.max(0, ...rows.map((r) => Number(r.id.match(/(\d+)$/)?.[1] ?? 0))) + 1

export type StoredAccount = {
  id: string
  email: string
  status: AccountStatus
  rejectReason: string | null
  grade: string | null
  company: Company
  manager: Manager
  /** 거래처 할인율(A5 둘째) — 0이면 없음 */
  discountRate: number
  /** 판매 가능 상품(A4) */
  offer: { all: true; except: string[] } | { categories: string[] }
  /** 거래처 상품별 공급가(A5 첫째) — 상품 id → 묶음 가격 */
  contractPrices: Record<string, number>
  /** 검토 막대에 보이는 짧은 설명(계약 밖) */
  short: string
  story: string
}

export type StoredProduct = {
  id: string
  sku: string
  name: string
  categoryId: string
  spec: string
  material: string
  description: string
  pack: { per: number; unit: string }
  moq: number
  step: number
  /** 기본가 — 묶음 하나 · 부가세 별도 */
  listPrice: number
  /** 재고 수(묶음) — 화면에는 있음 · 적음 · 없음만(A21) */
  stockQty: number
  /** 이 수 이하면 「적음」 */
  lowStock: number
  isNew: boolean
  isPick: boolean
  returnable: boolean
  discontinued: boolean
  /** 사진 키(관리자가 정한 순서 — 계약 1.4.0). 파일은 public/mock-images/p/<키>/ */
  images: string[]
  /** 대표 사진 키(계약 1.5.0 — 순서와 따로 · images 안의 키) — 사진이 없으면 null */
  cover: string | null
  /** 공개 대상(계약 1.10.0 ProductAudience — 요청서 2 · 결정 ③ ④): all 전체 · selected 고른 거래처만(손님 · 승인 전에게는 숨김) */
  audience: "all" | "selected"
  /** 고른 거래처(audience selected일 때 — all이면 빈 배열) */
  audienceAccountIds: string[]
}

export type StoredBanner = {
  id: string
  title: string
  sub: string | null
  href: string
  /** 노출(어드민 M10 · CC-31) — 사용자 웹 응답에는 칸 없이 거르기만 */
  visible: boolean
}

/** 저장하는 취소 · 반품 요청 — 환불 계좌는 받은 전체 번호(환불을 마치면 가린 꼴로 바꾼다). 응답은 늘 가린다(commerce toOrderDetail · 계약 1.8.0 RefundAccount · B09) ·
 *  요청 전 상태(계약 1.10.0 — 거절 · 거둠이면 이 상태로 돌아간다 · 백엔드 order_claims.prev_status) */
export type StoredClaim = Omit<Claim, "refundAccount"> & {
  refundAccount: BankAccount | null
  prevStatus: OrderStatus
}

/** 이력 한 줄(계약 1.10.0 OrderHistoryEntry) — event가 없으면 상태 바뀜(status) */
export type StoredHistory = {
  status: OrderStatus
  at: string
  event?: OrderHistoryEvent
}

export type StoredOrder = {
  id: string
  number: string
  accountId: string
  status: OrderStatus
  placedAt: string
  /** 얼린 줄(A37) */
  lines: OrderLine[]
  totals: Totals
  shipping: Address
  memo: string | null
  priceSource: "cart" | "quote"
  quoteId: string | null
  payment: {
    method: PaymentMethod
    status: PaymentStatus
    paidAt: string | null
    failReason: string | null
    /** 결제 기한(A40) — 입금 대기 동안만 의미가 있다 */
    deadline: string
    /** 환불한 때(계약 1.10.0 — 무통장 환불 완료 · 결제 뒤 카드 취소) — 없으면 null */
    refundedAt: string | null
    /** 카드 영수증 주소(계약 1.10.0 · 결정 ⑯ — 새 카드 결제부터) — 없으면 null */
    receiptUrl: string | null
  }
  shipment: {
    carrier: string
    trackingNo: string
    trackingUrl: string
    shippedAt: string
  } | null
  claim: StoredClaim | null
  /** 마지막으로 끝난 거래처 요청의 결과(계약 1.10.0 ClaimOutcome — 완료 · 거절 · 거둠) */
  lastClaim: ClaimOutcome | null
  history: StoredHistory[]
  agreements: Agreement[]
}

export type StoredQuote = {
  id: string
  number: string
  accountId: string
  /** expired는 저장하지 않는다 — 조회 때 validUntil로 계산. 전환한 주문이 취소되면 조회 때 offered로(quoteStatusOf — 계약 1.10.0 결정 ⑧) */
  status: "requested" | "offered" | "converted" | "rejected" | "withdrawn"
  requestedAt: string
  memo: string | null
  validUntil: string | null
  orderId: string | null
  /** 담당자 답(견적서와 함께 — 계약 1.10.0 9-②) · 거절 사유(rejected일 때) */
  reply: string | null
  rejectReason: string | null
  /** 견적서를 보낸 횟수 · 마지막으로 보낸 때 · 바로 앞 판 합계(계약 1.10.0 왕복-16 — revision 2 이상일 때만) */
  revision: number
  offeredAt: string | null
  previousTotal: number | null
  lines: StoredQuoteLine[]
  /** 견적서를 보낸 판(오래된 판부터 — 계약 1.11.0 · 8). reply가 undefined인 판(목 데이터에서 만든 판)은 마지막 판이면 견적의 reply · 그 앞은 null(백엔드 offerRecords와 같은 규칙) */
  offers: StoredOffer[]
  /** 이 견적이 다시 요청한 원래 견적(계약 1.11.0 · 6 가 — requoteQuote) */
  previousQuoteId: string | null
}

/** 견적 줄 — sku · name · spec · pack은 요청 때 사본(계약 1.12.0 · 6차 고침 10 — 뒤에 상품을 고쳐도 그대로 · 목 데이터 견적은 처음 불러올 때 지금 상품 값 — 백엔드 마이그레이션 0024와 같은 규칙) */
export type StoredQuoteLine = {
  productId: string
  quantity: number
  quotedPackPrice: number | null
  sku: string
  name: string
  spec: string
  pack: { per: number; unit: string }
}

/** 요청 때 사본(1.12.0) — 그 순간의 상품 값 */
export const lineSnapshotOf = (p: {
  sku: string
  name: string
  spec: string
  pack: { per: number; unit: string }
}) => ({ sku: p.sku, name: p.name, spec: p.spec, pack: { ...p.pack } })

export type StoredOffer = {
  sentAt: string | null
  validUntil: string
  lines: { productId: string; quotedPackPrice: number }[]
  reply?: string | null
}

export type CartItem = {
  productId: string
  quantity: number
  /** 담을 때 묶음 가격(A7 — 지금과 다르면 줄 알림) */
  pricedAt: number | null
}
export type BasketItem = { productId: string; quantity: number }

export type StoredNotice = {
  id: string
  title: string
  body: string
  publishedAt: string
  pinned: boolean
}
export type StoredInquiry = {
  id: string
  accountId: string
  subject: string
  body: string
  productId: string | null
  orderId: string | null
  createdAt: string
  answer: string | null
  answeredAt: string | null
  /** 보낸 답을 고친 때(어드민 answerInquiry · CC-28) */
  answerEditedAt: string | null
}
export type StoredMail = {
  to: string
  subject: string
  body: string
  sentAt: string
}

/** 은행 고르기 목록(계약 1.10.0 Settings.banks · 결정 ⑭ — 백엔드 src/shop/rules.ts BANKS와 같은 값 · 목 데이터 밖 상수) */
export const BANKS = [
  "국민은행",
  "신한은행",
  "우리은행",
  "하나은행",
  "농협은행",
  "기업은행",
  "SC제일은행",
  "씨티은행",
  "카카오뱅크",
  "케이뱅크",
  "토스뱅크",
  "iM뱅크",
  "부산은행",
  "경남은행",
  "광주은행",
  "전북은행",
  "제주은행",
  "수협은행",
  "산업은행",
  "새마을금고",
  "신협",
  "우체국",
]

/** 은행 칸 — 목록 안 이름 또는 「기타: 은행 이름」(30자까지 · 새 입력에만 — 목 데이터의 옛 값은 그대로 · 백엔드 isBank와 같게) */
export const isBank = (v: unknown): v is string =>
  typeof v === "string" &&
  v.length <= 30 &&
  (BANKS.includes(v) || /^기타: \S.*$/.test(v))

export const settings = { ...fixture.settings, banks: BANKS } as Settings
export const grades: StoredGrade[] = fixture.grades
export const categories: Omit<Category, "count">[] = fixture.categories
export const faqs = fixture.faqs

// ── 시간(A40 — 한국 시간 · 달력 날) ─────────────────────────
const DAY = 86_400_000
const KST = 9 * 3_600_000 // 한국은 일광 절약 시간이 없다(고정 +09:00)

/** 시각(ms)이 든 한국 날짜에 days를 더한 날의 24:00(= 다음 날 00:00 KST) */
export function endOfKstDay(ms: number, days: number): number {
  const local = new Date(ms + KST)
  const midnight = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() + days + 1
  )
  return midnight - KST
}

/** 한국 날짜 yymmdd(주문 · 견적 번호) */
export function kstYymmdd(ms: number): string {
  return new Date(ms + KST).toISOString().slice(2, 10).replaceAll("-", "")
}

/** 택배사 → 조회 페이지(A15 — 연동 없이 링크만). 각 택배사 첫 화면 주소 — 송장 조회 화면의 정확한 주소는 확인하지 않았다(추정 · U15 단위에서 확인) */
export const CARRIERS: Record<string, string> = {
  CJ대한통운: "https://www.cjlogistics.com",
  한진택배: "https://www.hanjin.com",
  롯데택배: "https://www.lotteglogis.com",
  우체국택배: "https://service.epost.go.kr",
}

type Remembered = { fingerprint: string; status: number; body: unknown }

/** 목 계정의 비밀번호 — 목 데이터의 계정은 모두 이 값(시험용 · README에 적는다). 백엔드는 해시로 저장한다(W4b) */
export const MOCK_PASSWORD = "test1234"

/** 계정 부가(계약 Me 밖) — 비밀번호(목은 평문 — 시험용) · 세금계산서 정보(A17) · 사업자등록증 파일 · 동의 기록(검수 7-1 — 문서 · 판 · 시각) ·
 *  가입 신청 기록(어드민 M02 — CC-13: 신청 때 · 파일 이름 · 크기 · 형식 · 지난 반려 사유 — 가입 · 다시 신청이 채운다) */
export type AccountExtra = {
  password: string
  taxInfo: TaxInfo | null
  bizCertFileId: string | null
  agreements: (Agreement & { at: string })[]
  appliedAt: string
  /** 처음 가입 신청한 때(계약 1.10.0 Me.appliedAt · F가-21) — 다시 신청해도 바뀌지 않는다. 모르면 null */
  firstAppliedAt: string | null
  bizCert: SignupFile | null
  previousRejectReason: string | null
}

export type SignupFile = { name: string; size: number; contentType: string }

/** 올린 파일(사업자등록증) — 목은 이름 · 크기 · 형식만 남긴다 */
export type StoredUpload = {
  id: string
  name: string
  size: number
  type: string
}

type State = {
  /** 시계 — fixed가 있으면 그 시각, 없으면 실제 시각 + shift(ms) */
  clock: { fixed: number | null; shift: number }
  accounts: StoredAccount[]
  products: StoredProduct[]
  banners: StoredBanner[]
  orders: StoredOrder[]
  quotes: StoredQuote[]
  carts: Map<string, CartItem[]>
  baskets: Map<string, BasketItem[]>
  notices: StoredNotice[]
  inquiries: StoredInquiry[]
  mails: StoredMail[]
  /** 계정 id → 부가 */
  extras: Map<string, AccountExtra>
  uploads: Map<string, StoredUpload>
  /** 비밀번호 재설정 토큰 → 계정 · 만료(ms) · 썼는가(한 번 · 30분) */
  resetTokens: Map<
    string,
    { accountId: string; expires: number; used: boolean }
  >
  /** 로그인 실패 — 이메일마다(없는 이메일도 같게 센다 — 가입 여부를 드러내지 않음) · until까지 막힘(검수 7-7) */
  loginFails: Map<string, { count: number; until: number | null }>
  /** 결제 대행사 흉내(시험 약속 testSetPg · 계약 1.9.0) — 켜져 있으면 카드 입금 대기 바로 취소가 502 PG_UNAVAILABLE · 처음으로(testReset)가 끈다 */
  pgDown: boolean
  seq: {
    order: number
    quote: number
    inquiry: number
    account: number
    upload: number
  }
  /** Idempotency-Key → 처음 결과 */
  idempotency: Map<string, Remembered>
  /** 검토 전용 — 목록 응답의 쪽 크기 상한(서버가 요청보다 작게 깎아 답하는 모양 · POST /api/review/page-size · backlog 51). null이면 요청 그대로 */
  pageSizeCap: number | null
}

const OPEN_CLAIM = ["cancel_requested", "return_requested"]

/** 목 데이터 요청의 요청 전 상태 — 이력에서 요청 · 끝 상태가 아닌 마지막 줄(백엔드 시드와 같은 규칙) · 없으면 반품은 출고 완료 · 취소는 결제 완료 */
function prevStatusOf(
  history: (string | number)[][],
  kind: string
): OrderStatus {
  const skip = [...OPEN_CLAIM, "canceled", "returned", "auto_canceled"]
  const before = history
    .map(([s]) => String(s))
    .filter((s) => !skip.includes(s))
    .at(-1)
  return (before ?? (kind === "return" ? "shipped" : "paid")) as OrderStatus
}

/** 목 데이터 견적의 견적서 판(계약 1.11.0 · 8) — 백엔드 시드 src/seed.ts offersOf와 같은 셈: 견적서가 없으면 빈 배열 ·
 *  차수만큼 판을 두되 앞 판 합계(previousTotal)가 있으면 앞 판은 첫 줄 단가만 바꿔 그 합계가 되게(보낸 때 null). 고정 데이터는 그대로 */
function offersOf(
  q: (typeof fixture.quotes)[number],
  t0: number
): StoredOffer[] {
  if (q.validUntil == null || q.lines.some((l) => l.quotedPackPrice == null))
    return []
  const validUntil = new Date(
    endOfKstDay(t0 + q.validUntil * DAY, 0)
  ).toISOString()
  const sentAt =
    q.offered == null ? null : new Date(t0 + q.offered * DAY).toISOString()
  const last: StoredOffer = {
    sentAt,
    validUntil,
    lines: q.lines.map((l) => ({
      productId: l.productId,
      quotedPackPrice: l.quotedPackPrice as number,
    })),
  }
  const revision = Math.max(1, q.revision ?? 1)
  if (revision === 1 || q.previousTotal == null)
    return Array.from({ length: revision }, () => structuredClone(last))
  // 앞 판 공급가 합계 — 부가세를 더해 previousTotal이 되는 값(lib/mock/commerce.ts totalsOf와 같은 부가세 셈)
  const vatOf = (sub: number) =>
    Math.floor((sub * Math.round(settings.vatRate * 1000)) / 1000)
  const guess = Math.floor(q.previousTotal / (1 + settings.vatRate))
  const subtotal = [0, 1, -1, 2, -2, 3, -3]
    .map((d) => guess + d)
    .find((sub) => sub + vatOf(sub) === q.previousTotal)
  const first = q.lines[0]!
  const now = q.lines.reduce(
    (a, l) => a + (l.quotedPackPrice as number) * l.quantity,
    0
  )
  const diff = subtotal == null ? NaN : subtotal - now
  if (!Number.isInteger(diff / first.quantity))
    throw new Error(
      `목 견적 ${q.id} — 앞 판 합계 ${q.previousTotal}를 첫 줄 단가로 맞출 수 없다(목 데이터를 확인)`
    )
  const prev: StoredOffer = {
    ...last,
    sentAt: null,
    lines: last.lines.map((l, i) =>
      i === 0
        ? { ...l, quotedPackPrice: l.quotedPackPrice + diff / first.quantity }
        : l
    ),
  }
  return [
    ...Array.from({ length: revision - 1 }, () => structuredClone(prev)),
    structuredClone(last),
  ]
}

function initial(): State {
  const t0 = Date.now()
  const at = (days: number) => new Date(t0 + days * DAY).toISOString()
  const signupOf = (id: string) => {
    const x = (
      fixture.signups as Record<
        string,
        | {
            appliedAt: number
            /** 처음 신청(다시 신청한 계정만 — 없으면 appliedAt) */
            firstAppliedAt?: number
            bizCert: SignupFile
            previousRejectReason: string | null
          }
        | undefined
      >
    )[id]
    return {
      appliedAt: at(x?.appliedAt ?? 0),
      firstAppliedAt: x ? at(x.firstAppliedAt ?? x.appliedAt) : null,
      bizCert: x?.bizCert ?? null,
      previousRejectReason: x?.previousRejectReason ?? null,
    }
  }
  const D = settings.transferDeadlineDays
  const orders: StoredOrder[] = fixture.orders.map((o, i) => {
    const placed = t0 + o.at * DAY
    return {
      id: o.id,
      number: `${kstYymmdd(placed)}-${String(i + 1).padStart(4, "0")}`,
      accountId: o.accountId,
      status: o.status as OrderStatus,
      placedAt: at(o.at),
      lines: o.lines,
      totals: o.totals,
      shipping: o.shipping,
      memo: o.memo,
      priceSource: o.priceSource as "cart" | "quote",
      quoteId: o.quoteId,
      payment: {
        method: o.payment.method as PaymentMethod,
        status: o.payment.status as PaymentStatus,
        paidAt: o.payment.paidAt == null ? null : at(o.payment.paidAt),
        failReason: o.payment.failReason,
        deadline: new Date(endOfKstDay(placed, D)).toISOString(),
        // 환불 시각 · 영수증(계약 1.10.0) — 목 데이터의 지난 결제는 없음(결정 ⑯ · 백엔드 시드와 같게 — 시드도 refunded_at · receipt_url을 넣지 않는다)
        refundedAt: null,
        receiptUrl: null,
      },
      shipment: o.shipment && {
        carrier: o.shipment.carrier,
        trackingNo: o.shipment.trackingNo,
        trackingUrl: CARRIERS[o.shipment.carrier] ?? "",
        shippedAt: at(o.shipment.at),
      },
      claim: o.claim && {
        kind: o.claim.kind as Claim["kind"],
        reason: o.claim.reason,
        refundAccount: o.claim.refundAccount as BankAccount | null,
        requestedAt: at(o.claim.at),
        // 목 데이터의 요청은 모두 거래처가 낸 것(담당자 취소는 어드민 연산 — 계약 1.8.0 Q09)
        requestedBy: "dealer",
        prevStatus: prevStatusOf(o.history, o.claim.kind),
      },
      // 끝난 요청(취소 · 반품 완료)은 결과 「완료」 · 때는 요청한 때(백엔드 시드 · 마이그레이션 0019와 같은 규칙)
      lastClaim:
        o.claim && !OPEN_CLAIM.includes(o.status)
          ? {
              kind: o.claim.kind as Claim["kind"],
              outcome: "done",
              reason: null,
              at: at(o.claim.at),
            }
          : null,
      history: o.history.map(([status, d]) => ({
        status: status as OrderStatus,
        at: at(d as number),
      })),
      agreements: o.agreements as Agreement[],
    }
  })
  const quotes: StoredQuote[] = fixture.quotes.map((q, i) => ({
    offers: offersOf(q, t0),
    previousQuoteId: null,
    id: q.id,
    number: `Q${kstYymmdd(t0 + q.at * DAY)}-${String(i + 1).padStart(3, "0")}`,
    accountId: q.accountId,
    status: q.status as StoredQuote["status"],
    requestedAt: at(q.at),
    memo: q.memo,
    validUntil:
      q.validUntil == null
        ? null
        : new Date(endOfKstDay(t0 + q.validUntil * DAY, 0)).toISOString(),
    orderId: q.orderId,
    // 요청 때 사본(1.12.0) — 목 데이터 견적은 지금 상품 값으로 채운다(백엔드 0024 「기존 줄은 지금 상품 값으로」)
    lines: q.lines.map((l) => {
      const p = fixture.products.find((x) => x.id === l.productId)
      if (!p)
        throw new Error(`목 데이터 견적 ${q.id}의 상품 ${l.productId}가 없다`)
      return { ...l, ...lineSnapshotOf(p) }
    }),
    reply: q.reply,
    rejectReason: q.rejectReason,
    revision: q.revision,
    offeredAt: q.offered == null ? null : at(q.offered),
    previousTotal: q.previousTotal,
  }))
  return {
    clock: { fixed: null, shift: 0 },
    // 우편번호(계약 1.10.0 · 정책 ⑪) — 목 데이터에 없으면 null(1.10.0 전에 가입한 옛 계정 — 다온)
    accounts: structuredClone(fixture.accounts).map((a) => ({
      ...a,
      company: { zip: null, ...a.company },
    })) as StoredAccount[],
    // 공개 대상(계약 1.10.0) — 목 데이터에 적은 상품만 「고른 거래처만」(나머지는 전체 — 결정 ③ 기본값)
    products: structuredClone(fixture.products).map((p) => ({
      audience: "all" as const,
      audienceAccountIds: [] as string[],
      ...p,
    })) as StoredProduct[],
    banners: structuredClone(fixture.banners),
    orders,
    quotes,
    carts: new Map(
      Object.entries(structuredClone(fixture.carts)) as [string, CartItem[]][]
    ),
    baskets: new Map(Object.entries(structuredClone(fixture.quoteBaskets))),
    notices: fixture.notices.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      publishedAt: at(n.at),
      pinned: n.pinned,
    })),
    inquiries: fixture.inquiries.map((q) => ({
      id: q.id,
      accountId: q.accountId,
      subject: q.subject,
      body: q.body,
      productId: q.productId,
      orderId: q.orderId,
      createdAt: at(q.at),
      answer: q.answer,
      answeredAt: q.answeredAt == null ? null : at(q.answeredAt),
      answerEditedAt: q.answerEditedAt == null ? null : at(q.answerEditedAt),
    })),
    mails: [],
    extras: new Map(
      fixture.accounts.map((a) => [
        a.id,
        {
          password: MOCK_PASSWORD,
          taxInfo:
            (fixture.taxInfos as Record<string, TaxInfo | undefined>)[a.id] ??
            null,
          bizCertFileId: null,
          agreements: [],
          ...signupOf(a.id),
        },
      ])
    ),
    uploads: new Map(),
    resetTokens: new Map(),
    loginFails: new Map(),
    pgDown: false,
    seq: {
      account: fixture.accounts.length + 1,
      upload: 1,
      // 목 데이터 id는 연속이 아니다(or-01 ~ or-15 · or-21) — 수로 세면 새 주문이 or-21을 다시 받아 같은 id가 둘이 됐다
      order: nextSeq(fixture.orders),
      quote: nextSeq(fixture.quotes),
      inquiry: nextSeq(fixture.inquiries),
    },
    idempotency: new Map(),
    pageSizeCap: null,
  }
}

const g = globalThis as unknown as {
  __b2bMockState?: State
  /** 세션 토큰 → 계정 id(처음으로 돌려도 남는다) */
  __b2bMockSessions?: Map<string, string>
  /** 세션 토큰 → 「최근 확인」이 끝나는 때(ms · 목 시계) — 비밀번호 다시 확인(계약 1.9.0 · 손 시험 ⑤). 세션을 지우는 곳(로그아웃 · 재설정 · 탈퇴)이 함께 지운다 */
  __b2bMockReauths?: Map<string, number>
}

export function state(): State {
  guardBackendMode("state")
  g.__b2bMockState ??= initial()
  return g.__b2bMockState
}

export function resetState() {
  guardBackendMode("resetState")
  g.__b2bMockState = initial()
}

export function sessions(): Map<string, string> {
  guardBackendMode("sessions")
  g.__b2bMockSessions ??= new Map()
  return g.__b2bMockSessions
}

export function reauths(): Map<string, number> {
  guardBackendMode("reauths")
  g.__b2bMockReauths ??= new Map()
  return g.__b2bMockReauths
}

/** 목의 지금 시각(ms) — 시험 약속 testSetClock이 고정 · 옮긴다 */
export function now(): number {
  const c = state().clock
  return c.fixed ?? Date.now() + c.shift
}
export const nowIso = () => new Date(now()).toISOString()

/** 견적이 전환한 주문 중 취소되지 않은 것 — 취소(canceled · auto_canceled)되면 null(계약 1.10.0 9-⑤ · 결정 ⑧ · QuoteDetail.orderId) */
export function liveQuoteOrderId(q: StoredQuote): string | null {
  if (q.status !== "converted" || !q.orderId) return null
  const o = state().orders.find((x) => x.id === q.orderId)
  return o && (o.status === "canceled" || o.status === "auto_canceled")
    ? null
    : q.orderId
}

/** 견적 상태 — 기한 지남(expired)은 저장하지 않고 조회 때 계산(A8).
 *  전환한 주문이 취소되면 견적서 보냄으로 돌아간다(유효기한 안이면 다시 전환 · 지났으면 expired — 계약 1.10.0 9-⑤ · 결정 ⑧).
 *  백엔드는 DB 트리거로 저장 값을 되돌리고, 목은 조회 때 주문 상태를 보고 계산한다(취소 길이 commerce · staff 여럿 — 한 곳에서) */
export function quoteStatusOf(
  q: StoredQuote
):
  "requested" | "offered" | "converted" | "expired" | "rejected" | "withdrawn" {
  const status =
    q.status === "converted" && !liveQuoteOrderId(q) ? "offered" : q.status
  return status === "offered" &&
    q.validUntil &&
    Date.parse(q.validUntil) < now()
    ? "expired"
    : status
}

/** 거래 알림을 받을 주소(6차 고침 10 — 백엔드 src/shop/mail.ts noticeTo와 같은 규칙): 담당자 이메일(화면 「알림 받을 이메일」), 비었으면 로그인 이메일.
 *  가입 신청 접수 · 승인 · 반려 · 주문 · 입금 · 출고 · 취소 · 환불 · 입금 기한 취소 · 견적서 도착 메일이 쓴다. 비밀번호 재설정(계정 되찾기)만 로그인 이메일 */
export const noticeTo = (acc: { email: string; manager?: Manager | null }) =>
  acc.manager?.email || acc.email

/** 메일 보내기(A16) — 목은 보내지 않고 쌓는다(시험 약속 testListMails로 본다) */
export function sendMail(to: string, subject: string, body: string) {
  state().mails.push({ to, subject, body, sentAt: nowIso() })
}
