// U10 견적서 상세 — 요청 품목 · 수량 · 견적 단가 · 지금 공급가(비교 — 해석) · 합계 · 유효기한 · 메모(R24 · R25 · A8)
// 상태 넷: 요청됨(견적서를 기다림) · 견적서 도착(주문으로 전환 → /checkout?quote= — A9 · W2 결정 2026-10-24) ·
//          전환됨(그 주문으로) · 유효기한 지남(다시 요청). 인쇄는 같은 화면을 브라우저 인쇄로(A34 — 단추 · 사이트 틀은 인쇄에서 빠진다)
// 계약 1.10.0(UW-22): 견적 거절(사유) · 요청 취소(거래처가 거둠 — 「요청 거두기」는 견적 요청 상태만) · 담당자 답 · 차수(2차부터 「지난 견적서보다 ○원」) ·
//   전환한 주문이 취소되면 견적서 발행으로 돌아와 유효기한 안이면 같은 견적으로 다시 주문(결정 ⑧)
// 계약 1.11.0(UW-23): 같은 품목으로 다시 요청(거절 · 거둠 · 기한 지남 — canRequote · components/quotes/requote-quote.tsx) · 머리에 이전 · 다시 요청한 견적 링크 ·
//   견적서 기록(offers — 판이 둘 이상일 때만: 한 판이면 그 판이 화면의 견적서 그대로라 기록이 더할 것이 없다 · 지난 판은 「이 단가로는 주문할 수 없습니다」)
// 품목마다 지금 주문할 수 있는지(계약 v0.6 notice — 재고 모자람 · 판매 중지)를 품목 아래에 적고, 그런 품목이 있는 견적서는 전환 단추 대신
//   이유 + 문의(W2 판정 2회차 5번 — 견적서가 와도 주문에서 막혀 할 수 있는 일이 없었다 · 재고 없이 주문(백오더)은 원문에 없어 범위 밖)
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Alert } from "@heroui/react"
import { StatusBadge } from "@/components/kit/status-badge"
import { QUOTE_TONES } from "@/components/order/status-tones"

import {
  CommandResultProvider,
  CommandResultSlot,
} from "@/components/command/command-result"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { PrintButton } from "@/components/kit/print-button"
import { PrintParties } from "@/components/kit/print-parties"
import {
  ResponsiveTable,
  type TableColumn,
} from "@/components/kit/responsive-table"
import {
  QUOTE_STATUS_LABEL,
  kstDateTime,
  untilLabel,
} from "@/components/order/format"
import { packLabel, won } from "@/components/product/format"
import { RequoteQuote } from "@/components/quotes/requote-quote"
import { QUOTE_DETAIL_STATES } from "@/components/quotes/states"
import { WithdrawQuoteButton } from "@/components/quotes/withdraw-quote"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe, getQuote, getSettings, reviewClock } from "@/lib/api/server"
import type { QuoteDetail } from "@/lib/api/types"
import { loginHref, PreApprovalBlock } from "@/components/my/guard"
import { REVIEW_MODE } from "@/components/review/mode"
import { StaffActions } from "@/components/review/staff-actions"
import { quoteStaff } from "@/components/review/staff-plans"
import { cn } from "@/lib/utils"
import { appMyQuotesIdPage as tx, common as tc } from "@/lib/copy/ko"
import { ButtonLink } from "@/components/kit/button-link"
import { TextLink, textLinkColor } from "@/components/kit/text-link"

type Line = QuoteDetail["lines"][number]

export async function generateMetadata(
  props: PageProps<"/my/quotes/[id]">
): Promise<Metadata> {
  const r = await getQuote((await props.params).id)
  return { title: r.ok ? tx.gyeonjeok(r.data.number) : tx.gyeonjeok2 }
}

export default async function Page(props: PageProps<"/my/quotes/[id]">) {
  const [{ id }, sp] = await Promise.all([props.params, props.searchParams])
  const state = reviewState(QUOTE_DETAIL_STATES, sp.state)
  const wrap = (body: React.ReactNode, number?: string) => (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <div data-print-hide>
        <PageCrumbs
          items={[
            { title: tc.hom, href: "/" },
            { title: tc.maipeiji, href: "/my" },
            { title: tc.gyeonjeokNaeyeok, href: "/my/quotes" },
            { title: number ?? tx.gyeonjeok2 },
          ]}
        />
      </div>
      {body}
    </Container>
  )
  if (state === "loading")
    return wrap(<LoadingCards count={1} label={tx.gyeonjeokeulBulreooneun} />)

  const [me, quote] = await Promise.all([getMe(), getQuote(id)])
  if (!me.ok)
    return wrap(
      <EmptyBlock
        title={tx.rogeuinhamyeonGyeonjeokeul}
        text={tx.gyeonjeokeunGeoraecheo}
        action={{ label: tc.rogeuin, href: loginHref(`/my/quotes/${id}`) }}
      />
    )
  if (me.data.status !== "approved")
    return wrap(<PreApprovalBlock me={me.data} text={tc.georaecheoSeungini2} />)
  if (state === "error" || (!quote.ok && quote.status !== 404))
    return wrap(
      <ErrorBlock
        title={tx.gyeonjeokeulBulreooji}
        text={tc.jamsiDwiDasiSidohae}
        retryHref={`/my/quotes/${id}`}
      />
    )
  if (!quote.ok) notFound()
  const q = quote.data
  // 검토 모드 — 담당자 동작(견적서 보내기 · W2 F8)
  const staff = REVIEW_MODE
    ? await (async () => {
        const [clock, settings] = await Promise.all([
          reviewClock(),
          getSettings(),
        ])
        return quoteStaff(
          q,
          clock.now,
          settings.ok ? settings.data.quoteValidDays : undefined
        )
      })()
    : []

  return wrap(
    <CommandResultProvider>
      <PrintParties
        title={tx.gyeonjeokseo}
        number={q.number}
        buyer={me.data.company}
      />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tabular-nums md:text-3xl">
              {tx.gyeonjeok3}
              {q.number}
            </h1>
            <StatusBadge
              status={QUOTE_STATUS_LABEL[q.status]}
              tone={QUOTE_TONES[q.status]}
              data-mark={`status-${q.status}`}
            />
          </div>
          <p className="text-sm text-muted">
            {tx.yocheong}
            {kstDateTime(q.requestedAt)}
            {q.offeredAt && tx.gyeonjeokseoBalhaeng(kstDateTime(q.offeredAt))}
            {q.revision >= 2 && (
              <span data-slot="quote-revision">
                {" "}
                · {q.revision}
                {tx.chaGyeonjeokseo}
              </span>
            )}
            {q.validUntil && tx.yuhyogihanKkaji(untilLabel(q.validUntil))}
          </p>
          <QuoteChain quote={q} />
        </div>
        <div data-print-hide className="flex flex-wrap gap-3">
          {q.canConvert && (
            <ButtonLink
              href={`/checkout?quote=${encodeURIComponent(q.id)}`}
              data-slot="convert"
              size="lg"
            >
              {tx.jumuneuroJeonhwan}
            </ButtonLink>
          )}
          {q.status === "requested" && <WithdrawQuoteButton quote={q} />}
          {q.totals && <PrintButton label={tx.gyeonjeokseoInswae} />}
        </div>
      </div>
      <div data-print-hide className="contents">
        <CommandResultSlot />
      </div>

      {/* 상태 안내 · 요청 메모는 화면에서만(처음-17 — 인쇄물에 내부 문구 · 메모를 싣지 않는다) */}
      <div data-print-hide className="contents">
        <StatusNote quote={q} />
      </div>

      <section aria-labelledby="qd-lines" className="flex flex-col gap-3">
        <h2 id="qd-lines" className="text-lg font-bold">
          {tx.pummok}
          {q.lines.length}
          {tc.gae}
        </h2>
        <ResponsiveTable
          label={tx.gyeonjeokPummok}
          rows={q.lines}
          getKey={(l) => l.productId}
          columns={columns(q)}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section
          aria-labelledby="qd-memo"
          data-print-hide
          className="flex flex-col gap-2 rounded-(--card-radius) border border-border bg-surface p-5"
        >
          <h2 id="qd-memo" className="font-bold">
            {tx.yocheongMemo}
          </h2>
          <p className="text-sm break-keep whitespace-pre-line">
            {q.memo ?? tx.memoEopeum}
          </p>
        </section>
        {q.reply && (
          <section
            aria-labelledby="qd-reply"
            data-slot="quote-reply"
            className="flex flex-col gap-2 rounded-(--card-radius) border border-border bg-surface p-5 md:order-last md:col-span-2"
          >
            <h2 id="qd-reply" className="font-bold">
              {tx.damdangjaDap}
            </h2>
            <p className="text-sm break-keep whitespace-pre-line">{q.reply}</p>
          </section>
        )}
        {q.totals ? (
          <dl
            data-slot="quote-totals"
            className="grid grid-cols-2 gap-y-2 rounded-(--card-radius) border border-border bg-surface p-5 text-sm"
          >
            <dt className="text-muted">{tc.gonggeupgaHapgye}</dt>
            <dd className="text-right tabular-nums">
              {won(q.totals.subtotal)}
            </dd>
            <dt className="text-muted">{tc.bugase10}</dt>
            <dd className="text-right tabular-nums">{won(q.totals.vat)}</dd>
            <dt className="text-muted">{tc.baesongbi}</dt>
            <dd className="text-right tabular-nums">
              {won(q.totals.shipping)}
            </dd>
            <dt className="border-t border-separator pt-2 font-semibold">
              {tx.gyeonjeokHapgye}
            </dt>
            <dd
              data-slot="quote-total"
              className="border-t border-separator pt-2 text-right text-lg font-bold tabular-nums"
            >
              {won(q.totals.total)}
            </dd>
            {q.previousTotal != null && (
              <PreviousTotal now={q.totals.total} before={q.previousTotal} />
            )}
          </dl>
        ) : q.status === "requested" ? (
          <p className="self-start rounded-(--card-radius) border border-dashed border-separator p-5 text-sm text-muted">
            {tx.gyeonjeokseogaOmyeon}
          </p>
        ) : null}
      </div>
      {q.offers.length >= 2 && <OfferHistory quote={q} />}
      {staff.length > 0 && (
        <div data-print-hide>
          <StaffActions title={tc.damdangjaDongjak} actions={staff} />
        </div>
      )}
      <p data-print-hide className="text-sm">
        <TextLink href="/my/quotes">{tx.gyeonjeokNaeyeokeuro}</TextLink>
      </p>
    </CommandResultProvider>,
    q.number
  )
}

/** 다시 보낸 견적서(2차부터 — 계약 1.10.0 왕복-16): 지난 견적서 합계 + 얼마나 바뀌었는지 */
function PreviousTotal({ now, before }: { now: number; before: number }) {
  const diff = now - before
  return (
    <>
      <dt className="text-muted">{tx.jinanGyeonjeokseoHapgye}</dt>
      <dd
        data-slot="quote-previous-total"
        className="text-right text-muted tabular-nums"
      >
        {won(before)}
      </dd>
      <dd
        data-slot="quote-diff"
        className={cn(
          "col-span-2 text-right font-semibold",
          diff < 0 ? "text-success-soft-foreground" : "text-muted"
        )}
      >
        {diff === 0
          ? tx.jinanGyeonjeokseowa
          : tx.jinanGyeonjeokseoboda(
              won(Math.abs(diff)),
              diff < 0 ? tx.naeryeogatseupnida : tx.ollagatseupnida
            )}
      </dd>
    </>
  )
}

/** 다시 요청으로 이어진 견적(계약 1.11.0 previousQuote · nextQuote) — 머리 아래 한 줄씩 */
function QuoteChain({ quote: q }: { quote: QuoteDetail }) {
  if (!q.previousQuote && !q.nextQuote) return null
  const link = (
    ref: NonNullable<QuoteDetail["previousQuote"]>,
    lead: string,
    slot: string
  ) => (
    <li>
      {lead}
      <TextLink
        href={`/my/quotes/${encodeURIComponent(ref.id)}`}
        data-slot={slot}
        className="tabular-nums"
      >
        {ref.number}
      </TextLink>{" "}
      <span className="text-muted">({QUOTE_STATUS_LABEL[ref.status]})</span>
    </li>
  )
  return (
    <ul
      aria-label={tx.ijeonDaumGyeonjeok}
      data-print-hide
      className="flex flex-col gap-1 text-sm"
    >
      {q.previousQuote &&
        link(q.previousQuote, tx.ijeonGyeonjeok, "quote-previous")}
      {q.nextQuote &&
        link(q.nextQuote, tx.dasiYocheonghanGyeonjeok, "quote-next")}
    </ul>
  )
}

/** 견적서 기록(계약 1.11.0 offers — 최근 판부터). 판마다 차수 · 보낸 날 · 합계 · 유효기한 · 답, 펼치면 품목별 단가.
 *  첫째(지금 판)만 주문할 수 있다 — 지난 판에는 그렇다고 적는다. 인쇄물은 지금 견적서만(기록은 화면에서만) */
function OfferHistory({ quote: q }: { quote: QuoteDetail }) {
  const nameOf = (id: string) =>
    q.lines.find((l) => l.productId === id)?.name ?? tx.pummokEopeum
  return (
    <section
      aria-labelledby="qd-offers"
      data-slot="offer-history"
      data-print-hide
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-1">
        <h2 id="qd-offers" className="text-lg font-bold">
          {tx.gyeonjeokseoGirok}
        </h2>
        <p className="text-sm break-keep text-muted">
          {tx.gyeonjeokseoGirokDescription}
        </p>
      </div>
      <ol className="flex flex-col gap-3">
        {q.offers.map((o, i) => (
          <li
            key={o.no}
            data-slot="offer"
            data-offer-no={o.no}
            className="rounded-(--card-radius) border border-border bg-surface p-4"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="font-bold tabular-nums">{tx.cha(o.no)}</h3>
              {i === 0 && (
                <span className="text-sm font-semibold text-accent-soft-foreground">
                  {tx.jigeumGyeonjeokseo}
                </span>
              )}
            </div>
            {i > 0 && (
              <p
                data-slot="offer-past"
                className="mt-1 text-sm font-semibold break-keep text-warning-soft-foreground"
              >
                {tx.jinanGyeonjeokseoImnida}
              </p>
            )}
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted">{tx.bonaenNal}</dt>
              <dd className="tabular-nums">
                {o.sentAt ? kstDateTime(o.sentAt) : tx.bonaenNalMoreum}
              </dd>
              <dt className="text-muted">{tx.hapgye}</dt>
              <dd
                data-slot="offer-total"
                className="font-semibold tabular-nums"
              >
                {won(o.total)}
              </dd>
              <dt className="text-muted">{tx.yuhyogihan}</dt>
              <dd className="tabular-nums">{untilLabel(o.validUntil)}</dd>
              <dt className="text-muted">{tx.dap}</dt>
              <dd className="break-keep whitespace-pre-line">
                {o.reply ?? <span className="text-muted">{tx.dapEopeum}</span>}
              </dd>
            </dl>
            <details className="mt-3 text-sm">
              <summary
                className={cn("cursor-pointer font-semibold", textLinkColor)}
              >
                {tx.pummokbyeolDanga}
              </summary>
              <table className="mt-2 w-full text-sm">
                <caption className="sr-only">
                  {tx.pummokbyeolDangaPyo(o.no)}
                </caption>
                <thead>
                  <tr className="text-muted">
                    <th scope="col" className="py-1 text-left font-normal">
                      {tc.pummok}
                    </th>
                    <th scope="col" className="py-1 text-right font-normal">
                      {tx.gyeonjeokDanga}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {o.lines.map((l) => (
                    <tr key={l.productId} className="border-t border-separator">
                      <th
                        scope="row"
                        className="py-1 pe-3 text-left font-normal break-keep"
                      >
                        {nameOf(l.productId)}
                      </th>
                      <td className="py-1 text-right tabular-nums">
                        {won(l.quotedPackPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** 품목 표시 문구 — 장바구니(cart-view)와 같은 말 */
const LINE_NOTICE: Record<Exclude<Line["notice"], "none">, string> = {
  stock_short: tc.jaegogaMojarapnida,
  unavailable: tc.panmaeJungjidoen,
}

/** 요청됨의 재고 모자람은 문제가 아니라 안내 — 재고 없는 상품도 견적은 받는다(Q8 · W2 3회차 사용자 결정 A 2026-10-25).
 *  견적서가 온 뒤에도 모자라면 그때 전환을 막는다(StatusNote) */
function waits(q: QuoteDetail, l: Line) {
  return q.status === "requested" && l.notice === "stock_short"
}

/** 상태마다 다음에 할 일 */
function StatusNote({ quote: q }: { quote: QuoteDetail }) {
  const stuck = q.lines.filter((l) => l.notice !== "none")
  if (q.status === "offered" && stuck.length)
    return (
      <Alert status="warning" data-slot="quote-blocked">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>
            {tx.jumunhalSuEopneunPummoki}
            {stuck.length}
            {tx.gaeIteoJigeumeunJumuneuro}
          </Alert.Title>
          <Alert.Description>{tx.gyeonjeokDwieJaegoga}</Alert.Description>
          {/* 글자 링크는 눌러지는 줄 몰랐다(W2 3회차 지적) — 단추 모양. 문의 제목 · 내용에 견적 번호 · 품목 · 이유를 미리 채운다 */}
          <ButtonLink
            href={`/my/inquiries/new?quoteId=${encodeURIComponent(q.id)}`}
            data-print-hide
            data-slot="quote-inquiry"
            tone="outline"
            size="sm"
            className="mt-2 self-start"
          >
            {tx.damdangjaegeMunuihagi}
          </ButtonLink>
        </Alert.Content>
      </Alert>
    )
  if (q.status === "requested")
    return (
      <Alert status="default" data-slot="quote-note">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.damdangjaga}</Alert.Title>
          <Alert.Description>
            {tx.gyeonjeokseogaOmyeonI}
            {q.lines.some((l) => waits(q, l)) && tx.jaegogaMojaranPummokeun}
          </Alert.Description>
        </Alert.Content>
      </Alert>
    )
  if (q.status === "offered")
    return (
      <Alert status="accent" data-slot="quote-note" data-print-hide>
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.gyeonjeokseogaWatseupnida}</Alert.Title>
          <Alert.Description>
            {tx.yuhyogihan}
            {q.validUntil ? `(${untilLabel(q.validUntil)})` : ""}{" "}
            {tx.aneJumuneuroJeonhwan}
          </Alert.Description>
        </Alert.Content>
      </Alert>
    )
  if (q.status === "converted")
    return (
      <Alert status="success" data-slot="quote-note">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.jumuneuroJeonhwandoen}</Alert.Title>
          {q.orderId && (
            <TextLink
              href={`/my/orders/${q.orderId}`}
              data-print-hide
              className="mt-1"
            >
              {tx.geuJumunBogi}
            </TextLink>
          )}
        </Alert.Content>
      </Alert>
    )
  if (q.status === "rejected")
    return (
      <Alert status="danger" data-slot="quote-note">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.damdangjagaGyeonjeokeul}</Alert.Title>
          {q.rejectReason && (
            <Alert.Description>
              <span className="font-semibold">{tx.geojeolSayu}</span>
              <span
                data-slot="quote-reject-reason"
                className="mt-1 block break-keep whitespace-pre-line"
              >
                {q.rejectReason}
              </span>
            </Alert.Description>
          )}
          {/* 6차 #3: 「같은 품목으로 다시 요청」 단추 오른쪽 같은 줄에 「견적함으로 이동」(좁은 폭에서 넘치면 다음 줄) */}
          <div
            data-slot="quote-reject-actions"
            className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2"
          >
            {q.canRequote && <RequoteQuote quote={q} className="" />}
            <TextLink
              href="/quote-basket"
              data-print-hide
              data-slot="quote-basket-link"
            >
              {tx.gyeonjeokhameuroIdong}
            </TextLink>
          </div>
        </Alert.Content>
      </Alert>
    )
  if (q.status === "withdrawn")
    return (
      <Alert status="default" data-slot="quote-note">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.yocheongeulGeodun}</Alert.Title>
          <Alert.Description>{tx.damdangjaneunI}</Alert.Description>
          {q.canRequote && <RequoteQuote quote={q} />}
        </Alert.Content>
      </Alert>
    )
  return (
    <Alert status="warning" data-slot="quote-note">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{tx.yuhyogihaniJinan}</Alert.Title>
        <Alert.Description>{tx.iDangaroneunJumunhalSu}</Alert.Description>
        {q.status === "expired" && q.canRequote && <RequoteQuote quote={q} />}
      </Alert.Content>
    </Alert>
  )
}

function columns(q: QuoteDetail): TableColumn<Line>[] {
  const priced = q.totals !== null
  return [
    {
      key: "name",
      header: tc.pummok,
      isRowHeader: true,
      cell: (l) => (
        <span className="flex flex-col">
          {/* 7차 #3: 품목 이름 → 상품 상세(productId — 판매 중지면 상세가 알림 · 공개 안 됨이면 「상품을 볼 수 없습니다」 · 이름은 요청 때 사본) */}
          <TextLink
            href={`/products/${encodeURIComponent(l.productId)}`}
            data-line-link
            className="self-start break-keep"
          >
            {l.name}
          </TextLink>
          <span className="text-xs font-normal text-muted">
            {l.sku} · {l.spec} · {packLabel(l)}
          </span>
          {l.notice !== "none" && (
            <span
              data-slot="quote-line-notice"
              data-notice={l.notice}
              data-tone={waits(q, l) ? "info" : "danger"}
              className={cn(
                "text-xs font-semibold",
                waits(q, l) ? "text-muted" : "text-danger-soft-foreground"
              )}
            >
              {waits(q, l)
                ? tx.hyeonjaeJaegogaMojarapnida
                : LINE_NOTICE[l.notice]}
            </span>
          )}
        </span>
      ),
    },
    {
      key: "qty",
      header: tc.suryang,
      align: "end",
      cell: (l) => (
        <span className="tabular-nums">
          {l.quantity}
          {tc.mukeum}
        </span>
      ),
    },
    ...(priced
      ? [
          {
            key: "quoted",
            header: tx.gyeonjeokDanga,
            align: "end" as const,
            cell: (l: Line) => (
              <span
                data-slot="quoted-price"
                className="font-semibold tabular-nums"
              >
                {won(l.quotedPackPrice ?? 0)}
              </span>
            ),
          },
          {
            key: "current",
            header: tx.hyeonjaeGonggeupga,
            align: "end" as const,
            cell: (l: Line) => <CurrentPrice line={l} />,
          },
          {
            key: "total",
            header: tc.geumaek,
            align: "end" as const,
            cell: (l: Line) => (
              <span className="tabular-nums">
                {won((l.quotedPackPrice ?? 0) * l.quantity)}
              </span>
            ),
          },
        ]
      : []),
  ]
}

/** 지금 공급가 — 견적 단가와 비교(해석). 판매하지 않으면 그렇다고 */
function CurrentPrice({ line: l }: { line: Line }) {
  if (!l.currentPrice)
    return (
      <span className="text-sm text-danger-soft-foreground">
        {tx.panmaeJungji}
      </span>
    )
  const now = l.currentPrice.packPrice
  const diff = now - (l.quotedPackPrice ?? now)
  return (
    <span className="flex flex-col items-end tabular-nums">
      <span className="text-muted">{won(now)}</span>
      {diff !== 0 && (
        <span className="text-xs text-muted">
          {tx.gyeonjeoki}
          {won(Math.abs(diff))} {diff > 0 ? tx.nateum : tx.nopeum}
        </span>
      )}
    </span>
  )
}
