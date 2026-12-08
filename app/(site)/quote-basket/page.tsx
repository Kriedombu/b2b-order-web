// U08 견적함 = 견적 요청 작성 — 담은 품목 · 수량(가격 없이) + 메모 → 견적 요청(R24 · A8). 견적 권한이 있는 등급만(A18)
// 손님은 로그인 안내, 승인 전은 가입 상태 안내, 권한 없는 등급(다온)은 안내 한 줄. 줄 · 메모 · 요청은 components/quotes/basket-view.tsx
import type { Metadata } from "next"

import { BasketView } from "@/components/quotes/basket-view"
import { BASKET_STATES } from "@/components/quotes/states"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { loginHref, PreApprovalBlock } from "@/components/my/guard"
import { getMe, getQuoteBasket } from "@/lib/api/server"
import { appQuoteBasketPage as tx, common as tc } from "@/lib/copy/ko"

export const metadata: Metadata = { title: tc.gyeonjeokham }

export default async function Page(props: PageProps<"/quote-basket">) {
  const state = reviewState(BASKET_STATES, (await props.searchParams).state)
  const [me, basket] = await Promise.all([getMe(), getQuoteBasket()])

  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={2} label={tx.gyeonjeokhameulBulreooneun} />
  else if (!me.ok)
    body = (
      <EmptyBlock
        title={tx.rogeuinhamyeonGyeonjeokeul}
        text={tx.gyeonjeokhameunGeoraecheo}
        action={{ label: tc.rogeuin, href: loginHref("/quote-basket") }}
      />
    )
  else if (me.data.status !== "approved")
    body = <PreApprovalBlock me={me.data} text={tc.georaecheoSeungini2} />
  else if (!me.data.permissions.quote)
    body = (
      <EmptyBlock
        title={tx.iDeunggeupeunGyeonjeok}
        text={tx.georaecheoGagyeokeuroBaro}
        action={{ label: tc.munuihagi, href: "/my/inquiries/new" }}
      />
    )
  else if (state === "error" || !basket.ok)
    body = (
      <ErrorBlock
        title={tx.gyeonjeokhameulBulreooji}
        text={tc.jamsiDwiDasiSidohae}
        retryHref="/quote-basket"
      />
    )
  else
    body = (
      <BasketView initial={state === "empty" ? { lines: [] } : basket.data} />
    )

  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold md:text-3xl">{tc.gyeonjeokham}</h1>
        <p className="text-sm text-muted">{tx.dameunPummokSuryangeuro}</p>
      </div>
      {body}
    </Container>
  )
}
