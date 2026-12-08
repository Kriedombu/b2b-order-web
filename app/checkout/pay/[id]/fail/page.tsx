// 토스 결제창 실패 · 사용자 취소에서 돌아온 쪽 — 질의 code · message(· orderId — 사용자 취소 PAY_PROCESS_CANCELED면 없음 · 토스 문서 「결제 인증이 실패했어요」)
// 취소면 result cancel · 그 밖은 fail + 사유 — PG를 부르지 않고 주문은 결제 대기로 남는다(A39). 이미 처리된 주문은 주문 완료로
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { PayFrame } from "@/components/checkout/pay-frame"
import { loginHref } from "@/components/my/guard"
import { PayReturn } from "@/components/checkout/pay-return"
import { one, type QueryRecord } from "@/components/kit/list-query"
import { getOrder } from "@/lib/api/server"
import { appCheckoutPayIdFailPage as tx, common as tc } from "@/lib/copy/ko"

export const metadata: Metadata = { title: tx.gyeoljeHwakin }

export default async function Page(
  props: PageProps<"/checkout/pay/[id]/fail">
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
        `/checkout/pay/${encodeURIComponent(id)}/fail${q.size ? `?${q}` : ""}`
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
  if (!o.actions.includes("pay_card")) redirect(`/orders/${o.id}/complete`)

  const code = one(sp.code) ?? ""
  // R15 — code가 없으면 토스가 보낸 주소가 아니다(토스 실패 주소는 늘 code · message — 문서 sdk/v2/error-codes 「failUrl」 · 추정: 손으로 연 주소 ·
  //   잘린 주소). 결과를 보내지 않고 주문으로 — 결제 대기 그대로 · 거기서 다시 결제할 수 있다
  if (!code) redirect(`/orders/${o.id}/complete`)
  const canceled = code === "PAY_PROCESS_CANCELED"
  // 사유는 200자까지(R15 — 주소의 글을 그대로 저장 · 메일에 싣지 않게. 글자 단위로 자른다)
  const message = [...(one(sp.message) ?? "")].slice(0, 200).join("")
  return (
    <PayFrame order={{ number: o.number, total: o.totals.total }}>
      <PayReturn
        orderId={o.id}
        body={{
          result: canceled ? "cancel" : "fail",
          paymentKey: null,
          amount: o.totals.total,
          failReason: canceled
            ? tx.gyeoljechangeul
            : message || tx.kadeuGyeoljegaDoeji,
        }}
      />
    </PayFrame>
  )
}
