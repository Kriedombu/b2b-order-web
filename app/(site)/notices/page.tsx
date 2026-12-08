// U23 공지사항 목록(R33) — 고정 공지가 먼저, 그다음 최근 순 · 쪽(주소 ?page=). 누구나
import type { Metadata } from "next"
import Link from "next/link"
import { StatusBadge } from "@/components/kit/status-badge"
import { MARK_TONES } from "@/components/order/status-tones"

import {
  type QueryRecord,
  hrefWith,
  one,
  pageCountOf,
  pageOf,
} from "@/components/kit/list-query"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { PageLinks } from "@/components/kit/page-links"
import { kstDateTime } from "@/components/order/format"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { NOTICES_STATES } from "@/components/support/states"
import { listNotices } from "@/lib/api/server"
import { appNoticesPage as tx, common as tc } from "@/lib/copy/ko"

export const metadata: Metadata = { title: tc.gongjisahang }

const PATH = "/notices"
const SIZE = 10

export default async function Page(props: PageProps<"/notices">) {
  const sp = (await props.searchParams) as QueryRecord
  const state = reviewState(NOTICES_STATES, one(sp.state))
  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={3} label={tx.gongjireulBulreooneun} />
  else {
    let list =
      state === "error"
        ? null
        : await listNotices({ page: pageOf(sp), size: SIZE })
    if (list?.ok && !list.data.items.length && list.data.total > 0)
      list = await listNotices({ page: pageCountOf(list.data), size: SIZE })
    if (!list?.ok)
      body = (
        <ErrorBlock
          title={tx.gongjireulBulreooji}
          text={tc.jamsiDwiDasiSidohae2}
          retryHref={hrefWith(PATH, sp, {})}
        />
      )
    else {
      const rows = state === "empty" ? [] : list.data.items
      const { total, page, size } = list.data
      const from = (page - 1) * size + 1
      body = rows.length ? (
        <div className="flex flex-col gap-4">
          <ul
            data-slot="notices"
            className="divide-y divide-separator rounded-(--card-radius) border border-border bg-surface"
          >
            {rows.map((n) => (
              <li key={n.id}>
                <Link
                  href={`/notices/${n.id}`}
                  className="flex flex-col gap-1 px-4 py-3 hover:bg-default sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {n.pinned && (
                      <StatusBadge
                        status={tx.jungyo}
                        tone={MARK_TONES.pinned}
                        data-mark="pinned"
                      />
                    )}
                    <span className="font-medium break-keep">{n.title}</span>
                  </span>
                  <span className="shrink-0 text-sm text-muted tabular-nums">
                    {kstDateTime(n.publishedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <PageLinks
            path={PATH}
            sp={sp}
            page={page}
            pageCount={pageCountOf({ total, size })}
            summary={tx.geonJung(
              total,
              from,
              from + list.data.items.length - 1
            )}
          />
        </div>
      ) : (
        <EmptyBlock
          title={tx.gongjigaEopseupnida}
          text={tx.saeSosikiSaenggimyeon}
          action={{ label: tx.jajuMutneunJilmunBogi, href: "/faq" }}
        />
      )
    }
  }
  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[{ title: tc.hom, href: "/" }, { title: tc.gongjisahang }]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">{tc.gongjisahang}</h1>
      {body}
    </Container>
  )
}
