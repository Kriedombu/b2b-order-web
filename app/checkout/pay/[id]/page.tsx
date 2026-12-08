// 카드 결제 창 — 계약 startCardPayment가 돌려준 checkoutUrl. 사이트 셸(머리글 · 바닥글) 없이 그린다
//   일반 빌드: 토스페이먼츠 결제창(구버전)을 바로 띄운다 → 돌아오는 쪽 ./success · ./fail(W2 판정 T1 ~ T3 · 2026-10-25)
//   검토 모드: 목 결제 창(결과 셋을 사람이 고름 — 판정 표 · 연기 시험이 토스 없이 돈다 · 백엔드 「키 없는 success = 검토 모드 시험 결제」와 짝 · T4)
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { MockPayWindow } from "@/components/checkout/mock-pay-window"
import { loginHref } from "@/components/my/guard"
import { PayFrame } from "@/components/checkout/pay-frame"
import { TossPayWindow } from "@/components/checkout/toss-pay-window"
import { REVIEW_MODE } from "@/components/review/mode"
import { getOrder } from "@/lib/api/server"
import { deadlineLabel } from "@/components/order/format"
import { PaymentBox } from "@/components/orders/payment-box"
import type { OrderDetail } from "@/lib/api/types"
import { appCheckoutPayIdPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = {
  title: REVIEW_MODE ? tx.gyeoljechangSiheom : tc.kadeuGyeolje,
}

export default async function Page(props: PageProps<"/checkout/pay/[id]">) {
  const { id } = await props.params
  const order = await getOrder(id)
  if (!order.ok && order.status === 404) notFound()
  // 로그인하지 않았으면 로그인 뒤 이 결제창으로 돌아온다(W7 B16 — 전에는 글만 있고 길이 없었다)
  if (!order.ok && order.status === 401)
    redirect(loginHref(`/checkout/pay/${encodeURIComponent(id)}`))
  const o = order.ok ? order.data : null
  const transfer =
    o?.payment.method === "transfer" && o.status === "awaiting_payment"

  return (
    <PayFrame
      note={REVIEW_MODE ? tx.siheomGyeoljechangSiljero : undefined}
      title={transfer ? tc.mutongjangIpgeum : undefined}
      order={o && { number: o.number, total: o.totals.total }}
    >
      {!o ? (
        <p className="text-sm">{tc.jumuneulBulreooji}</p>
      ) : !o.actions.includes("pay_card") ? (
        // R40 — 무통장 주문이면 입금 안내, 그 밖은 지금 상태의 사유 하나
        <>
          <p data-slot="pay-unavailable" className="text-sm break-keep">
            {transfer ? tx.mutongjangJumuniraKadeu : notPayable(o)}{" "}
            <TextLink href={`/orders/${o.id}/complete`}>
              {tc.jumuneuroDolagagi}
            </TextLink>
          </p>
          {transfer && <PaymentBox order={o} />}
        </>
      ) : REVIEW_MODE ? (
        <MockPayWindow orderId={o.id} amount={o.totals.total} />
      ) : (
        <TossPayWindow
          orderId={o.id}
          orderNumber={o.number}
          orderName={
            o.lineCount > 1
              ? tx.oeGeon(o.firstLineName, o.lineCount - 1)
              : o.firstLineName
          }
          amount={o.totals.total}
          deadline={
            o.payment.deadline ? deadlineLabel(o.payment.deadline) : null
          }
        />
      )}
    </PayFrame>
  )
}

/** 카드로 결제할 수 없는 사유 하나(R40 — 전에는 「이미 결제됨 · 취소 · 기한 지남」 셋을 늘어놓았다) */
function notPayable(o: OrderDetail): string {
  if (o.status === "cancel_requested") return tx.chwisoreulYocheonghan
  if (o.status === "canceled" || o.status === "auto_canceled")
    return tx.chwisodoenJumunipnida
  if (o.status === "awaiting_payment") return tx.gyeoljeGihaniJina
  if (o.payment.status === "refund_pending" || o.payment.status === "refunded")
    return tx.hwanbulhanJumunipnida
  return tx.imiGyeoljehanJumunipnida
}
