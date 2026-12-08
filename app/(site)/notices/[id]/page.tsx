// U23 공지 하나 — 제목 · 게시 시각 · 본문(줄바꿈 그대로) · 목록으로. 없으면 404
import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { PageCrumbs } from "@/components/kit/page-crumbs"
import { kstDateTime } from "@/components/order/format"
import { ErrorBlock } from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getNotice } from "@/lib/api/server"
import { appNoticesIdPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export async function generateMetadata(
  props: PageProps<"/notices/[id]">
): Promise<Metadata> {
  const r = await getNotice((await props.params).id)
  return { title: r.ok ? r.data.title : tc.gongjisahang }
}

export default async function Page(props: PageProps<"/notices/[id]">) {
  const { id } = await props.params
  const n = await getNotice(id)
  if (!n.ok && n.status === 404) notFound()
  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[
          { title: tc.hom, href: "/" },
          { title: tc.gongjisahang, href: "/notices" },
          { title: n.ok ? n.data.title : tx.gongji },
        ]}
      />
      {n.ok ? (
        <article className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 border-b border-separator pb-4">
            <h1 className="text-2xl font-bold break-keep md:text-3xl">
              {n.data.title}
            </h1>
            <p className="text-sm text-muted tabular-nums">
              {kstDateTime(n.data.publishedAt)}
            </p>
          </div>
          <div
            data-slot="notice-body"
            className="max-w-3xl leading-relaxed break-keep whitespace-pre-line"
          >
            {n.data.body}
          </div>
        </article>
      ) : (
        <ErrorBlock
          title={tx.gongjireulBulreooji}
          text={tc.jamsiDwiDasiSidohae2}
          retryHref={`/notices/${id}`}
        />
      )}
      <p className="text-sm">
        <TextLink href="/notices">{tx.gongjisahangMokrok}</TextLink>
      </p>
    </Container>
  )
}
