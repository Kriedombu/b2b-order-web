// U15 배송 현황(마이페이지 — R28 · R30) — 출고된 주문(계약 status=shipped — 「배송 완료」 상태는 없다 · A41)의 택배사 · 송장 · 조회 페이지 링크(연동 없음 — A15) ·
// 출고일 · 반품 신청 기한(A32) · 쪽. 빈 상태는 「배송 중인 주문이 없어요」
// W8 개선: 다-16 위 절에 출고 준비 주문(송장 전 — 계약 listOrders의 status는 값 하나라 preparing · shipped 두 번 조회 · 출고 준비는 첫 쪽에만 · 48건까지) ·
//   단골-04 반품 불가 품목이 든 주문은 반품 기한 대신 「반품할 수 없는 주문」(주문 상세 ReturnNote와 같은 판단 — 줄 returnable)
import type { Metadata } from "next"
import { ExternalLinkIcon } from "lucide-react"

import {
  type QueryRecord,
  hrefWith,
  one,
  pageCountOf,
  pageOf,
} from "@/components/kit/list-query"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { PageLinks } from "@/components/kit/page-links"
import { myGate } from "@/components/my/guard"
import { SHIPPING_STATES } from "@/components/my/states"
import { kstDateTime, untilLabel } from "@/components/order/format"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe, getOrder, listOrders } from "@/lib/api/server"
import { appMyShippingPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink, textLinkClass } from "@/components/kit/text-link"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: tc.baesongHyeonhwang }

const PATH = "/my/shipping"
const SIZE = 10

export default async function Page(props: PageProps<"/my/shipping">) {
  const sp = (await props.searchParams) as QueryRecord
  const state = reviewState(SHIPPING_STATES, one(sp.state))
  const me = await getMe()
  const gate =
    state === "loading"
      ? null
      : myGate(me, tx.baesongHyeonhwangeul, "/my/shipping")

  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={3} label={tx.baesongHyeonhwangeul2} />
  else if (gate) body = gate
  else {
    const query = { status: "shipped" as const, size: SIZE }
    const [first, prep] =
      state === "error"
        ? [null, null]
        : await Promise.all([
            listOrders({ ...query, page: pageOf(sp) }),
            pageOf(sp) === 1 && state !== "empty"
              ? listOrders({ status: "preparing", size: 48 })
              : null,
          ])
    let list = first
    const preparing = prep?.ok ? prep.data.items : []
    if (list?.ok && !list.data.items.length && list.data.total > 0)
      list = await listOrders({ ...query, page: pageCountOf(list.data) })
    // 송장 · 반품 기한은 주문 상세에만 있다 — 쪽의 주문(최대 10)을 상세로 읽는다
    const details =
      list?.ok && state !== "empty"
        ? await Promise.all(list.data.items.map((o) => getOrder(o.id)))
        : []
    if (!list?.ok || details.some((d) => !d.ok) || (prep && !prep.ok))
      body = (
        <ErrorBlock
          title={tx.baesongHyeonhwangeul3}
          text={tc.jamsiDwiDasiSidohae}
          retryHref={hrefWith(PATH, sp, {})}
        />
      )
    else {
      const rows = details.flatMap((d) =>
        d.ok && d.data.shipment ? [d.data] : []
      )
      const { total, page, size } = list.data
      const from = (page - 1) * size + 1
      const prepSection = preparing.length > 0 && (
        <section
          aria-labelledby="ship-preparing"
          data-slot="preparing"
          className="flex flex-col gap-3"
        >
          <h2 id="ship-preparing" className="text-lg font-bold">
            {tx.chulgoJunbiJung}
            {preparing.length}
            {tx.geon}
          </h2>
          <ul className="flex flex-col gap-3">
            {preparing.map((o) => (
              <li
                key={o.id}
                data-order={o.id}
                className="flex flex-col gap-1 rounded-(--card-radius) border border-border bg-surface p-4"
              >
                <TextLink href={`/my/orders/${o.id}`} className="tabular-nums">
                  {tc.jumun2}
                  {o.number}
                </TextLink>
                <p className="text-sm break-keep">
                  {o.firstLineName}
                  {o.lineCount > 1 ? tx.oeGae(o.lineCount - 1) : ""}
                </p>
                <p className="text-xs text-muted">{tx.chulgoreulJunbihago}</p>
              </li>
            ))}
          </ul>
        </section>
      )
      body = rows.length ? (
        <div className="flex flex-col gap-6">
          {prepSection}
          {prepSection && (
            <h2 className="-mb-2 text-lg font-bold">{tx.chulgodoenJumun}</h2>
          )}
          <p className="text-sm text-muted">{tx.taekbaeJohoeneunTaekbaesa}</p>
          <ul data-slot="shipments" className="flex flex-col gap-3">
            {rows.map((o) => (
              <li
                key={o.id}
                data-order={o.id}
                className="flex flex-col gap-2 rounded-(--card-radius) border border-border bg-surface p-4 md:flex-row md:items-center md:justify-between md:gap-6"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <TextLink
                    href={`/my/orders/${o.id}`}
                    className="tabular-nums"
                  >
                    {tc.jumun2}
                    {o.number}
                  </TextLink>
                  <p className="text-sm break-keep">
                    {o.firstLineName}
                    {o.lineCount > 1 ? tx.oeGae(o.lineCount - 1) : ""}
                  </p>
                  <p className="text-xs text-muted">
                    {tx.chulgo}
                    {kstDateTime(o.shipment!.shippedAt)}
                    {o.lines.some((l) => !l.returnable)
                      ? tx.banpumhalSuEopneunJumun
                      : o.returnDeadline &&
                        tx.banpumSincheongKkaji(untilLabel(o.returnDeadline))}
                  </p>
                </div>
                <div className="flex flex-col gap-1 md:items-end">
                  <p className="text-sm tabular-nums">
                    {o.shipment!.carrier} {o.shipment!.trackingNo}
                  </p>
                  {o.shipment!.trackingUrl && (
                    <a
                      href={o.shipment!.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        "inline-flex items-center gap-1",
                        textLinkClass
                      )}
                    >
                      {o.shipment!.carrier}
                      {tx.baesongJohoe}
                      <ExternalLinkIcon aria-hidden className="size-3.5" />
                      <span className="sr-only">{tc.saeChang}</span>
                    </a>
                  )}
                </div>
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
      ) : prepSection ? (
        <div className="flex flex-col gap-6">
          {prepSection}
          <p className="text-sm text-muted">{tx.chulgodoenJumuneunAjik}</p>
        </div>
      ) : (
        <EmptyBlock
          title={tx.baesongJunginJumuni}
          text={tx.chulgodoemyeonTaekbaesa}
          action={{ label: tx.jumunNaeyeokBogi, href: "/my/orders" }}
        />
      )
    }
  }

  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[
          { title: tc.hom, href: "/" },
          { title: tc.maipeiji, href: "/my" },
          { title: tc.baesongHyeonhwang },
        ]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">{tc.baesongHyeonhwang}</h1>
      {body}
    </Container>
  )
}
