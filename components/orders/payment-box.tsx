// 결제 칸 — 결제 대기 주문의 다음 할 일(A39): 무통장은 계좌 · 금액 · 기한(A10 · A40), 카드는 실패 사유 + 다시 결제(계약 actions의 pay_card)
// 주문 완료(U07) · 주문 상세(U12)가 같이 쓴다. 결제 대기가 아니면 그리지 않는다
// PaymentRecord — 결제 뒤 기록(주문 상세): 카드 영수증 링크(계약 1.10.0 receiptUrl · 단골-15 · 새 결제부터 — 결정 ⑯) · 환불 금액 · 일시(refundAmount · refundedAt — 단골-08 · ⑮)
import { Alert } from "@heroui/react"
import { ExternalLinkIcon } from "lucide-react"

import { PayCardButton } from "@/components/checkout/pay-card-button"
import { deadlineLabel, kstDateTime } from "@/components/order/format"
import { won } from "@/components/product/format"
import type { OrderDetail } from "@/lib/api/types"
import { componentsOrdersPaymentBox as tx, common as tc } from "@/lib/copy/ko"
import { DetailList } from "@/components/kit/detail-list"
import { textLinkClass } from "@/components/kit/text-link"
import { cn } from "@/lib/utils"

/** 결제 칸 — 무통장 대기 · 카드 대기 · 실패만(완료 · 그 밖은 주문 내용에) */
export function PaymentBox({ order: o }: { order: OrderDetail }) {
  const p = o.payment
  if (o.status !== "awaiting_payment") return null
  if (p.method === "transfer" && p.depositTo)
    return (
      <section
        aria-labelledby="done-transfer"
        data-slot="transfer-guide"
        className="flex flex-col gap-3 rounded-(--card-radius) border-2 border-accent bg-surface p-5"
      >
        <h2 id="done-transfer" className="font-bold">
          {tx.ipgeumAnnae}
        </h2>
        <DetailList className="text-base">
          <dt className="text-sm text-muted">{tx.ipgeumGyejwa}</dt>
          <dd
            data-slot="deposit-account"
            className="font-semibold tabular-nums"
          >
            {p.depositTo.bank} {p.depositTo.number}
            <span className="block text-sm font-normal text-muted">
              {tx.yegeumju}
              {p.depositTo.holder}
            </span>
          </dd>
          <dt className="text-sm text-muted">{tx.ipgeumGeumaek}</dt>
          <dd
            data-slot="deposit-amount"
            className="text-lg font-bold tabular-nums"
          >
            {won(p.amount)}
          </dd>
          {p.deadline && (
            <>
              <dt className="text-sm text-muted">{tx.ipgeumGihan}</dt>
              <dd data-slot="deposit-deadline" className="font-semibold">
                {deadlineLabel(p.deadline)}
                {tx.kkaji}
              </dd>
            </>
          )}
        </DetailList>
        {/* 11-① — 담당자가 입금을 주문에 맞춰 찾는 단서 */}
        <p
          data-slot="deposit-name"
          className="text-sm font-semibold break-keep"
        >
          {tx.ipgeumjamyeongeJumunbeonho}
          {o.number}
          {tx.reulIpryeokhaeJusipsio}
        </p>
        <p className="text-sm break-keep text-muted">
          {tx.gihaniJinamyeonJumuni}
        </p>
      </section>
    )
  if (p.method === "card")
    return (
      <section
        aria-labelledby="done-card"
        data-slot="card-pending"
        className="flex flex-col gap-3 rounded-(--card-radius) border border-border bg-surface p-5"
      >
        <h2 id="done-card" className="font-bold">
          {tc.kadeuGyeolje}
        </h2>
        {p.status === "failed" && (
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{tx.gyeoljegaDoejiAnatseupnida}</Alert.Title>
              <Alert.Description>
                {p.failReason ?? tx.kadeusagaGyeoljereul}
                {tx.dareunKadeuroDasi}
              </Alert.Description>
            </Alert.Content>
          </Alert>
        )}
        <p className="text-sm break-keep">
          {tx.gyeoljeGeumaek}
          <strong className="tabular-nums">{won(p.amount)}</strong>
          {p.deadline && (
            <>
              {" "}
              · {deadlineLabel(p.deadline)}
              {tx.kkajiGyeoljehajiAneumyeon}
            </>
          )}
        </p>
        {o.actions.includes("pay_card") ? (
          <PayCardButton orderId={o.id} />
        ) : (
          <p className="text-sm text-muted">{tx.gyeoljeGihaniJina}</p>
        )}
      </section>
    )
  return null
}

/** 결제 뒤 기록 — 카드 영수증 · 환불 금액 · 일시가 있을 때만(주문 상세) */
export function PaymentRecord({ order: o }: { order: OrderDetail }) {
  const p = o.payment
  if (!p.receiptUrl && p.refundAmount == null) return null
  return (
    <section
      aria-labelledby="od-payment"
      data-slot="payment-record"
      className="flex flex-col gap-3 rounded-(--card-radius) border border-border bg-surface p-5"
    >
      <h2 id="od-payment" className="font-bold">
        {p.refundAmount != null ? tx.gyeoljeHwanbul : tc.gyeolje}
      </h2>
      {p.receiptUrl && (
        <p data-print-hide className="text-sm">
          <a
            href={p.receiptUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-slot="card-receipt"
            className={cn("inline-flex items-center gap-1", textLinkClass)}
          >
            {tx.kadeuYeongsujeungBogi}
            <ExternalLinkIcon aria-hidden className="size-3.5" />
            <span className="sr-only">{tc.saeChang}</span>
          </a>
          <span className="block text-xs text-muted">
            {tx.gyeoljeDaehaengsaga}
          </span>
        </p>
      )}
      {p.refundAmount != null && (
        <DetailList data-slot="refund-info">
          <dt className="text-muted">{tx.hwanbulGeumaek}</dt>
          <dd className="font-semibold tabular-nums">{won(p.refundAmount)}</dd>
          {p.refundedAt && (
            <>
              <dt className="text-muted">{tx.hwanbulIlsi}</dt>
              <dd className="tabular-nums">{kstDateTime(p.refundedAt)}</dd>
            </>
          )}
        </DetailList>
      )}
    </section>
  )
}
