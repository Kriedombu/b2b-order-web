// U24 자주 묻는 질문(R33) — 분류 링크(?category= — 주소에 남는다) · 질문마다 펼침(details — 자바스크립트 없이 열린다) · 답이 없으면 문의로
import type { Metadata } from "next"
import Link from "next/link"
import { ChevronDownIcon } from "lucide-react"

import { type QueryRecord, hrefWith, one } from "@/components/kit/list-query"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { FAQ_STATES } from "@/components/support/states"
import { listFaqs } from "@/lib/api/server"
import { appFaqPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tx.jajuMutneunJilmun }

const PATH = "/faq"

export default async function Page(props: PageProps<"/faq">) {
  const sp = (await props.searchParams) as QueryRecord
  const state = reviewState(FAQ_STATES, one(sp.state))
  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={3} label={tx.jajuMutneunJilmuneul} />
  else {
    const faqs = state === "error" ? null : await listFaqs()
    if (!faqs?.ok)
      body = (
        <ErrorBlock
          title={tx.jajuMutneunJilmuneul2}
          text={tc.jamsiDwiDasiSidohae2}
          retryHref={hrefWith(PATH, sp, {})}
        />
      )
    else {
      const all = state === "empty" ? [] : faqs.data
      const categories = [...new Set(all.map((f) => f.category))]
      const category = categories.find((c) => c === one(sp.category))
      const rows = category ? all.filter((f) => f.category === category) : all
      body = all.length ? (
        <div className="flex flex-col gap-4">
          <nav aria-label={tx.jilmunKategori}>
            <ul className="flex flex-wrap gap-2">
              {[null, ...categories].map((c) => (
                <li key={c ?? "all"}>
                  <Link
                    href={hrefWith(PATH, sp, { category: c })}
                    aria-current={
                      (c ?? undefined) === category ? "true" : undefined
                    }
                    className="inline-flex min-h-10 items-center rounded-full border border-separator px-4 text-sm hover:bg-default aria-[current=true]:border-accent aria-[current=true]:font-semibold aria-[current=true]:text-accent-soft-foreground"
                  >
                    {c ?? tc.jeonche}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <ul data-slot="faqs" className="flex flex-col gap-2">
            {rows.map((f) => (
              <li key={f.id}>
                <details className="group rounded-(--card-radius) border border-border bg-surface">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 flex-col">
                      <span className="text-xs text-muted">{f.category}</span>
                      <span className="font-medium break-keep">
                        {f.question}
                      </span>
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
        </div>
      ) : (
        <EmptyBlock
          title={tx.jajuMutneunJilmuniAjik}
          text={tx.gunggeumhanJeomeunMunuiro}
          action={{ label: tc.munuihagi, href: "/my/inquiries/new" }}
        />
      )
    }
  }
  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[{ title: tc.hom, href: "/" }, { title: tx.jajuMutneunJilmun }]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">{tx.jajuMutneunJilmun}</h1>
      {body}
      <p className="text-sm">
        {tx.chatneunDapiEopseupnikka}{" "}
        <TextLink href="/my/inquiries/new">{tc.munuihagi}</TextLink>{" "}
        {tx.georaecheoGyejeongeuro}
      </p>
      {/* 운영 소식(출고 일정 · 입금 기한 바뀜 등)은 공지에 — 공지로 가는 길이 바닥글뿐이었다(W8 개선 처음-19 · 왕복-12) */}
      <p className="text-sm">
        {tx.chulgoIljeongUnyeong}{" "}
        <TextLink href="/notices">{tc.gongjisahang}</TextLink>
        {tx.eseoHwakinhasipsio}
      </p>
    </Container>
  )
}
