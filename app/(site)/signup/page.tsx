// U19 기업 회원가입(R12 · 검수 7-1) — 로그인 정보 · 사업자 정보 · 사업자등록증 · 담당자 · 약관 동의(지금 판). 신청하면 승인 대기(R15) — 가입 상태 화면으로
// 이미 로그인했으면 폼 대신 안내(가입 신청 취소 뒤 안내는 첫 화면 알림 — 6차 고침 22 · components/account/signup-cancel.tsx)
import type { Metadata } from "next"

import { SignupForm } from "@/components/account/signup-form"
import { ErrorBlock } from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe, getSettings } from "@/lib/api/server"
import { josa } from "@/lib/josa"
import { appSignupPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"
import { DemoSignup } from "@/components/account/demo-notice"
import { DEMO } from "@/lib/demo"

export const metadata: Metadata = { title: tc.georaecheoGaip }

export default async function Page() {
  const [me, settings] = await Promise.all([getMe(), getSettings()])
  return (
    <Container className="flex justify-center py-8 md:py-12">
      <div className="flex w-full max-w-3xl flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold md:text-3xl">
            {tc.georaecheoGaip}
          </h1>
          <p className="text-sm break-keep text-muted">{tx.saeopjaJeongbowa}</p>
          {/* 데모 빌드 — 시험 사업자등록번호 안내(lib/demo.ts) */}
          {DEMO && !me.ok && <DemoSignup />}
        </div>
        {me.ok ? (
          <p data-slot="already" className="text-sm">
            {josa(me.data.company.name, "으로/로")}
            {tx.rogeuinhaetseupnida}{" "}
            <TextLink href="/my/status">{tc.gaipSangtaeBogi}</TextLink>
          </p>
        ) : settings.ok ? (
          <SignupForm documents={settings.data.documents} />
        ) : (
          <ErrorBlock
            title={tx.gaipHwamyeoneulBulreooji}
            text={tc.jamsiDwiDasiSidohae2}
            retryHref="/signup"
          />
        )}
        <p className="text-sm">
          {tx.imiGaiphasyeotseupnikka}{" "}
          <TextLink href="/login">{tc.rogeuin}</TextLink>
        </p>
      </div>
    </Container>
  )
}
