// 목 API — 공지 · FAQ · 문의(contract/openapi.yaml 「고객 지원」)
// 공지 · FAQ는 누구나 · 문의는 로그인한 계정(승인 대기 계정도 — A2 · A23) · 문의에 상품 · 주문을 붙일 수 있다(내 주문만)
import "server-only"

import type {
  Faq,
  Inquiry,
  InquiryPage,
  Notice,
  NoticePage,
  Problem,
} from "@/lib/api/types"

import { type MockResponse, ok } from "./http"
import { common, paginate, remember, requireAccount } from "./service"
import { type StoredInquiry, faqs, nowIso, state } from "./store"

export function listNotices(query: {
  page?: number
  size?: number
}): MockResponse<NoticePage> {
  // 고정 공지가 먼저, 그다음 최근 순
  const rows = [...state().notices].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      b.publishedAt.localeCompare(a.publishedAt)
  )
  return paginate(rows, query)
}

export function getNotice(id: string): MockResponse<Notice> {
  const n = state().notices.find((x) => x.id === id)
  return n
    ? ok({ ...n })
    : common(
        404,
        "NOT_FOUND",
        "not-found",
        "공지를 찾을 수 없습니다. 공지사항 목록에서 다시 찾아 주십시오."
      )
}

export function listFaqs(): MockResponse<Faq[]> {
  return ok(faqs.map((f) => ({ ...f })))
}

const toInquiry = (q: StoredInquiry): Inquiry => ({
  id: q.id,
  subject: q.subject,
  body: q.body,
  productId: q.productId,
  orderId: q.orderId,
  status: q.answer ? "answered" : "waiting",
  answer: q.answer,
  createdAt: q.createdAt,
  answeredAt: q.answeredAt,
  answerEditedAt: q.answerEditedAt,
})

export function listInquiries(
  cookie: string | undefined,
  query: { page?: number; size?: number }
): MockResponse<InquiryPage> {
  const g = requireAccount(cookie)
  if (g.fail) return g.fail
  const rows = state()
    .inquiries.filter((q) => q.accountId === g.acc.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toInquiry)
  return paginate(rows, query)
}

export function getInquiry(
  cookie: string | undefined,
  id: string
): MockResponse<Inquiry> {
  const g = requireAccount(cookie)
  if (g.fail) return g.fail
  const q = state().inquiries.find(
    (x) => x.id === id && x.accountId === g.acc.id
  )
  return q
    ? ok(toInquiry(q))
    : common(
        404,
        "NOT_FOUND",
        "not-found",
        "문의를 찾을 수 없습니다. 내 문의에서 다시 찾아 주십시오."
      )
}

const textIn = (v: unknown, min: number, max: number): v is string =>
  typeof v === "string" && v.trim().length >= min && v.length <= max

export function createInquiry(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<Inquiry, Problem> {
  const g = requireAccount(cookie)
  if (g.fail) return g.fail
  const acc = g.acc
  return remember(`inquiry:${acc.id}`, key, body, () => {
    const b = (body ?? {}) as Record<string, unknown>
    const s = state()
    const productOk =
      b.productId == null ||
      (typeof b.productId === "string" &&
        s.products.some((p) => p.id === b.productId))
    const orderOk =
      b.orderId == null ||
      (typeof b.orderId === "string" &&
        s.orders.some((o) => o.id === b.orderId && o.accountId === acc.id))
    if (
      !textIn(b.subject, 2, 80) ||
      !textIn(b.body, 5, 2000) ||
      !productOk ||
      !orderOk
    )
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "제목(2~80자) · 내용(5~2000자)을 입력하고, 관련 상품 · 주문이 맞는지 확인해 주십시오."
      )
    const q: StoredInquiry = {
      id: `iq-${s.seq.inquiry++}`,
      accountId: acc.id,
      subject: (b.subject as string).trim(),
      body: (b.body as string).trim(),
      productId: (b.productId as string | null | undefined) ?? null,
      orderId: (b.orderId as string | null | undefined) ?? null,
      createdAt: nowIso(),
      answer: null,
      answeredAt: null,
      answerEditedAt: null,
    }
    s.inquiries.push(q)
    return ok(toInquiry(q), 201)
  })
}
