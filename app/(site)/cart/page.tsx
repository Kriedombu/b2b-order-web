// U04 장바구니 — 거래처만(A30 · 손님은 가격도 못 본다 — A1). 손님은 로그인 안내, 승인 전은 가입 상태 안내
// 줄 · 합계 · 주문서로 · 견적 요청으로는 components/cart/cart-view.tsx(줄마다 고치는 명령)
import type { Metadata } from "next"

import { CartView } from "@/components/cart/cart-view"
import { CART_STATES } from "@/components/cart/states"
import { REVIEW_MODE, reviewState } from "@/components/review/mode"
import { StaffActions } from "@/components/review/staff-actions"
import { cartStaff } from "@/components/review/staff-plans"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { loginHref, PreApprovalBlock } from "@/components/my/guard"
import { getCart, getMe } from "@/lib/api/server"
import { appCartPage as tx, common as tc } from "@/lib/copy/ko"

export const metadata: Metadata = { title: tc.jangbaguni }

export default async function Page(props: PageProps<"/cart">) {
  const state = reviewState(CART_STATES, (await props.searchParams).state)
  const [me, cart] = await Promise.all([getMe(), getCart()])

  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={3} label={tx.jangbagunireulBulreooneun} />
  else if (!me.ok)
    body = (
      <EmptyBlock
        title={tx.rogeuinhamyeon}
        text={tx.jangbagunineunGeoraecheo}
        action={{ label: tc.rogeuin, href: loginHref("/cart") }}
      />
    )
  else if (me.data.status !== "approved")
    body = <PreApprovalBlock me={me.data} text={tx.georaecheoSeungini} />
  else if (state === "error" || !cart.ok)
    body = (
      <ErrorBlock
        title={tx.jangbagunireulBulreooji}
        text={tc.jamsiDwiDasiSidohae}
        retryHref="/cart"
      />
    )
  else
    body = (
      <CartView
        initial={
          state === "empty"
            ? { ...cart.data, lines: [], orderable: false }
            : cart.data
        }
        canQuote={me.data.permissions.quote}
      />
    )
  const staff =
    REVIEW_MODE &&
    state !== "empty" &&
    me.ok &&
    cart.ok &&
    me.data.status === "approved"
      ? cartStaff(cart.data)
      : []

  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <h1 className="text-2xl font-bold md:text-3xl">{tc.jangbaguni}</h1>
      {body}
      {staff.length > 0 && (
        <StaffActions title={tx.sangpumJumunDanwi} actions={staff} />
      )}
    </Container>
  )
}
