// U26 회원 탈퇴(검수 7-2) — 무엇이 지워지는지 · 탈퇴할 수 없는 때(진행 중 주문 · 처리 중 환불 — A22) · 비밀번호 + 되돌릴 수 없는 확인
// 승인 전(대기 · 반려) 계정도 탈퇴할 수 있다
import type { Metadata } from "next"

import { WithdrawForm } from "@/components/account/settings-forms"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { loginHref } from "@/components/my/guard"
import { EmptyBlock } from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe } from "@/lib/api/server"
import { appMyWithdrawPage as tx, common as tc } from "@/lib/copy/ko"
import { DemoLocked } from "@/components/account/demo-notice"
import { DEMO } from "@/lib/demo"

export const metadata: Metadata = { title: tc.hoewonTaltoe }

export default async function Page() {
  const me = await getMe()
  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[
          { title: tc.hom, href: "/" },
          { title: tc.maipeiji, href: "/my" },
          { title: tc.hoewonTaltoe },
        ]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">{tc.hoewonTaltoe}</h1>
      {!me.ok ? (
        <EmptyBlock
          title={tx.rogeuinhamyeonTaltoehalSu}
          text={tx.taltoehalGyejeongeuro}
          action={{ label: tc.rogeuin, href: loginHref("/my/withdraw") }}
        />
      ) : (
        <div className="flex max-w-2xl flex-col gap-6">
          <ul className="flex list-disc flex-col gap-2 ps-5 text-sm break-keep">
            <li>{tx.taltoehamyeonGateunImeilro}</li>
            <li>{tx.jinhaengJunginJumunIpgeum}</li>
            <li>{tx.dasiGeoraeharyeomyeonSaero}</li>
          </ul>
          {/* 데모 빌드 — 체험 계정은 탈퇴할 수 없다(서버 403 DEMO_LOCKED · 계약 1.14.0) */}
          {DEMO && <DemoLocked />}
          <WithdrawForm company={me.data.company.name} />
        </div>
      )}
    </Container>
  )
}
