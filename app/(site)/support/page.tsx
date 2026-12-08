// 고객센터 홈(1.11.0 마 — 계약 1.11.0 변경안 1절 · 부록 A 「고객센터 레퍼런스 조사」 권장 순서 · 실제 접속 11곳).
// ① 무엇을 도와드릴까요? + [1:1 문의하기](/my/inquiries/new — 주소 그대로) [내 문의 내역](/my/inquiries) ② FAQ 검색 · 카테고리 ③ FAQ(첫 다섯 · 검색하면 결과)
// ④ 「찾는 답이 없으면 …」 ⑤ 공지 최근 + 더 보기 ⑥ 고객센터 안내(전화 · 운영 시간 · 이메일 — lib/site.ts contact).
// 로그인 없이 연다(11곳 전부) · 정지 계정도 연다(SuspendedGate OPEN — 정지 계정은 로그인 403 그대로라 연락처를 직접 보인다 · 고를 것 ① 기본값).
// FAQ 검색은 GET 폼(?q= — 자바스크립트 없이) · 비교는 상품 검색과 같은 함수(lib/search.ts matches — 질문 · 답 · 카테고리). 「FAQ TOP」은 인기 자료가 없어 FAQ 차례의 첫 다섯
// (B2B 거래 안내 링크 ⑦은 있는 기능만이라 두지 않음 — 견적 · 세금계산서 FAQ가 이미 FAQ 안에)
import type { Metadata } from "next"
import Link from "next/link"
import { ChevronDownIcon } from "lucide-react"

import { ButtonLink } from "@/components/kit/button-link"
import { type QueryRecord, hrefWith, one } from "@/components/kit/list-query"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { SearchForm } from "@/components/kit/search-form"
import { StatusBadge } from "@/components/kit/status-badge"
import { kstDateTime } from "@/components/order/format"
import { MARK_TONES } from "@/components/order/status-tones"
import { Container } from "@/components/site/container"
import { SupportContact } from "@/components/support/contact"
import { listFaqs, listNotices } from "@/lib/api/server"
import type { Faq } from "@/lib/api/types"
import { matches } from "@/lib/search"
import { appSupportPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tx.gogaeksenteo }

const PATH = "/support"
const TOP = 5
const CARD =
  "flex flex-col gap-3 rounded-(--card-radius) border border-border bg-surface p-5"

export default async function Page(props: PageProps<"/support">) {
  const sp = (await props.searchParams) as QueryRecord
  const q = one(sp.q)?.trim().slice(0, 50) || undefined
  const [faqs, notices] = await Promise.all([
    listFaqs(),
    listNotices({ page: 1, size: 5 }),
  ])
  const all = faqs.ok ? faqs.data : []
  const categories = [...new Set(all.map((f) => f.category))]
  const found = q
    ? all.filter((f) => matches(q, f.question, f.answer, f.category))
    : all.slice(0, TOP)

  return (
    <Container className="flex flex-col gap-8 py-6 md:py-8">
      <PageCrumbs
        items={[{ title: tc.hom, href: "/" }, { title: tx.gogaeksenteo }]}
      />
      {/* ① 무엇을 도와드릴까요? */}
      <section
        aria-labelledby="sp-help"
        data-slot="support-help"
        className="flex flex-col gap-3"
      >
        <h1 className="text-2xl font-bold md:text-3xl">{tx.gogaeksenteo}</h1>
        <h2 id="sp-help" className="text-lg font-bold">
          {tx.mueoseulDowadeurilkkayo}
        </h2>
        <p className="text-sm break-keep text-muted">
          {tx.dowadeurilkkayoText}
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink
            href="/my/inquiries/new"
            size="lg"
            data-slot="support-ask"
          >
            {tx.ilDaeIlMunuihagi}
          </ButtonLink>
          <ButtonLink
            href="/my/inquiries"
            size="lg"
            tone="outline"
            data-slot="support-mine"
          >
            {tx.naeMunuiNaeyeok}
          </ButtonLink>
        </div>
      </section>

      {/* ② FAQ 검색 · 카테고리 ③ FAQ */}
      <section
        aria-labelledby="sp-faq"
        data-slot="support-faq"
        className="flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="sp-faq" className="text-lg font-bold">
            {tx.faqTop}
          </h2>
          <TextLink href="/faq">{tx.jeoncheBogi}</TextLink>
        </div>
        <SearchForm
          action={PATH}
          label={tx.faqGeomsaek}
          placeholder={tx.faqGeomsaekPlaceholder}
          defaultValue={q}
          className="max-w-xl"
        />
        {categories.length > 0 && (
          <nav aria-label={tx.faqKategori}>
            <ul className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <li key={c}>
                  <Link
                    href={hrefWith("/faq", {}, { category: c })}
                    className="inline-flex min-h-10 items-center rounded-full border border-separator px-4 text-sm hover:bg-default"
                  >
                    {c}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {!faqs.ok ? (
          <p className="text-sm text-danger-soft-foreground" role="alert">
            {tx.faqBulreooji}
          </p>
        ) : (
          <>
            {q && (
              <p
                data-slot="support-faq-result"
                className="text-sm font-semibold"
                aria-live="polite"
              >
                {found.length
                  ? tx.geomsaekGyeolgwa(q, found.length)
                  : tx.geomsaekGyeolgwaEopseum(q)}
              </p>
            )}
            {found.length > 0 && <FaqList rows={found} />}
          </>
        )}
        {/* ④ 찾는 답이 없으면 */}
        <p data-slot="support-no-answer" className="text-sm break-keep">
          {tx.chatneunDapiEopseumyeon}{" "}
          <TextLink href="/my/inquiries/new">{tx.ilDaeIlMunuihagi}</TextLink>
        </p>
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* ⑤ 공지 */}
        <section
          aria-labelledby="sp-notices"
          data-slot="support-notices"
          className={CARD}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="sp-notices" className="font-bold">
              {tx.gongji}
            </h2>
            <TextLink href="/notices">{tx.deoBogi}</TextLink>
          </div>
          {!notices.ok ? (
            <p className="text-sm text-danger-soft-foreground" role="alert">
              {tx.gongjiBulreooji}
            </p>
          ) : notices.data.items.length ? (
            <ul className="flex flex-col divide-y divide-separator">
              {notices.data.items.map((n) => (
                <li key={n.id}>
                  <Link
                    href={`/notices/${n.id}`}
                    className="flex min-h-11 flex-col gap-0.5 py-2 hover:underline sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {n.pinned && (
                        <StatusBadge
                          status={tx.gojeong}
                          tone={MARK_TONES.pinned}
                          data-mark="pinned"
                        />
                      )}
                      <span className="text-sm font-medium break-keep">
                        {n.title}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {kstDateTime(n.publishedAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{tx.gongjiEopseum}</p>
          )}
        </section>

        {/* ⑥ 고객센터 안내 */}
        <section
          aria-labelledby="sp-contact"
          data-slot="support-contact-card"
          className={CARD}
        >
          <h2 id="sp-contact" className="font-bold">
            {tx.gogaeksenteoAnnae}
          </h2>
          <SupportContact />
          <p className="text-sm break-keep text-muted">
            {tx.gogaeksenteoAnnaeText}
          </p>
        </section>
      </div>
    </Container>
  )
}

/** 질문마다 펼침(details — 자바스크립트 없이 열린다 · /faq와 같은 꼴) */
function FaqList({ rows }: { rows: Faq[] }) {
  return (
    <ul data-slot="faqs" className="flex flex-col gap-2">
      {rows.map((f) => (
        <li key={f.id}>
          <details className="group rounded-(--card-radius) border border-border bg-surface">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
              <span className="flex min-w-0 flex-col">
                <span className="text-xs text-muted">{f.category}</span>
                <span className="font-medium break-keep">{f.question}</span>
              </span>
              <ChevronDownIcon
                aria-hidden
                className="size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <p className="border-t border-separator px-4 py-3 text-sm leading-relaxed break-keep">
              {f.answer}
            </p>
          </details>
        </li>
      ))}
    </ul>
  )
}
