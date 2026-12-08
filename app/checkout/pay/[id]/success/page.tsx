// 토스 결제창 성공에서 돌아온 쪽 — 질의 orderId · paymentKey · amount(토스 문서 guides/v2/payment-window/integration.md 「결제 인증이 성공했어요」)
// 승인 전에 질의 금액 · 주문 번호가 이 주문과 같은지 본다(같지 않으면 승인하지 않는다 — 승인하지 않은 인증은 10분 뒤 사라지고 출금되지 않는다)
// 이미 처리된 주문(다시 불러옴 · 뒤로 가기)은 주문 완료로 보낸다
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { PayFrame } from "@/components/checkout/pay-frame"
import { loginHref } from "@/components/my/guard"
import { PayReturn } from "@/components/checkout/pay-return"
import { one, type QueryRecord } from "@/components/kit/list-query"
import { getOrder } from "@/lib/api/server"
import { appCheckoutPayIdSuccessPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tx.gyeoljeHwakin }

export default async function Page(
  props: PageProps<"/checkout/pay/[id]/success">
) {
  const { id } = await props.params
  const sp = (await props.searchParams) as QueryRecord
  const order = await getOrder(id)
  if (!order.ok && order.status === 404) notFound()
  // 로그인하지 않았으면 로그인 뒤 이 주소(결제 결과 질의 그대로)로 돌아온다(W7 B16)
  if (!order.ok && order.status === 401) {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries(sp))
      for (const x of Array.isArray(v) ? v : v == null ? [] : [v])
        q.append(k, x)
    redirect(
      loginHref(
        `/checkout/pay/${encodeURIComponent(id)}/success${q.size ? `?${q}` : ""}`
      )
    )
  }
  if (!order.ok)
    return (
      <PayFrame order={null}>
        <p className="text-sm">{tc.jumuneulBulreooji}</p>
      </PayFrame>
    )
  const o = order.data
  const complete = `/orders/${o.id}/complete`
  if (!o.actions.includes("pay_card")) redirect(complete)

  const paymentKey = one(sp.paymentKey)
  const amount = Number(one(sp.amount))
  const same =
    !!paymentKey && one(sp.orderId) === o.number && amount === o.totals.total
  return (
    <PayFrame order={{ number: o.number, total: o.totals.total }}>
      {same ? (
        <PayReturn
          orderId={o.id}
          body={{ result: "success", paymentKey, amount, failReason: null }}
        />
      ) : (
        <p className="text-sm" role="alert" data-slot="pay-mismatch">
          {tx.gyeoljeJeongbogaIJumungwa}{" "}
          <TextLink href={complete}>{tx.jumuneuroDolagaDasi}</TextLink>
        </p>
      )}
    </PayFrame>
  )
}
