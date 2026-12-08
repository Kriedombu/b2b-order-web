// 같은 견적으로 다시 주문(계약 1.10.0 9-⑤ · 결정 ⑧) — 견적에서 온 주문이 취소(canceled · auto_canceled)되면 견적은 견적서 발행으로 돌아간다.
// 그 견적을 지금 주문으로 전환할 수 있으면(유효기한 안 · 품목 모두 주문 가능 — 계약 canConvert) 주문 상세 행동 줄에 주문서 링크를 둔다.
// 기한이 지났거나 품목이 막혔으면 그리지 않는다(견적서 보기 링크는 품목 칸 안내에 그대로 있다)

import { getQuote } from "@/lib/api/server"
import type { OrderDetail } from "@/lib/api/types"
import { componentsQuotesRequoteLink as tx } from "@/lib/copy/ko"
import { ButtonLink } from "@/components/kit/button-link"

export async function RequoteLink({ order: o }: { order: OrderDetail }) {
  if (!o.quoteId || (o.status !== "canceled" && o.status !== "auto_canceled"))
    return null
  const q = await getQuote(o.quoteId)
  if (!q.ok || !q.data.canConvert) return null
  return (
    <ButtonLink
      href={`/checkout?quote=${encodeURIComponent(q.data.id)}`}
      data-slot="requote"
      size="lg"
    >
      {tx.gateunGyeonjeokeuroDasi}
    </ButtonLink>
  )
}
