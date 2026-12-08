// U25 내 문의(마이페이지 — R33 · A23) — 최근 순 · 답변 대기 / 답변 완료 · 붙인 상품 · 주문 표시 · 쪽 · 문의하기. 승인 대기 계정도 쓴다
import type { Metadata } from "next"
import { StatusBadge } from "@/components/kit/status-badge"
import { INQUIRY_TONES } from "@/components/order/status-tones"

import {
  type QueryRecord,
  hrefWith,
  one,
  pageCountOf,
  pageOf,
} from "@/components/kit/list-query"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { PageLinks } from "@/components/kit/page-links"
import {
  ResponsiveTable,
  type TableColumn,
} from "@/components/kit/responsive-table"
import { loginHref } from "@/components/my/guard"
import { kstDateTime } from "@/components/order/format"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { INQUIRIES_STATES } from "@/components/support/states"
import { getMe, listInquiries } from "@/lib/api/server"
import type { Inquiry } from "@/lib/api/types"
import { appMyInquiriesPage as tx, common as tc } from "@/lib/copy/ko"
import { ButtonLink } from "@/components/kit/button-link"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.naeMunui }

const PATH = "/my/inquiries"
const SIZE = 10

export default async function Page(props: PageProps<"/my/inquiries">) {
  const sp = (await props.searchParams) as QueryRecord
  const state = reviewState(INQUIRIES_STATES, one(sp.state))
  const me = await getMe()
  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={3} label={tx.munuireulBulreooneun} />
  else if (!me.ok)
    body = (
      <EmptyBlock
        title={tx.rogeuinhamyeonMunuireul}
        text={tx.munuineunGeoraecheo}
        action={{
          label: tc.rogeuin,
          href: loginHref(hrefWith(PATH, sp, { page: one(sp.page) })),
        }}
      />
    )
  else {
    let list =
      state === "error"
        ? null
        : await listInquiries({ page: pageOf(sp), size: SIZE })
    if (list?.ok && !list.data.items.length && list.data.total > 0)
      list = await listInquiries({ page: pageCountOf(list.data), size: SIZE })
    if (!list?.ok)
      body = (
        <ErrorBlock
          title={tx.munuireulBulreooji}
          text={tc.jamsiDwiDasiSidohae2}
          retryHref={hrefWith(PATH, sp, {})}
        />
      )
    else {
      const rows = state === "empty" ? [] : list.data.items
      const { total, page, size } = list.data
      const from = (page - 1) * size + 1
      body = (
        <div className="flex flex-col gap-4">
          <ResponsiveTable
            label={tc.naeMunui}
            rows={rows}
            getKey={(q) => q.id}
            columns={COLUMNS}
            empty={
              <EmptyBlock
                title={tx.munuiNaeyeokiEopseupnida}
                text={tx.sangpumJumunGaipe}
                action={{ label: tc.munuihagi, href: "/my/inquiries/new" }}
              />
            }
          />
          {rows.length > 0 && (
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
          )}
        </div>
      )
    }
  }
  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[
          { title: tc.hom, href: "/" },
          { title: tc.maipeiji, href: "/my" },
          { title: tc.naeMunui },
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold md:text-3xl">{tc.naeMunui}</h1>
        {me.ok && (
          <ButtonLink href="/my/inquiries/new" size="lg">
            {tc.munuihagi}
          </ButtonLink>
        )}
      </div>
      {body}
    </Container>
  )
}

const COLUMNS: TableColumn<Inquiry>[] = [
  {
    key: "subject",
    header: tx.jemok,
    isRowHeader: true,
    cell: (q) => (
      <TextLink href={`/my/inquiries/${q.id}`} className="break-keep">
        {q.subject}
      </TextLink>
    ),
  },
  {
    key: "about",
    header: tx.gwanryeonHangmok,
    cell: (q) =>
      q.orderId ? (
        tc.jumun
      ) : q.productId ? (
        tc.sangpum
      ) : (
        <span className="text-muted">{tc.eopeum}</span>
      ),
  },
  { key: "at", header: tx.jakseongil, cell: (q) => kstDateTime(q.createdAt) },
  {
    key: "status",
    header: tc.sangtae,
    cell: (q) => (
      <StatusBadge
        status={q.status === "answered" ? tx.dapbyeonWanryo : tx.dapbyeonDaegi}
        tone={INQUIRY_TONES[q.status === "answered" ? "answered" : "waiting"]}
        data-mark={`inquiry-${q.status}`}
      />
    ),
  },
]
