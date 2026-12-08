// U11 주문 내역(마이페이지) — 내 주문(최근 순) · 상태 거르기(링크) · 기간(날짜 두 칸 — 자바스크립트 없이도 보내지는 GET 폼) · 쪽 ·
// 줄마다 재주문(A14 — 결과는 목록 위 알림 자리) (R28 · R29 · R30 · 권고 채택 2026-10-24). 기간은 한국 날짜(A40) ·
// 찾기(계약 1.10.0 listOrders q · 단골-06 — 주문번호 · 품목 이름 · 품번 · GET 폼이라 주소에 남고 상태 · 기간 링크가 지닌다 · 50자까지)
import type { Metadata } from "next"
import Link from "next/link"
import { Button, Input, Label } from "@heroui/react"
import { StatusBadge } from "@/components/kit/status-badge"
import { ORDER_TONES } from "@/components/order/status-tones"

import {
  CommandResultProvider,
  CommandResultSlot,
} from "@/components/command/command-result"
import {
  type QueryRecord,
  hrefWith,
  keepFor,
  one,
  pageCountOf,
  pageOf,
} from "@/components/kit/list-query"
import { NarrowFold } from "@/components/kit/narrow-fold"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { PageLinks } from "@/components/kit/page-links"
import {
  ResponsiveTable,
  type TableColumn,
} from "@/components/kit/responsive-table"
import { SearchForm } from "@/components/kit/search-form"
import {
  ORDER_STATUS_LABEL,
  orderStatusLabel,
  PAY_METHOD_LABEL,
  PAY_STATUS_LABEL,
  kstDateTime,
} from "@/components/order/format"
import { ReorderButton } from "@/components/orders/order-actions"
import { ORDERS_STATES } from "@/components/orders/states"
import { won } from "@/components/product/format"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe, listOrders } from "@/lib/api/server"
import { cspNonce } from "@/lib/nonce"
import { loginHref, PreApprovalBlock } from "@/components/my/guard"
import type { OrderStatus, OrderSummary } from "@/lib/api/types"
import { appMyOrdersPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.jumunNaeyeok }

const PATH = "/my/orders"
const SIZE = 10
const STATUSES = Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]
const isDay = (v: string | undefined) =>
  v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
    ? v
    : undefined

export default async function Page(props: PageProps<"/my/orders">) {
  const sp = (await props.searchParams) as QueryRecord
  const state = reviewState(ORDERS_STATES, one(sp.state))
  const status = STATUSES.find((s) => s === one(sp.status))
  const from = isDay(one(sp.from))
  const to = isDay(one(sp.to))
  const q = one(sp.q)?.trim().slice(0, 50) || undefined
  // 시작일이 종료일보다 늦으면 조회하지 않고 안내(W8 개선 단골-07 — 전에는 「조건에 맞는 주문이 없어요」만)
  const reversed = !!(from && to && from > to)
  const me = await getMe()
  // 좁은 폭 접기 칸의 인라인 스크립트에 붙일 CSP nonce(1.10.0 후속 C2)
  const nonce = await cspNonce()

  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={3} label={tx.jumunNaeyeokeulBulreooneun} />
  else if (!me.ok)
    body = (
      <EmptyBlock
        title={tx.rogeuinhamyeonJumun}
        text={tc.jumuneunGeoraecheo}
        action={{
          label: tc.rogeuin,
          href: loginHref(hrefWith(PATH, sp, { page: one(sp.page) })),
        }}
      />
    )
  else if (me.data.status !== "approved")
    body = <PreApprovalBlock me={me.data} text={tc.georaecheoSeungini} />
  else if (reversed)
    body = (
      <div className="flex flex-col gap-4">
        <StatusLinks sp={sp} status={status} />
        <PeriodForm sp={sp} q={q} from={from} to={to} reversed nonce={nonce} />
      </div>
    )
  else {
    const query = { q, status, from, to, size: SIZE }
    let list =
      state === "error"
        ? null
        : await listOrders({ ...query, page: pageOf(sp) })
    if (list?.ok && !list.data.items.length && list.data.total > 0)
      list = await listOrders({ ...query, page: pageCountOf(list.data) })
    if (!list?.ok)
      body = (
        <ErrorBlock
          title={tx.jumunNaeyeokeulBulreooji}
          text={tx.giganeulHwakinhageonaJamsi}
          retryHref={hrefWith(PATH, sp, {})}
        />
      )
    else {
      const rows = state === "empty" ? [] : list.data.items
      const { total, page, size } = list.data
      const first = (page - 1) * size + 1
      const last = first + list.data.items.length - 1
      const filtered = !!(status || from || to)
      const empty = q
        ? {
            title: tx.chatneunJumuniEopseupnida,
            text: tx.jumunbeonhoPummokIreum,
            action: {
              label: tx.geomsaekeoJiugi,
              href: hrefWith(PATH, sp, { q: null }),
            },
          }
        : filtered
          ? {
              title: tx.jogeoneMatneunJumuni,
              text: tx.sangtaenaGiganeulBakkwo,
              action: { label: tx.pilteoChogihwa, href: PATH },
            }
          : {
              title: tx.ajikJumuniEopseupnida,
              text: tx.sangpumeulJangbagunieDama,
              action: { label: tc.sangpumBoreoGagi, href: "/products" },
            }
      body = (
        <CommandResultProvider>
          <div className="flex flex-col gap-4">
            <StatusLinks sp={sp} status={status} />
            <PeriodForm sp={sp} q={q} from={from} to={to} nonce={nonce} />
            <CommandResultSlot />
            <ResponsiveTable
              label={tc.jumunNaeyeok}
              breakpoint="lg"
              rows={rows}
              getKey={(o) => o.id}
              columns={COLUMNS}
              empty={
                <EmptyBlock
                  title={empty.title}
                  text={empty.text}
                  action={empty.action}
                />
              }
            />
            {rows.length > 0 && (
              <PageLinks
                path={PATH}
                sp={sp}
                page={page}
                pageCount={pageCountOf({ total, size })}
                summary={tx.geonJung(total, first, last)}
              />
            )}
          </div>
        </CommandResultProvider>
      )
    }
  }

  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[
          { title: tc.hom, href: "/" },
          { title: tc.maipeiji, href: "/my" },
          { title: tc.jumunNaeyeok },
        ]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">{tc.jumunNaeyeok}</h1>
      {body}
    </Container>
  )
}

/** 주문 찾기(계약 1.10.0 q · 단골-06) — GET 폼(새 찾기는 첫 페이지부터 · 상태 · 기간은 함께 보낸다) */
function OrderSearch({ sp, q }: { sp: QueryRecord; q: string | undefined }) {
  return (
    <SearchForm
      action={PATH}
      label={tx.jumunChatgi}
      placeholder={tx.jumunbeonhoPummokIreum2}
      defaultValue={q}
      keep={keepFor(sp, "q")}
      className="max-w-xl"
    />
  )
}

/** 상태 거르기 — 링크(자바스크립트 없이 · 새로고침 · 공유에 남는다). 고른 것은 aria-current */
function StatusLinks({
  sp,
  status,
}: {
  sp: QueryRecord
  status: OrderStatus | undefined
}) {
  const items: [OrderStatus | null, string][] = [
    [null, tc.jeonche],
    ...STATUSES.map((s): [OrderStatus, string] => [s, ORDER_STATUS_LABEL[s]]),
  ]
  return (
    <nav aria-label={tx.jumunSangtae}>
      <ul className="flex flex-wrap gap-2">
        {items.map(([s, label]) => (
          <li key={label}>
            <Link
              href={hrefWith(PATH, sp, { status: s })}
              aria-current={(s ?? undefined) === status ? "true" : undefined}
              className="inline-flex min-h-10 items-center rounded-full border border-separator px-4 text-sm hover:bg-default aria-[current=true]:border-accent aria-[current=true]:font-semibold aria-[current=true]:text-accent-soft-foreground"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** 찾기 · 기간 — 찾기 칸(OrderSearch) + 날짜 두 칸(GET 폼 — 주소에 남는다). 다른 조건은 숨은 칸으로 함께 보낸다.
 *  좁은 폭(md 아래)은 접는다 — 폰 첫 화면을 상태 · 기간이 차지해 첫 주문이 반쯤만 보였다(W8 개선 단골-19 · 찾기 칸도 같은 접힘 안 — 1.10.0). 찾기 · 기간이 걸렸으면 펼친 채.
 *  넓은 폭은 늘 펼침(components/kit/narrow-fold.tsx) */
function PeriodForm({
  sp,
  q,
  from,
  to,
  reversed = false,
  nonce,
}: {
  sp: QueryRecord
  q: string | undefined
  from: string | undefined
  to: string | undefined
  /** 시작일 > 종료일(단골-07) — 두 칸에 aria-invalid · 안내 */
  reversed?: boolean
  /** 요청의 CSP nonce — NarrowFold 인라인 스크립트 */
  nonce?: string
}) {
  const keep = keepFor(sp, "from")
  delete keep.to
  const error = reversed ? "orders-period-error" : undefined
  return (
    <NarrowFold
      nonce={nonce}
      defaultOpen={!!(q || from || to)}
      summary={
        <>
          {tx.chatgiGigan}
          {q && <span className="text-muted">· 「{q}」</span>}
          {(from || to) && (
            <span className="text-muted tabular-nums">
              · {from ?? ""} ~ {to ?? ""}
            </span>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-3 pt-3 md:pt-0">
        <OrderSearch sp={sp} q={q} />
        <form
          action={PATH}
          method="get"
          aria-label={tx.jumunGigan}
          className="flex flex-wrap items-end gap-3"
        >
          {Object.entries(keep).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <div className="flex flex-col gap-1">
            <Label htmlFor="orders-from">{tx.sijakil}</Label>
            <Input
              id="orders-from"
              type="date"
              name="from"
              defaultValue={from}
              aria-invalid={reversed || undefined}
              aria-describedby={error}
              className="text-base"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="orders-to">{tx.jongryoil}</Label>
            <Input
              id="orders-to"
              type="date"
              name="to"
              defaultValue={to}
              aria-invalid={reversed || undefined}
              aria-describedby={error}
              className="text-base"
            />
          </div>
          <Button type="submit" variant="outline">
            {tx.giganJeokyong}
          </Button>
          {(from || to) && (
            <TextLink
              href={hrefWith(PATH, sp, { from: null, to: null })}
              className="inline-flex min-h-10 items-center"
            >
              {tx.giganChogihwa}
            </TextLink>
          )}
          {reversed && (
            <p
              id={error}
              role="alert"
              data-slot="period-error"
              className="basis-full text-sm font-semibold text-danger-soft-foreground"
            >
              {tx.sijakiliJongryoilboda}
            </p>
          )}
        </form>
      </div>
    </NarrowFold>
  )
}

const COLUMNS: TableColumn<OrderSummary>[] = [
  {
    key: "number",
    header: tc.jumunbeonho,
    isRowHeader: true,
    cell: (o) => (
      <TextLink href={`/my/orders/${o.id}`} className="tabular-nums">
        {o.number}
      </TextLink>
    ),
  },
  { key: "at", header: tc.jumun, cell: (o) => kstDateTime(o.placedAt) },
  {
    key: "items",
    header: tc.sangpum,
    // 견적에서 온 주문(계약 1.11.0 OrderSummary.quoteId · 9) — 품목 아래 「견적 주문」 링크(번호 없이 → 견적 상세 · 취소돼도 남는다)
    cell: (o) => (
      <span className="flex flex-col items-start gap-0.5">
        <span className="break-keep">
          {o.firstLineName}
          {o.lineCount > 1 ? tx.oeGae(o.lineCount - 1) : ""}
        </span>
        {o.quoteId && (
          <TextLink
            href={`/my/quotes/${encodeURIComponent(o.quoteId)}`}
            aria-label={tx.gyeonjeokJumunLabel(o.number)}
            data-slot="order-quote"
          >
            {tx.gyeonjeokJumun}
          </TextLink>
        )}
      </span>
    ),
  },
  {
    key: "total",
    header: tc.geumaek,
    align: "end",
    cell: (o) => <span className="tabular-nums">{won(o.total)}</span>,
  },
  {
    key: "pay",
    header: tc.gyeolje,
    cell: (o) =>
      `${PAY_METHOD_LABEL[o.payment.method]} · ${PAY_STATUS_LABEL[o.payment.status]}`,
  },
  {
    key: "status",
    header: tc.sangtae,
    cell: (o) => (
      <StatusBadge
        status={orderStatusLabel(o.status, o.payment.method)}
        tone={ORDER_TONES[o.status]}
        data-mark={`status-${o.status}`}
      />
    ),
  },
  {
    key: "reorder",
    header: <span className="sr-only">{tx.jaejumun}</span>,
    bareInList: true,
    cell: (o) =>
      o.status === "awaiting_payment" ? null : (
        <ReorderButton order={o} size="sm" />
      ),
  },
]
