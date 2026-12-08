// U07 주문 완료 — 주문서 제출 · 결제 창 다음에 오는 화면. 결제 상태로 갈래를 나눈다(A39 — 주문 상태와 따로)
//   무통장 대기: 계좌 · 금액 · 기한(A10 · A40) / 카드 완료: 금액 · 시각 / 카드 대기 · 실패: 사유 + 다시 결제(계약 actions의 pay_card)
// 주소로 다시 열어도 같은 화면(새로고침 · 북마크 — 브라우저 점검 2). 남의 주문 · 없는 주문은 404
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CircleCheckIcon, ClockIcon } from "lucide-react"

import { COMPLETE_STATES } from "@/components/checkout/states"
import { PaymentBox } from "@/components/orders/payment-box"
import {
  ORDER_STATUS_LABEL,
  PAY_METHOD_LABEL,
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
import { getMe, getOrder } from "@/lib/api/server"
import type { OrderDetail } from "@/lib/api/types"
import { loginHref, PreApprovalBlock } from "@/components/my/guard"
import { REVIEW_MODE } from "@/components/review/mode"
import { StaffActions } from "@/components/review/staff-actions"
import { orderStaff } from "@/components/review/staff-plans"
import { cn } from "@/lib/utils"
import { appOrdersIdCompletePage as tx, common as tc } from "@/lib/copy/ko"
import { DetailList } from "@/components/kit/detail-list"
import { ButtonLink } from "@/components/kit/button-link"

export const metadata: Metadata = { title: tx.jumunWanryo }

export default async function Page(props: PageProps<"/orders/[id]/complete">) {
  const [{ id }, sp] = await Promise.all([props.params, props.searchParams])
  const state = reviewState(COMPLETE_STATES, sp.state)
  const wrap = (body: React.ReactNode) => (
    <Container className="flex flex-col gap-6 py-6 md:py-10">{body}</Container>
  )
  if (state === "loading")
    return wrap(<LoadingCards count={1} label={tx.jumuneulBulreooneun} />)

  const [me, order] = await Promise.all([getMe(), getOrder(id)])
  if (!me.ok)
    return wrap(
      <EmptyBlock
        title={tx.rogeuinhamyeonJumuneulBol}
        text={tc.jumuneunGeoraecheo}
        action={{
          label: tc.rogeuin,
          href: loginHref(`/orders/${id}/complete`),
        }}
      />
    )
  if (me.data.status !== "approved")
    return wrap(<PreApprovalBlock me={me.data} text={tc.georaecheoSeungini} />)
  if (state === "error" || (!order.ok && order.status !== 404))
    return wrap(
      <ErrorBlock
        title={tx.jumuneulBulreooji}
        text={tx.jumuneunJeopsudoeeoteulSu}
        retryHref={`/orders/${id}/complete`}
      />
    )
  if (!order.ok) notFound()
  const o = order.data
  // 검토 모드 — 담당자 동작(무통장 입금 확인 등 — W2 F8)
  const staff = REVIEW_MODE ? orderStaff(o) : []

  return wrap(
    <>
      <Head order={o} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_20rem] lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          <PaymentBox order={o} />
          <section
            aria-labelledby="done-summary"
            className="flex flex-col gap-3 rounded-(--card-radius) border border-border bg-surface p-5"
          >
            <h2 id="done-summary" className="font-bold">
              {tx.jumunNaeyong}
            </h2>
            <DetailList>
              <dt className="text-muted">{tc.jumunbeonho}</dt>
              <dd data-slot="order-number" className="tabular-nums">
                {o.number}
              </dd>
              <dt className="text-muted">{tx.jumunilsi}</dt>
              <dd>{kstDateTime(o.placedAt)}</dd>
              <dt className="text-muted">{tc.sangpum}</dt>
              <dd className="break-keep">
                {o.firstLineName}
                {o.lineCount > 1 ? tx.oeGae(o.lineCount - 1) : ""}
              </dd>
              <dt className="text-muted">{tc.gyeoljeGeumaek}</dt>
              <dd className="font-semibold tabular-nums">
                {won(o.totals.total)}{" "}
                <span className="font-normal text-muted">
                  {tx.gonggeupga}
                  {won(o.totals.subtotal)}
                  {tx.bugase}
                  {won(o.totals.vat)})
                </span>
              </dd>
              <dt className="text-muted">{tc.gyeoljeSudan}</dt>
              <dd>{PAY_METHOD_LABEL[o.payment.method]}</dd>
              <dt className="text-muted">{tx.baesongji}</dt>
              <dd className="break-keep">
                {o.shipping.receiver} · {o.shipping.phone}
                <br />({o.shipping.zip}) {o.shipping.address}
                {o.shipping.detail ? ` ${o.shipping.detail}` : ""}
              </dd>
              {o.memo && (
                <>
                  <dt className="text-muted">{tx.memo}</dt>
                  <dd className="break-keep">{o.memo}</dd>
                </>
              )}
            </DetailList>
          </section>
          {staff.length > 0 && (
            <StaffActions title={tc.damdangjaDongjak} actions={staff} />
          )}
        </div>
        <nav
          aria-label={tx.daeumeHalIl}
          className="flex flex-col gap-3 sm:flex-row lg:sticky lg:top-(--header-h) lg:flex-col"
        >
          <ButtonLink
            href={`/my/orders/${o.id}`}
            size="lg"
            className="sm:flex-1 lg:flex-none"
          >
            {tx.jumunSangseBogi}
          </ButtonLink>
          <ButtonLink
            href="/products"
            tone="outline"
            size="lg"
            className="sm:flex-1 lg:flex-none"
          >
            {tx.syopingGyesokhagi}
          </ButtonLink>
          <p className="text-sm break-keep text-muted">
            {tx.jinhaengSanghwang}
          </p>
        </nav>
      </div>
    </>
  )
}

/** 제목 — 결제가 끝났으면 완료, 남았으면 무엇이 남았는지 */
function Head({ order: o }: { order: OrderDetail }) {
  const done = o.payment.status === "paid"
  const waiting = o.status === "awaiting_payment"
  const title = done
    ? tx.jumungwaGyeoljega
    : waiting && o.payment.method === "transfer"
      ? tx.jumuneulBatatseupnida
      : waiting
        ? tx.jumuneulBatatseupnidaKadeu
        : tx.iJumuneunHyeonjae(ORDER_STATUS_LABEL[o.status])
  const Icon = done ? CircleCheckIcon : ClockIcon
  return (
    <div className="flex items-start gap-3">
      <Icon
        aria-hidden
        className={cn(
          "mt-1 size-7 shrink-0",
          done ? "text-success" : "text-warning"
        )}
      />
      <div className="flex flex-col gap-1">
        <h1 data-slot="done-title" className="text-2xl font-bold md:text-3xl">
          {title}
        </h1>
        <p className="text-sm text-muted">
          {tx.jumunbeonho}
          {o.number}
          {tx.hwakinMeileulDamdangja}
        </p>
      </div>
    </div>
  )
}
