// U25 문의하기 — ?productId= · ?orderId=로 붙인 상품 · 주문(A23 — 상세 · 주문 상세에서 넘어온다). 붙인 것이 없거나 남의 주문이면 붙이지 않는다
// ?quoteId=는 붙이지 않고(계약 InquiryRequest에 견적 칸이 없다) 제목 · 내용 처음 값을 채운다 — 견적 번호 · 주문할 수 없는 품목 · 이유 · 원하는 처리
//   (W2 3회차 — 「제품명 + 문의」 제목은 구분하기 어렵다 · 사용자 2026-10-25)
import type { Metadata } from "next"
import Link from "next/link"

import { PageCrumbs } from "@/components/kit/page-crumbs"
import { one } from "@/components/kit/list-query"
import { loginHref } from "@/components/my/guard"
import { EmptyBlock } from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { InquiryForm } from "@/components/support/inquiry-form"
import { getMe, getOrder, getProduct, getQuote } from "@/lib/api/server"
import type { QuoteDetail } from "@/lib/api/types"
import { appMyInquiriesNewPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.munuihagi }

export default async function Page(props: PageProps<"/my/inquiries/new">) {
  const sp = await props.searchParams
  const pid = one(sp.productId)
  const oid = one(sp.orderId)
  const qid = one(sp.quoteId)
  const me = await getMe()
  const here = `/my/inquiries/new${pid ? `?productId=${encodeURIComponent(pid)}` : oid ? `?orderId=${encodeURIComponent(oid)}` : qid ? `?quoteId=${encodeURIComponent(qid)}` : ""}`
  const [product, order, quote] = await Promise.all([
    pid ? getProduct(pid) : null,
    oid && me.ok ? getOrder(oid) : null,
    qid && me.ok && !pid && !oid ? getQuote(qid) : null,
  ])
  const draft = quote?.ok ? quoteDraft(quote.data) : null
  // 거래처에 열리지 않은 상품(PRODUCT_NOT_OFFERED)도 문의는 된다 — 이름은 몰라도 id는 붙인다
  const productLabel = product?.ok
    ? product.data.name
    : pid &&
        product?.status === 404 &&
        "code" in product.problem &&
        product.problem.code === "PRODUCT_NOT_OFFERED"
      ? pid
      : null
  const attached = order?.ok
    ? {
        kind: tc.jumun,
        label: tx.jumun(order.data.number),
        href: `/my/orders/${order.data.id}`,
      }
    : productLabel
      ? { kind: tc.sangpum, label: productLabel, href: `/products/${pid}` }
      : null

  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[
          { title: tc.hom, href: "/" },
          { title: tc.maipeiji, href: "/my" },
          { title: tc.naeMunui, href: "/my/inquiries" },
          { title: tc.munuihagi },
        ]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">{tc.munuihagi}</h1>
      {!me.ok ? (
        <EmptyBlock
          title={tx.rogeuinhamyeonMunuireul}
          text={tx.dapbyeoneunMaipeijiNae}
          action={{ label: tc.rogeuin, href: loginHref(here) }}
        />
      ) : (
        <div className="flex max-w-3xl flex-col gap-4">
          {draft && quote?.ok && (
            <p data-slot="from-quote" className="text-sm">
              <TextLink href={`/my/quotes/${quote.data.id}`}>
                {tx.gyeonjeok}
                {quote.data.number}
              </TextLink>
              {tx.uiNaeyongeulJemokNaeyonge}
            </p>
          )}
          {attached && (
            <p data-slot="attached" className="text-sm">
              {tx.gwanryeon}
              {attached.kind}:{" "}
              <TextLink href={attached.href}>{attached.label}</TextLink> ·{" "}
              <Link
                href="/my/inquiries/new"
                className="text-muted underline underline-offset-4"
              >
                {tx.yeongyeolAnHam}
              </Link>
            </p>
          )}
          <InquiryForm
            productId={attached?.kind === tc.sangpum ? (pid ?? null) : null}
            orderId={attached?.kind === tc.jumun ? (oid ?? null) : null}
            subject={
              draft?.subject ?? (attached ? tx.munui(attached.label) : "")
            }
            body={draft?.body ?? ""}
          />
        </div>
      )}
    </Container>
  )
}

const NOTICE_TEXT = {
  stock_short: tc.jaegogaMojarapnida,
  unavailable: tc.panmaeJungjidoen,
} as const

/** 견적에서 온 문의의 처음 값 — 주문할 수 없는 품목이 있으면 품목 · 이유 · 원하는 처리(B2B 견적은 담당자가 대체 품목 · 수량을 고쳐 다시 낸다 — 업체 문서 · 해석) */
function quoteDraft(q: QuoteDetail) {
  const stuck = q.lines.filter((l) => l.notice !== "none")
  if (!stuck.length) return { subject: tx.gyeonjeokMunui(q.number), body: "" }
  return {
    subject: tx.gyeonjeokJumunhalSuEopneun(q.number, stuck.length),
    body: [
      tx.gyeonjeokUiPummokJung(q.number),
      ...stuck.map((l) =>
        tx.mukeum(
          l.name,
          l.sku,
          l.quantity,
          l.notice === "none" ? "" : NOTICE_TEXT[l.notice]
        )
      ),
      "",
      tx.wonhaneunCheoriPilyohan,
      // 판매가 끝난 품목에는 입고가 없다 — 재고가 모자란 품목이 있을 때만
      ...(stuck.some((l) => l.notice === "stock_short")
        ? [tx.ipgoYejeongilAnnae]
        : []),
      tx.daecheSangpumJean,
      tx.iPummokeulSakjehageona,
    ].join("\n"),
  }
}
