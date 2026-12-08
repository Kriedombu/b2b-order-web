// U12 주문 상세 — 확정 단가(주문 때 고정 — 지금 단가와 달라도 그대로 · R22 · A7 · A37) · 결제(입금 대기면 계좌 · 기한 / 카드 다시 결제) ·
// 배송(송장 + 택배사 조회 페이지 링크 — 연동 없음 · A15) · 반품 기한(A32) · 취소 · 반품 요청(U13) · 재주문(A14) · 이 주문 문의(A23) ·
// 상태 이력(A41) · 인쇄용 보기(A34 — 같은 화면을 브라우저 인쇄로). 단추는 계약 actions가 정한다(검수 1-3)
// 계약 1.10.0: 지난 요청 결과(lastClaim — 담당자 거절 사유 · 거둠 · 6-①) · 요청 거두기(withdraw_claim · 6-②) · 환불 계좌 변경(refund_account · R16) ·
// 결제 뒤 기록(카드 영수증 · 환불 금액 · 일시 — PaymentRecord) · 이력 사건 줄(송장 수정 · 요청 거절 · 거둠 · 환불 — 마-11) · 송장번호 복사(W10)
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Alert } from "@heroui/react"
import { StatusBadge } from "@/components/kit/status-badge"
import { MARK_TONES, ORDER_TONES } from "@/components/order/status-tones"
import { ExternalLinkIcon } from "lucide-react"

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
  orderStatusLabel,
  PAY_METHOD_LABEL,
  PAY_STATUS_LABEL,
  kstDateTime,
  untilLabel,
} from "@/components/order/format"
import { CopyButton } from "@/components/kit/copy-button"
import {
  CancelOrderButton,
  ClaimButton,
  RefundAccountButton,
  ReorderButton,
  WithdrawClaimButton,
} from "@/components/orders/order-actions"
import { PaymentBox, PaymentRecord } from "@/components/orders/payment-box"
import { RequoteLink } from "@/components/quotes/requote-link"
import { ORDER_DETAIL_STATES } from "@/components/orders/states"
import { packLabel, won } from "@/components/product/format"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe, getOrder, getSettings } from "@/lib/api/server"
import { loginHref, PreApprovalBlock } from "@/components/my/guard"
import { REVIEW_MODE } from "@/components/review/mode"
import { StaffActions } from "@/components/review/staff-actions"
import { orderStaff } from "@/components/review/staff-plans"
import type { OrderDetail } from "@/lib/api/types"
import { josa } from "@/lib/josa"
import { cn } from "@/lib/utils"
import { appMyOrdersIdPage as tx, common as tc } from "@/lib/copy/ko"
import { DetailList } from "@/components/kit/detail-list"
import { ButtonLink } from "@/components/kit/button-link"
import { TextLink, textLinkClass } from "@/components/kit/text-link"

type Line = OrderDetail["lines"][number]

export async function generateMetadata(
  props: PageProps<"/my/orders/[id]">
): Promise<Metadata> {
  const r = await getOrder((await props.params).id)
  return { title: r.ok ? tx.jumun(r.data.number) : tc.jumun }
}

export default async function Page(props: PageProps<"/my/orders/[id]">) {
  const [{ id }, sp] = await Promise.all([props.params, props.searchParams])
  const state = reviewState(ORDER_DETAIL_STATES, sp.state)
  const wrap = (body: React.ReactNode, number?: string) => (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <div data-print-hide>
        <PageCrumbs
          items={[
            { title: tc.hom, href: "/" },
            { title: tc.maipeiji, href: "/my" },
            { title: tc.jumunNaeyeok, href: "/my/orders" },
            { title: number ?? tc.jumun },
          ]}
        />
      </div>
      {body}
    </Container>
  )
  if (state === "loading")
    return wrap(<LoadingCards count={1} label={tx.jumuneulBulreooneun} />)

  const [me, order, settings] = await Promise.all([
    getMe(),
    getOrder(id),
    getSettings(),
  ])
  if (!me.ok)
    return wrap(
      <EmptyBlock
        title={tx.rogeuinhamyeonJumuneulBol}
        text={tc.jumuneunGeoraecheo}
        action={{ label: tc.rogeuin, href: loginHref(`/my/orders/${id}`) }}
      />
    )
  if (me.data.status !== "approved")
    return wrap(<PreApprovalBlock me={me.data} text={tc.georaecheoSeungini} />)
  if (state === "error" || (!order.ok && order.status !== 404))
    return wrap(
      <ErrorBlock
        title={tx.jumuneulBulreooji}
        text={tc.jamsiDwiDasiSidohae}
        retryHref={`/my/orders/${id}`}
      />
    )
  if (!order.ok) notFound()
  const o =
    state === "staff-canceled"
      ? {
          ...order.data,
          status: "canceled" as const,
          actions: ["reorder" as const],
          claim: {
            kind: "cancel" as const,
            reason: tx.georaecheoJeonhwaYocheong,
            refundAccount: order.data.claim?.refundAccount ?? null,
            requestedAt: order.data.placedAt,
            requestedBy: "staff" as const,
          },
        }
      : state === "claim-rejected"
        ? rejectedView(order.data)
        : state === "shipment-updated"
          ? {
              ...order.data,
              history: [
                ...order.data.history,
                {
                  status: order.data.status,
                  at: order.data.history.at(-1)?.at ?? order.data.placedAt,
                  event: "shipment_updated" as const,
                },
              ],
            }
          : order.data
  const a = o.actions
  const banks = settings.ok ? settings.data.banks : []
  // ⑩ 무통장 주문은 거래 명세서로 인쇄 · 카드는 주문서 + 결제 대행사 영수증 링크(계약 1.10.0 receiptUrl — PaymentRecord)
  const doc =
    o.payment.method === "transfer" ? tx.georaeMyeongseseo : tc.jumunseo
  // 검토 모드 — 담당자 동작(입금 확인 · 출고 · 취소 · 반품 · 환불 — W2 F8)
  const staff = REVIEW_MODE ? orderStaff(o) : []

  return wrap(
    <CommandResultProvider>
      <PrintParties title={doc} number={o.number} buyer={me.data.company} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tabular-nums md:text-3xl">
              {tc.jumun2}
              {o.number}
            </h1>
            <StatusBadge
              status={orderStatusLabel(o.status, o.payment.method)}
              tone={ORDER_TONES[o.status]}
              data-mark={`status-${o.status}`}
            />
          </div>
          <p className="text-sm text-muted">
            {tc.jumun2}
            {kstDateTime(o.placedAt)} · {PAY_METHOD_LABEL[o.payment.method]} ·{" "}
            {PAY_STATUS_LABEL[o.payment.status]}
          </p>
        </div>
        <div
          data-print-hide
          data-slot="order-actions"
          className="flex flex-wrap gap-3"
        >
          {a.includes("cancel") && <CancelOrderButton order={o} />}
          {a.includes("request_cancel") && (
            <ClaimButton order={o} kind="cancel" banks={banks} />
          )}
          {a.includes("request_return") && (
            <ClaimButton order={o} kind="return" banks={banks} />
          )}
          {a.includes("withdraw_claim") && <WithdrawClaimButton order={o} />}
          {a.includes("reorder") && <ReorderButton order={o} />}
          <RequoteLink order={o} />
          <PrintButton label={tx.inswae(doc)} />
        </div>
      </div>
      <CommandResultSlot />

      {/* 반품 안내는 화면에서만(처음-17 — 인쇄물에 내부 안내를 싣지 않는다) · contents라 비었을 때 칸을 차지하지 않는다 */}
      <div data-print-hide className="contents">
        <ReturnNote
          order={o}
          returnDays={settings.ok ? settings.data.returnPeriodDays : null}
        />
      </div>
      <PaymentBox order={o} />
      <LastClaim order={o} />
      <PaymentRecord order={o} />

      <section aria-labelledby="od-lines" className="flex flex-col gap-3">
        <h2 id="od-lines" className="text-lg font-bold">
          {tx.jumunPummok}
          {o.lines.length}
          {tc.gae}
        </h2>
        <p data-print-hide className="text-sm text-muted">
          {tx.danganeunJumunhanTtae}
          {o.priceSource === "quote" && o.quoteId && (
            <>
              {" "}
              {tx.gyeonjeokseoeseo}
              <TextLink href={`/my/quotes/${o.quoteId}`}>
                {tx.gyeonjeokseoBogi}
              </TextLink>
              ).
            </>
          )}
        </p>
        <ResponsiveTable
          label={tx.jumunPummok2}
          rows={o.lines}
          getKey={(l) => l.productId}
          columns={COLUMNS}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section
          aria-labelledby="od-ship"
          className="flex flex-col gap-3 rounded-(--card-radius) border border-border bg-surface p-5"
        >
          <h2 id="od-ship" className="font-bold">
            {tx.baesong}
          </h2>
          <DetailList>
            <dt className="text-muted">{tx.batneunBun}</dt>
            <dd>
              {o.shipping.receiver} · {o.shipping.phone}
            </dd>
            <dt className="text-muted">{tc.juso}</dt>
            <dd className="break-keep">
              ({o.shipping.zip}) {o.shipping.address}
              {o.shipping.detail ? ` ${o.shipping.detail}` : ""}
            </dd>
            {o.memo && (
              <>
                {/* 배송 메모는 화면에서만(처음-17) */}
                <dt data-print-hide className="text-muted">
                  {tx.memo}
                </dt>
                <dd data-print-hide className="break-keep">
                  {o.memo}
                </dd>
              </>
            )}
            {o.shipment && (
              <>
                <dt className="text-muted">{tx.chulgo}</dt>
                <dd>{kstDateTime(o.shipment.shippedAt)}</dd>
                <dt className="text-muted">{tx.songjangbeonho}</dt>
                <dd data-slot="tracking" className="flex flex-col gap-1">
                  <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="tabular-nums">
                      {o.shipment.carrier} {o.shipment.trackingNo}
                    </span>
                    {/* W10 — 택배사 조회 화면에 붙여 넣기(조회 주소는 그대로) */}
                    <span data-print-hide className="contents">
                      <CopyButton
                        text={o.shipment.trackingNo}
                        accessibleLabel={tx.songjangbeonhoBoksa(
                          o.shipment.trackingNo
                        )}
                        what={tx.songjangbeonhoreul}
                      />
                    </span>
                  </span>
                  {o.shipment.trackingUrl && (
                    <a
                      href={o.shipment.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-print-hide
                      className={cn(
                        "inline-flex items-center gap-1",
                        textLinkClass
                      )}
                    >
                      {o.shipment.carrier}
                      {tx.baesongJohoe}
                      <ExternalLinkIcon aria-hidden className="size-3.5" />
                      <span className="sr-only">{tc.saeChang}</span>
                    </a>
                  )}
                </dd>
              </>
            )}
          </DetailList>
          {/* ③ 배송지는 주문 뒤에 바꾸지 않는다(계약에 배송지 바꾸기 없음) — 출고 전이면 다음 할 일 */}
          {(o.status === "awaiting_payment" ||
            o.status === "paid" ||
            o.status === "preparing") && (
            <p
              data-slot="ship-change"
              data-print-hide
              className="text-sm break-keep text-muted"
            >
              {tx.baesongjireul}
            </p>
          )}
        </section>
        <dl
          data-slot="order-totals"
          className="grid grid-cols-2 gap-y-2 self-start rounded-(--card-radius) border border-border bg-surface p-5 text-sm"
        >
          <dt className="text-muted">{tc.gonggeupgaHapgye}</dt>
          <dd className="text-right tabular-nums">{won(o.totals.subtotal)}</dd>
          <dt className="text-muted">{tc.bugase10}</dt>
          <dd className="text-right tabular-nums">{won(o.totals.vat)}</dd>
          <dt className="text-muted">{tc.baesongbi}</dt>
          <dd className="text-right tabular-nums">{won(o.totals.shipping)}</dd>
          <dt className="border-t border-separator pt-2 font-semibold">
            {tc.gyeoljeGeumaek}
          </dt>
          <dd
            data-slot="order-total"
            className="border-t border-separator pt-2 text-right text-lg font-bold tabular-nums"
          >
            {won(o.totals.total)}
          </dd>
        </dl>
      </div>

      {o.claim && (
        <section
          aria-labelledby="od-claim"
          data-slot="claim"
          data-requested-by={o.claim.requestedBy}
          className="flex flex-col gap-2 rounded-(--card-radius) border border-border bg-surface p-5"
        >
          {/* 담당자 취소(계약 1.8.0 Q09 — 요청 단계 없이 담당자가 바로 취소 · requestedAt = 취소한 때) */}
          <h2 id="od-claim" className="font-bold">
            {o.claim.requestedBy === "staff"
              ? tx.damdangjaChwiso
              : o.claim.kind === "cancel"
                ? tx.chwisoYocheong
                : tx.banpumYocheong}
          </h2>
          {o.claim.requestedBy === "staff" && (
            <p className="text-sm break-keep text-muted">
              {tx.damdangjagaJumuneul}
            </p>
          )}
          {/* 이름 칸은 이 칸에서 가장 긴 이름 폭(auto) · 사이 12px(6차 고침 4+ — 5.5rem 고정이라 「요청」 · 「사유」 뒤로 값이 79.8px 떨어졌다.
              「환불 계좌」가 있으면 그 폭에 맞춰 열이 선다) */}
          <DetailList>
            <dt className="text-muted">
              {o.claim.requestedBy === "staff" ? tc.chwiso : tx.yocheong}
            </dt>
            <dd>{kstDateTime(o.claim.requestedAt)}</dd>
            <dt className="text-muted">{tx.sayu}</dt>
            <dd className="break-keep">{o.claim.reason}</dd>
            {o.claim.refundAccount && (
              <>
                <dt className="text-muted">{tx.hwanbulGyejwa}</dt>
                <dd className="tabular-nums">
                  {o.claim.refundAccount.bank} {o.claim.refundAccount.number} (
                  {o.claim.refundAccount.holder})
                  {/* 계좌 번호는 가려서 온다(계약 1.8.0 RefundAccount · B09) */}
                  {o.claim.refundAccount.masked && (
                    <span className="block text-xs text-muted">
                      {tx.boaneulWihaeGyejwa}
                    </span>
                  )}
                  {/* 환불 대기(무통장)면 계좌를 바꾼다(계약 1.10.0 R16 — 담당자가 환불을 마치기 전까지) */}
                  {a.includes("refund_account") && (
                    <span data-print-hide className="mt-2 block">
                      <RefundAccountButton order={o} banks={banks} />
                    </span>
                  )}
                </dd>
              </>
            )}
          </DetailList>
        </section>
      )}

      <section
        aria-labelledby="od-history"
        data-print-hide
        className="flex flex-col gap-3"
      >
        <h2 id="od-history" className="font-bold">
          {tx.jinhaengIryeok}
        </h2>
        <ol data-slot="history" className="flex flex-col gap-2 text-sm">
          {o.history.map((h, i) => {
            // 담당자 정정은 상태 줄끼리 견준다(사건 줄 — 송장 수정 · 환불 — 은 상태가 그대로)
            const prev = o.history
              .slice(0, i)
              .findLast((x) => x.event === "status")
            const back =
              h.event === "status" && !!prev && wentBack(prev.status, h.status)
            return (
              <li
                key={`${h.event}-${h.status}-${i}`}
                data-reverse={back || undefined}
                data-event={h.event}
                className="flex gap-3"
              >
                <span className="w-40 shrink-0 text-muted tabular-nums">
                  {kstDateTime(h.at)}
                </span>
                <span className="break-keep">
                  {eventLabel(h, o.payment.method)}
                  {back && (
                    <span className="text-muted">
                      {" "}
                      {tx.damdangjaJeongjeong}
                    </span>
                  )}
                </span>
              </li>
            )
          })}
        </ol>
      </section>

      {staff.length > 0 && (
        <div data-print-hide>
          <StaffActions title={tc.damdangjaDongjak} actions={staff} />
        </div>
      )}
      <p
        data-print-hide
        className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm"
      >
        {/* 문의는 단추 모양(W2 3회차 지적 — 견적서와 같게) · 돌아가기는 글자 링크 */}
        <ButtonLink
          href={`/my/inquiries/new?orderId=${encodeURIComponent(o.id)}`}
          data-slot="order-inquiry"
          tone="outline"
          size="sm"
        >
          {tx.iJumunMunuihagi}
        </ButtonLink>
        <TextLink href="/my/orders">{tx.jumunNaeyeokeuro}</TextLink>
      </p>
    </CommandResultProvider>,
    o.number
  )
}

/** 이력 한 줄의 글(계약 1.10.0 OrderHistoryEvent — 상태 바뀜 밖의 일도) */
function eventLabel(
  h: OrderDetail["history"][number],
  method: OrderDetail["payment"]["method"]
): string {
  const to = orderStatusLabel(h.status, method)
  switch (h.event) {
    case "shipment_updated":
      return tx.songjangJeongboSujeong
    case "claim_rejected":
      return tx.yocheongGeojeolDolagam(josa(to, "으로/로"))
    case "claim_withdrawn":
      return tx.yocheongGeodumDolagam(josa(to, "으로/로"))
    case "refunded":
      return tx.hwanbulWanryo
    default:
      return to
  }
}

const CLAIM_WORD = { cancel: tc.chwiso, return: tc.banpum } as const

/** 지난 요청 결과(계약 1.10.0 lastClaim · 6-①) — 담당자 거절(사유) · 거래처가 거둠. 완료(done)는 요청 칸 · 상태가 이미 말한다 */
function LastClaim({ order: o }: { order: OrderDetail }) {
  const c = o.lastClaim
  if (!c || c.outcome === "done") return null
  const word = CLAIM_WORD[c.kind]
  const again =
    o.actions.includes("request_cancel") || o.actions.includes("request_return")
  return (
    <section
      aria-labelledby="od-last-claim"
      data-slot="last-claim"
      data-outcome={c.outcome}
      data-print-hide
      className={cn(
        "flex flex-col gap-2 rounded-(--card-radius) border bg-surface p-5",
        c.outcome === "rejected"
          ? "border-danger-soft-foreground/40"
          : "border-separator"
      )}
    >
      <h2 id="od-last-claim" className="font-bold">
        {c.outcome === "rejected" ? tx.yocheongi(word) : tx.yocheongeul(word)}
      </h2>
      {/* 이름 칸은 이름 폭만(auto) · 사이 12px(6차 검토 4 — 이름이 두세 글자뿐인데 5.5rem 칸 + 16px이라 값이 76px 떨어져 보였다.
          이 칸은 다른 dl과 한 줄에 옆으로 서지 않아 열을 맞출 짝이 없다) */}
      <DetailList>
        <dt className="text-muted">
          {c.outcome === "rejected" ? tx.geojeol : tx.geodunTtae}
        </dt>
        <dd className="tabular-nums">{kstDateTime(c.at)}</dd>
        {c.outcome === "rejected" && c.reason && (
          <>
            <dt className="text-muted">{tx.sayu}</dt>
            <dd data-slot="reject-reason" className="break-keep">
              {c.reason}
            </dd>
          </>
        )}
      </DetailList>
      <p className="text-sm break-keep text-muted">
        {again ? tx.pilyohamyeonDasi(word) : tx.gunggeumhanJeomeunI}
      </p>
    </section>
  )
}

/** 검토 상태 「요청 거절」 — 담당자 거절(어드민 adminRejectClaim)은 사용자 웹 목에서 만들 수 없어 이 주문을 그렇게 보인다(검토용) */
function rejectedView(o: OrderDetail): OrderDetail {
  const at = o.history.at(-1)?.at ?? o.placedAt
  return {
    ...o,
    lastClaim: {
      kind: "cancel",
      outcome: "rejected",
      reason: tx.imiChulgoJunbireulMachyeo,
      at,
    },
    history: [
      ...o.history,
      { status: "cancel_requested", at, event: "status" },
      { status: o.status, at, event: "claim_rejected" },
    ],
  }
}

/** 반품 기한 · 반품 불가 안내 — 출고된 주문만(A32 · A42) */
function ReturnNote({
  order: o,
  returnDays,
}: {
  order: OrderDetail
  returnDays: number | null
}) {
  if (o.status !== "shipped") return null
  const blocked = o.lines.some((l) => !l.returnable)
  if (blocked)
    return (
      <Alert status="default" data-slot="return-note">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.banpumhalSuEopneun}</Alert.Title>
          <Alert.Description>{tx.banpumBulgaPummokiDeuleo}</Alert.Description>
        </Alert.Content>
      </Alert>
    )
  if (o.returnDeadline && o.actions.includes("request_return"))
    return (
      <p data-slot="return-note" className="text-sm text-muted">
        {tx.banpumeun}
        {untilLabel(o.returnDeadline)}
        {tx.kkajiSincheonghalSu}
        {returnDays ? tx.chulgoilrobuteoIl(returnDays) : ""}
        {tx.gyohwaneunBatjiAnseupnida}
      </p>
    )
  return (
    <p data-slot="return-note" className="text-sm text-muted">
      {tx.banpumSincheongGihani}
    </p>
  )
}

const COLUMNS: TableColumn<Line>[] = [
  {
    key: "name",
    header: tc.pummok,
    isRowHeader: true,
    cell: (l) => (
      <span className="flex flex-col">
        <span className="inline-flex flex-wrap items-center gap-2 break-keep">
          {/* 7차 #3: 품목 이름 → 상품 상세(productId — 이름은 주문 때 얼린 값) */}
          <TextLink
            href={`/products/${encodeURIComponent(l.productId)}`}
            data-line-link
          >
            {l.name}
          </TextLink>
          {!l.returnable && (
            <StatusBadge
              status={tc.banpumBulga}
              tone={MARK_TONES.nonReturnable}
              data-mark="non-returnable"
            />
          )}
        </span>
        <span className="text-xs font-normal text-muted">
          {l.sku} · {l.spec} · {packLabel(l)}
        </span>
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
  {
    key: "price",
    header: tx.hwakjeongDanga,
    align: "end",
    cell: (l) => (
      <span data-slot="fixed-price" className="tabular-nums">
        {won(l.packPrice)}
      </span>
    ),
  },
  {
    key: "total",
    header: tc.geumaek,
    align: "end",
    cell: (l) => (
      <span className="font-semibold tabular-nums">{won(l.lineTotal)}</span>
    ),
  },
]

/** 앞 단계로 간 줄인가 — 바로잡기 둘(출고 준비 → 결제 완료 · 결제 완료 → 입금 대기 — 계약 v0.7 OrderStatus · CC-10) */
const FORWARD = ["awaiting_payment", "paid", "preparing", "shipped"]
function wentBack(
  from: OrderDetail["status"],
  to: OrderDetail["status"]
): boolean {
  const a = FORWARD.indexOf(from)
  const b = FORWARD.indexOf(to)
  return a >= 0 && b >= 0 && b < a
}
