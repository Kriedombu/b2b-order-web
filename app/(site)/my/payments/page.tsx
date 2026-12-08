// U14 결제 내역(마이페이지 — R26 · R30) — 주문마다 결제 수단 · 결제 상태(대기 · 완료 · 실패 · 취소 · 환불 대기 · 환불 완료 — A39) · 금액 · 시각 · 쪽
import type { Metadata } from "next"
import { StatusBadge } from "@/components/kit/status-badge"
import { PAYMENT_TONES } from "@/components/order/status-tones"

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
import { myGate } from "@/components/my/guard"
import { PAYMENTS_STATES } from "@/components/my/states"
import {
  PAY_METHOD_LABEL,
  PAY_STATUS_LABEL,
  kstDateTime,
} from "@/components/order/format"
import { won } from "@/components/product/format"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe, listPayments } from "@/lib/api/server"
import type { PaymentRecord } from "@/lib/api/types"
import { appMyPaymentsPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.gyeoljeNaeyeok }

const PATH = "/my/payments"
const SIZE = 10
export default async function Page(props: PageProps<"/my/payments">) {
  const sp = (await props.searchParams) as QueryRecord
  const state = reviewState(PAYMENTS_STATES, one(sp.state))
  const me = await getMe()
  const gate =
    state === "loading"
      ? null
      : myGate(me, tx.gyeoljeNaeyeokeul, "/my/payments")

  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={3} label={tx.gyeoljeNaeyeokeul2} />
  else if (gate) body = gate
  else {
    let list =
      state === "error"
        ? null
        : await listPayments({ page: pageOf(sp), size: SIZE })
    if (list?.ok && !list.data.items.length && list.data.total > 0)
      list = await listPayments({ page: pageCountOf(list.data), size: SIZE })
    if (!list?.ok)
      body = (
        <ErrorBlock
          title={tx.gyeoljeNaeyeokeulBulreooji}
          text={tc.jamsiDwiDasiSidohae}
          retryHref={hrefWith(PATH, sp, {})}
        />
      )
    else {
      const rows = state === "empty" ? [] : list.data.items
      const { total, page, size } = list.data
      const from = (page - 1) * size + 1
      body = (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">{tx.mutongjangIpgeumeun}</p>
          <ResponsiveTable
            label={tc.gyeoljeNaeyeok}
            rows={rows}
            getKey={(p) => `${p.orderId}-${p.status}`}
            columns={COLUMNS}
            empty={
              <EmptyBlock
                title={tx.ajikGyeoljegaEopseupnida}
                text={tx.jumunhamyeonGyeolje}
                action={{ label: tc.sangpumBoreoGagi, href: "/products" }}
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
          { title: tc.gyeoljeNaeyeok },
        ]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">{tc.gyeoljeNaeyeok}</h1>
      {body}
    </Container>
  )
}

const COLUMNS: TableColumn<PaymentRecord>[] = [
  {
    key: "order",
    header: tc.jumunbeonho,
    isRowHeader: true,
    cell: (p) => (
      <TextLink href={`/my/orders/${p.orderId}`} className="tabular-nums">
        {p.orderNumber}
      </TextLink>
    ),
  },
  { key: "at", header: tx.ilsi, cell: (p) => kstDateTime(p.at) },
  {
    key: "method",
    header: tc.gyeoljeSudan,
    cell: (p) => PAY_METHOD_LABEL[p.method],
  },
  {
    key: "status",
    header: tc.sangtae,
    cell: (p) => (
      <StatusBadge
        status={PAY_STATUS_LABEL[p.status]}
        tone={PAYMENT_TONES[p.status]}
        data-mark={`pay-${p.status}`}
      />
    ),
  },
  {
    key: "amount",
    header: tc.geumaek,
    align: "end",
    cell: (p) => <span className="tabular-nums">{won(p.amount)}</span>,
  },
]
