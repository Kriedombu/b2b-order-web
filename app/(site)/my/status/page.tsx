// U20 가입 상태 안내(R15 · A2) — 승인 전은 내용 부품(SignupStatus — 마이페이지와 같음) / 승인: 마이페이지로
// 승인 전 계정이 주문 · 가격 화면을 열면 각 화면이 이 화면으로 안내한다
import type { Metadata } from "next"
import { Alert } from "@heroui/react"

import { SignupStatus } from "@/components/account/signup-status"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { loginHref } from "@/components/my/guard"
import { EmptyBlock } from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe } from "@/lib/api/server"
import { appMyStatusPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.gaipSangtae }

export default async function Page() {
  const me = await getMe()
  let body: React.ReactNode
  if (!me.ok)
    body = (
      <EmptyBlock
        title={tx.rogeuinhamyeonGaip}
        text={tx.gaipSincheonghanImeilro}
        action={{ label: tc.rogeuin, href: loginHref("/my/status") }}
      />
    )
  else if (me.data.status === "approved")
    body = (
      <Alert status="success" data-slot="status-approved">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.seungindoen}</Alert.Title>
          <Alert.Description>
            {me.data.company.name} · {me.data.grade}{" "}
            {tx.georaecheoGagyeokeuroJumun}
          </Alert.Description>
          <TextLink href="/my" className="mt-1">
            {tx.maipeijiro}
          </TextLink>
        </Alert.Content>
      </Alert>
    )
  else body = <SignupStatus me={me.data} />

  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[
          { title: tc.hom, href: "/" },
          { title: tc.maipeiji, href: "/my" },
          { title: tc.gaipSangtae },
        ]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">{tc.gaipSangtae}</h1>
      {body}
    </Container>
  )
}
