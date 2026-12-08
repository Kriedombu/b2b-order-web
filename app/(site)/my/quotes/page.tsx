// U09 견적 내역(마이페이지) — 내 견적(최근 순) · 상태 거르기(링크 — 주소에 남는다) · 쪽(R24 · R30 · A8)
// 상태 여섯: 견적 요청 · 견적서 발행(합계 · 유효기한) · 주문 전환 · 기한 만료(조회 때 계산) · 견적 거절 · 요청 취소(계약 1.10.0) ·
//   다시 보낸 견적서는 상태 옆 「2차」(계약 1.10.0 revision — 왕복-16)
// ?new=<id>: 견적함에서 막 요청한 견적 — 맨 위에 알림 + 그 줄에 「신규」(사용자 결정 2026-10-24). 견적서 상세는 단위 9(U10)
import type { Metadata } from "next"
import Link from "next/link"
import { Alert } from "@heroui/react"
import { StatusBadge } from "@/components/kit/status-badge"
import { MARK_TONES, QUOTE_TONES } from "@/components/order/status-tones"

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
import {
  QUOTE_STATUS_LABEL,
  kstDateTime,
  untilLabel,
} from "@/components/order/format"
import { won } from "@/components/product/format"
import { QUOTES_STATES } from "@/components/quotes/states"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe, listQuotes } from "@/lib/api/server"
import type { QuoteStatus, QuoteSummary } from "@/lib/api/types"
import { loginHref, PreApprovalBlock } from "@/components/my/guard"
import { cn } from "@/lib/utils"
import { appMyQuotesPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.gyeonjeokNaeyeok }

const PATH = "/my/quotes"
const SIZE = 10
const STATUSES = Object.keys(QUOTE_STATUS_LABEL) as QuoteStatus[]
export default async function Page(props: PageProps<"/my/quotes">) {
  const sp = (await props.searchParams) as QueryRecord
  const state = reviewState(QUOTES_STATES, one(sp.state))
  const status = STATUSES.find((s) => s === one(sp.status))
  const fresh = one(sp.new)
  const me = await getMe()

  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={3} label={tx.gyeonjeokNaeyeokeul} />
  else if (!me.ok)
    body = (
      <EmptyBlock
        title={tx.rogeuinhamyeonGyeonjeok}
        text={tx.gyeonjeokeunGeoraecheo}
        action={{
          label: tc.rogeuin,
          href: loginHref(hrefWith(PATH, sp, { page: one(sp.page) })),
        }}
      />
    )
  else if (me.data.status !== "approved")
    body = <PreApprovalBlock me={me.data} text={tc.georaecheoSeungini2} />
  else {
    let list =
      state === "error"
        ? null
        : await listQuotes({ status, page: pageOf(sp), size: SIZE })
    // 끝 쪽보다 큰 쪽 번호는 끝 쪽으로(응답의 쪽 크기로 센다 — 목록과 같은 규칙)
    if (list?.ok && !list.data.items.length && list.data.total > 0)
      list = await listQuotes({
        status,
        page: pageCountOf(list.data),
        size: SIZE,
      })
    if (!list?.ok)
      body = (
        <ErrorBlock
          title={tx.gyeonjeokNaeyeokeul2}
          text={tc.jamsiDwiDasiSidohae}
          retryHref={hrefWith(PATH, sp, {})}
        />
      )
    else {
      const rows = state === "empty" ? [] : list.data.items
      const { total, page, size } = list.data
      const from = (page - 1) * size + 1
      const to = from + list.data.items.length - 1
      body = (
        <div className="flex flex-col gap-4">
          {fresh && rows.some((q) => q.id === fresh) && (
            <Alert status="success" data-slot="quote-sent">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>{tx.gyeonjeokeul}</Alert.Title>
                <Alert.Description>{tx.damdangjaga}</Alert.Description>
              </Alert.Content>
            </Alert>
          )}
          <StatusLinks sp={sp} status={status} />
          <ResponsiveTable
            label={tc.gyeonjeokNaeyeok}
            breakpoint="lg"
            rows={rows}
            getKey={(q) => q.id}
            columns={columns(fresh)}
            empty={
              <EmptyBlock
                title={
                  status
                    ? tx.gyeonjeokiEopseupnida(QUOTE_STATUS_LABEL[status])
                    : tx.ajikYocheonghanGyeonjeoki
                }
                text={
                  me.data.permissions.quote
                    ? tx.sangpumeulGyeonjeokhame
                    : tx.iDeunggeupeunGyeonjeok
                }
                action={
                  status
                    ? { label: tx.jeoncheBogi, href: PATH }
                    : me.data.permissions.quote
                      ? { label: tx.gyeonjeokhameuro, href: "/quote-basket" }
                      : undefined
                }
              />
            }
          />
          {rows.length > 0 && (
            <PageLinks
              path={PATH}
              sp={sp}
              page={page}
              pageCount={pageCountOf({ total, size })}
              summary={tx.geonJung(total, from, to)}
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
          { title: tc.gyeonjeokNaeyeok },
        ]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">{tc.gyeonjeokNaeyeok}</h1>
      {body}
    </Container>
  )
}

/** 상태 거르기 — 링크(자바스크립트 없이 · 새로고침 · 공유에 남는다). 고른 것은 aria-current */
function StatusLinks({
  sp,
  status,
}: {
  sp: QueryRecord
  status: QuoteStatus | undefined
}) {
  const items: [QuoteStatus | null, string][] = [
    [null, tc.jeonche],
    ...STATUSES.map((s): [QuoteStatus, string] => [s, QUOTE_STATUS_LABEL[s]]),
  ]
  return (
    <nav aria-label={tx.gyeonjeokSangtae}>
      <ul className="flex flex-wrap gap-2">
        {items.map(([s, label]) => (
          <li key={label}>
            <Link
              href={hrefWith(PATH, sp, { status: s, new: null })}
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

function columns(fresh: string | undefined): TableColumn<QuoteSummary>[] {
  return [
    {
      key: "number",
      header: tx.gyeonjeokbeonho,
      isRowHeader: true,
      cell: (q) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <TextLink href={`/my/quotes/${q.id}`} className="tabular-nums">
            {q.number}
          </TextLink>
          {q.id === fresh && (
            <StatusBadge
              status={tx.singyu}
              tone={MARK_TONES.fresh}
              data-mark="new"
            />
          )}
        </span>
      ),
    },
    {
      key: "at",
      header: tx.yocheong,
      cell: (q) => kstDateTime(q.requestedAt),
    },
    {
      key: "items",
      header: tc.pummok,
      cell: (q) => (
        <span className="break-keep">
          {q.firstLineName}
          {q.lineCount > 1 ? tx.oeGae(q.lineCount - 1) : ""}
        </span>
      ),
    },
    {
      key: "status",
      header: tc.sangtae,
      cell: (q) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          <StatusBadge
            status={QUOTE_STATUS_LABEL[q.status]}
            tone={QUOTE_TONES[q.status]}
            data-mark={`status-${q.status}`}
          />
          {q.revision >= 2 && (
            <span data-slot="quote-revision" className="text-xs text-muted">
              {q.revision}
              {tx.cha}
            </span>
          )}
        </span>
      ),
    },
    {
      key: "total",
      header: tx.gyeonjeokHapgye,
      align: "end",
      cell: (q) => (
        <span className={cn("tabular-nums", q.total == null && "text-muted")}>
          {q.total != null
            ? won(q.total)
            : q.status === "requested"
              ? tx.gyeonjeokDaegi
              : tc.eopeum}
        </span>
      ),
    },
    {
      key: "until",
      header: tx.yuhyogihan,
      cell: (q) =>
        q.validUntil ? (
          <span className={cn(q.status === "expired" && "text-muted")}>
            {untilLabel(q.validUntil)}
            {tx.kkaji}
          </span>
        ) : (
          <span className="text-muted">{tx.ajikEopeum}</span>
        ),
    },
  ]
}
