// U06 주문서 — 장바구니에서, 또는 견적서 전환(?quote=<id> — U10 · 견적 단가 · 수량 그대로 — A8 · A9 · W2 결정 2026-10-24).
// 거래처만 — 손님은 로그인 안내, 승인 전은 가입 상태 안내. 전환할 수 없는 견적(견적서 전 · 기한 지남 · 이미 전환)은 이유 + 견적서로
// 배송지 처음 값: 지난 주문의 배송지 → 없으면 회사 주소 + 담당자(우편번호는 비움 — 회사 정보에 없다 · 사용자 결정 2026-10-24)
// 칸 · 결제 수단 · 제출은 components/checkout/checkout-form.tsx — 줄은 출처마다 이 파일이 CheckoutItem으로 바꾼다
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import {
  type CheckoutItem,
  CheckoutForm,
} from "@/components/checkout/checkout-form"
import { CHECKOUT_STATES } from "@/components/checkout/states"
import { one } from "@/components/kit/list-query"
import { QUOTE_STATUS_LABEL } from "@/components/order/format"
import { packLabel, won } from "@/components/product/format"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import {
  getCart,
  getMe,
  getOrder,
  getQuote,
  getSettings,
  listOrders,
} from "@/lib/api/server"
import type { Address, Cart, Me, QuoteDetail, Settings } from "@/lib/api/types"
import { loginHref, PreApprovalBlock } from "@/components/my/guard"
import { appCheckoutPage as tx, common as tc } from "@/lib/copy/ko"

export const metadata: Metadata = { title: tc.jumunseo }

export default async function Page(props: PageProps<"/checkout">) {
  const sp = await props.searchParams
  const state = reviewState(CHECKOUT_STATES, one(sp.state))
  const quoteId = one(sp.quote)
  const [me, settings] = await Promise.all([getMe(), getSettings()])

  let title: string = tc.jumunseo
  let lead: string | null = null
  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={2} label={tx.jumunseoreulBulreooneun} />
  else if (!me.ok)
    body = (
      <EmptyBlock
        title={tx.rogeuinhamyeonJumunhalSu}
        text={tx.jumuneunGeoraecheo}
        action={{
          label: tc.rogeuin,
          href: loginHref(
            quoteId
              ? `/checkout?quote=${encodeURIComponent(quoteId)}`
              : "/checkout"
          ),
        }}
      />
    )
  else if (me.data.status !== "approved")
    body = (
      <PreApprovalBlock
        me={me.data}
        title={tx.gaipSeunginDwieJumunhalSu}
        text={tx.georaecheoSeungini}
      />
    )
  else if (quoteId) {
    const quote = state === "error" ? null : await getQuote(quoteId)
    if (quote && !quote.ok && quote.status === 404) notFound()
    title = tx.jumunseoGyeonjeokJeonhwan
    if (!quote?.ok || !settings.ok)
      body = (
        <ErrorBlock
          title={tx.jumunseoreulBulreooji}
          text={tc.jamsiDwiDasiSidohae}
          retryHref={`/checkout?quote=${encodeURIComponent(quoteId)}`}
        />
      )
    else if (
      quote.data.status !== "offered" ||
      !quote.data.totals ||
      (!quote.data.canConvert &&
        quote.data.lines.every((l) => l.notice === "none"))
    )
      body = (
        <EmptyBlock
          title={tx.iGyeonjeokeunJumuneuro(
            QUOTE_STATUS_LABEL[quote.data.status]
          )}
          text={notConvertible(quote.data)}
          action={{
            label: tx.gyeonjeokseoBogi,
            href: `/my/quotes/${quote.data.id}`,
          }}
        />
      )
    else {
      // 도착한 견적서에 주문할 수 없는 품목(계약 v0.6 notice)이 있으면 주문서는 보이되 주문하기를 막고 이유 — 장바구니와 같은 모양(W2 판정 2회차 5번)
      const stuck = quote.data.lines.filter((l) => l.notice !== "none").length
      lead = tx.gyeonjeokseoUiPummok(quote.data.number)
      body = await form(me.data, settings.data, {
        items: quote.data.lines.map(quoteItem),
        totals: quote.data.totals,
        orderable: quote.data.canConvert || {
          title: tx.jumunhalSuEopneunPummoki(stuck),
          text: tx.gyeonjeokDwieJaegoga,
        },
        source: { kind: "quote", quoteId: quote.data.id },
        back: { href: `/my/quotes/${quote.data.id}`, label: tx.gyeonjeokseoro },
      })
    }
  } else {
    const cart = state === "error" ? null : await getCart()
    if (!cart?.ok || !settings.ok)
      body = (
        <ErrorBlock
          title={tx.jumunseoreulBulreooji}
          text={tc.jamsiDwiDasiSidohae}
          retryHref="/checkout"
        />
      )
    else if (!cart.data.lines.length) {
      // 카드 결제창에서 뒤로 오면 장바구니는 주문으로 이미 비었다 — 결제를 마치지 않은 카드 주문으로 가는 길(W7 N2-1 · 결정 R07)
      const waiting = await listOrders({ status: "awaiting_payment", size: 5 })
      const card = waiting.ok
        ? waiting.data.items.find((o) => o.payment.method === "card")
        : undefined
      body = card ? (
        <EmptyBlock
          title={tx.gyeoljereulMachijiAneun}
          text={tx.jumunIKadeuGyeoljeDaegi(card.number, won(card.total))}
          action={{
            label: tx.gyeoljeIeoseoHagi,
            href: `/orders/${card.id}/complete`,
          }}
        />
      ) : (
        <EmptyBlock
          title={tx.jumunhalSangpumi}
          text={tx.jangbagunigaBieotseupnida}
          action={{ label: tc.sangpumBoreoGagi, href: "/products" }}
        />
      )
    } else {
      const stuck = cart.data.lines.filter(
        (l) =>
          l.notice === "stock_short" ||
          l.notice === "unavailable" ||
          l.notice === "qty_rule"
      ).length
      body = await form(me.data, settings.data, {
        items: cart.data.lines.map(cartItem),
        totals: cart.data.totals,
        orderable: cart.data.orderable || {
          title: tx.jumunhalSuEopneunSangpumi(stuck),
          text: tx.jaegogaMojarageonaPanmae,
        },
        source: { kind: "cart" },
        back: { href: "/cart", label: tx.jangbagunieseoSujeong },
      })
    }
  }

  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {lead && (
          <p data-slot="checkout-lead" className="text-sm text-muted">
            {lead}
          </p>
        )}
      </div>
      {body}
    </Container>
  )
}

type Source = Pick<
  React.ComponentProps<typeof CheckoutForm>,
  "items" | "totals" | "orderable" | "source" | "back"
>

async function form(me: Me, settings: Settings, src: Source) {
  const last = await lastShipping()
  return (
    <CheckoutForm
      {...src}
      shipping={
        last ?? {
          receiver: me.manager.name,
          phone: me.manager.phone,
          zip: "",
          address: me.company.address,
          detail: null,
        }
      }
      shippingFrom={last ? "last" : "company"}
      permissions={me.permissions}
      deadlineDays={settings.transferDeadlineDays}
      depositAccount={settings.depositAccount}
      documents={settings.documents}
    />
  )
}

function cartItem(l: Cart["lines"][number]): CheckoutItem {
  const p = l.product
  return {
    id: p.id,
    quantity: l.quantity,
    packPrice: p.price?.packPrice ?? 0,
    name: p.name,
    detail: tx.mukeum(
      p.sku,
      packLabel(p),
      l.quantity,
      p.price ? ` × ${won(p.price.packPrice)}` : ""
    ),
    lineTotal: l.lineTotal,
    returnable: p.returnable,
    note:
      l.notice === "price_changed"
        ? {
            text: tx.dameulTtaeEseoGagyeoki(won(l.pricedAt ?? 0)),
            tone: "warning",
          }
        : l.notice === "stock_short"
          ? { text: tc.jaegogaMojarapnida, tone: "danger" }
          : l.notice === "unavailable"
            ? { text: tx.jumunhalSuEopneun, tone: "danger" }
            : l.notice === "qty_rule"
              ? {
                  // 계약 1.10.0 D21 — 담은 뒤 MOQ · 주문 단위가 바뀜(주문하면 QTY_RULE)
                  text: tx.suryangiJumunGijuneMatji(p.moq, p.step),
                  tone: "danger",
                }
              : undefined,
  }
}

function quoteItem(l: QuoteDetail["lines"][number]): CheckoutItem {
  const price = l.quotedPackPrice ?? 0
  return {
    id: l.productId,
    quantity: l.quantity,
    packPrice: price,
    name: l.name,
    detail: tx.mukeumGyeonjeokDanga(
      l.sku,
      packLabel(l),
      l.quantity,
      won(price)
    ),
    lineTotal: price * l.quantity,
    note:
      l.notice === "stock_short"
        ? { text: tc.jaegogaMojarapnida, tone: "danger" }
        : l.notice === "unavailable"
          ? { text: tc.panmaeJungjidoen, tone: "danger" }
          : undefined,
  }
}

function notConvertible(q: QuoteDetail) {
  if (q.status === "requested") return tx.damdangjagaAjik
  if (q.status === "converted") return tx.imiJumuneuroJeonhwandoen
  if (q.status === "expired") return tx.yuhyogihaniJinaGeuDangaro
  return tx.gyeonjeokseoreulDasi
}

/** 지난 주문의 배송지 — 주문이 없거나 읽지 못하면 null */
async function lastShipping(): Promise<Address | null> {
  const recent = await listOrders({ size: 1 })
  const first = recent.ok ? recent.data.items[0] : undefined
  if (!first) return null
  const order = await getOrder(first.id)
  return order.ok ? order.data.shipping : null
}
