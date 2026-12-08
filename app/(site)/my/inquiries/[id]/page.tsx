// U25 내 문의 하나 — 제목 · 남긴 때 · 내용 · 붙인 상품 · 주문 링크 · 답변(없으면 기다리는 중). ?new=1이면 맨 위에 「남겼어요」
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Alert } from "@heroui/react"
import { StatusBadge } from "@/components/kit/status-badge"
import { INQUIRY_TONES } from "@/components/order/status-tones"

import { PageCrumbs } from "@/components/kit/page-crumbs"
import { loginHref } from "@/components/my/guard"
import { kstDateTime } from "@/components/order/format"
import { EmptyBlock, ErrorBlock } from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getInquiry, getMe, getOrder, getProduct } from "@/lib/api/server"
import { appMyInquiriesIdPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.naeMunui }

export default async function Page(props: PageProps<"/my/inquiries/[id]">) {
  const [{ id }, sp] = await Promise.all([props.params, props.searchParams])
  const me = await getMe()
  const crumbs = (
    <PageCrumbs
      items={[
        { title: tc.hom, href: "/" },
        { title: tc.maipeiji, href: "/my" },
        { title: tc.naeMunui, href: "/my/inquiries" },
        { title: tc.munui },
      ]}
    />
  )
  if (!me.ok)
    return (
      <Container className="flex flex-col gap-6 py-6 md:py-8">
        {crumbs}
        <EmptyBlock
          title={tx.rogeuinhamyeonMunuireulBol}
          text={tx.munuineunGeoraecheo}
          action={{ label: tc.rogeuin, href: loginHref(`/my/inquiries/${id}`) }}
        />
      </Container>
    )
  const q = await getInquiry(id)
  if (!q.ok && q.status === 404) notFound()
  if (!q.ok)
    return (
      <Container className="flex flex-col gap-6 py-6 md:py-8">
        {crumbs}
        <ErrorBlock
          title={tx.munuireulBulreooji}
          text={tc.jamsiDwiDasiSidohae2}
          retryHref={`/my/inquiries/${id}`}
        />
      </Container>
    )
  const d = q.data
  const [product, order] = await Promise.all([
    d.productId ? getProduct(d.productId) : null,
    d.orderId ? getOrder(d.orderId) : null,
  ])
  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      {crumbs}
      {sp.new === "1" && (
        <Alert status="success" data-slot="inquiry-sent">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{tx.munuiga}</Alert.Title>
            <Alert.Description>
              {/* 문의 답은 메일을 보내지 않는다(W8 개선 왕복-08 · 백엔드 W7-질문 Q46 「두 화면 문구를 맞춘다」 — 어드민 「알림은 가지 않습니다」) */}
              {tx.dapbyeoniDeungrokdoemyeonI}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold break-keep md:text-3xl">
            {d.subject}
          </h1>
          <StatusBadge
            status={
              d.status === "answered" ? tx.dapbyeonWanryo : tx.dapbyeonDaegi
            }
            tone={
              INQUIRY_TONES[d.status === "answered" ? "answered" : "waiting"]
            }
            data-mark={`inquiry-${d.status}`}
          />
        </div>
        <p className="text-sm text-muted">
          {tx.jakseongil}
          {kstDateTime(d.createdAt)}
          {d.productId && (
            <>
              {" "}
              {tx.sangpum}{" "}
              <TextLink href={`/products/${d.productId}`}>
                {product?.ok ? product.data.name : d.productId}
              </TextLink>
            </>
          )}
          {d.orderId && (
            <>
              {" "}
              {tx.jumun}{" "}
              <TextLink href={`/my/orders/${d.orderId}`}>
                {order?.ok ? order.data.number : d.orderId}
              </TextLink>
            </>
          )}
        </p>
      </div>
      <section
        aria-labelledby="iq-body"
        className="flex max-w-3xl flex-col gap-2 rounded-(--card-radius) border border-border bg-surface p-5"
      >
        <h2 id="iq-body" className="text-sm font-bold text-muted">
          {tx.munuiNaeyong}
        </h2>
        <p className="leading-relaxed break-keep whitespace-pre-line">
          {d.body}
        </p>
      </section>
      <section
        aria-labelledby="iq-answer"
        data-slot="answer"
        className="flex max-w-3xl flex-col gap-2 rounded-(--card-radius) border border-border bg-surface p-5"
      >
        <h2 id="iq-answer" className="text-sm font-bold text-muted">
          {tx.dapbyeon}
          {d.answeredAt ? ` · ${kstDateTime(d.answeredAt)}` : ""}
        </h2>
        {d.answer ? (
          <>
            <p className="leading-relaxed break-keep whitespace-pre-line">
              {d.answer}
            </p>
            {/* 담당자가 보낸 답을 고쳤으면 알린다(계약 v0.7 answerEditedAt — 어드민 CC-28 · 해석: 바뀐 줄 모르고 처음 답을 믿지 않게) */}
            {d.answerEditedAt && (
              <p data-slot="answer-edited" className="text-xs text-muted">
                {tx.dapbyeonSujeongdoem}
                {kstDateTime(d.answerEditedAt)}
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted">{tx.damdangjagaHwakinhago}</p>
        )}
      </section>
      <p className="text-sm">
        <TextLink href="/my/inquiries">{tx.naeMunuiMokrok}</TextLink>
      </p>
    </Container>
  )
}
