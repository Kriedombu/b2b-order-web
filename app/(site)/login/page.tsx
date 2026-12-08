// U21 로그인(R13 · A25 — 이메일 + 비밀번호) — 로그인 뒤 원래 가려던 곳(?next= — 같은 사이트 주소만 · 검수 2-3) · 시도 제한(검수 7-7)
// 이미 로그인했으면 폼 대신 안내(마이페이지 · 가려던 곳)
import type { Metadata } from "next"

import { LoginForm } from "@/components/account/auth-forms"
import { DemoLogin } from "@/components/account/demo-notice"
import { DEMO } from "@/lib/demo"
import { one } from "@/components/kit/list-query"
import { safeNext } from "@/components/my/guard"
import { Container } from "@/components/site/container"
import { getMe } from "@/lib/api/server"
import { josa } from "@/lib/josa"
import { siteConfig } from "@/lib/site"
import { appLoginPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.rogeuin }

/** 고객센터 전화 · 시간 — 바닥글 사업자 정보 한 곳(lib/site.ts COMPANY) */
const SUPPORT_CALL = siteConfig.footer?.business?.find(
  (b) => b.label === tc.gogaeksenteo
)?.value

export default async function Page(props: PageProps<"/login">) {
  const next = safeNext(one((await props.searchParams).next))
  const me = await getMe()
  return (
    <Container className="flex justify-center py-10 md:py-16">
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold md:text-3xl">{tc.rogeuin}</h1>
          <p className="text-sm text-muted">{tx.georaecheoGyejeongeuro}</p>
        </div>
        {me.ok ? (
          <p data-slot="already" className="text-sm">
            {josa(me.data.company.name, "으로/로")}
            {tx.rogeuinhaetseupnida}{" "}
            <TextLink href={next === "/" ? "/my" : next}>
              {next === "/" ? tx.maipeijiro : tx.ijeonPeijiro}
            </TextLink>
          </p>
        ) : (
          <>
            {/* 데모 빌드 — 체험 계정 안내 · 「체험 계정으로 로그인」(lib/demo.ts) */}
            {DEMO && <DemoLogin />}
            <LoginForm next={next} />
          </>
        )}
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <li>
            <TextLink href="/password-reset">{tx.bimilbeonhoChatgi}</TextLink>
          </li>
          <li>
            <TextLink href="/signup">{tc.georaecheoGaip}</TextLink>
          </li>
        </ul>
        {/* 이메일(아이디) 찾기는 화면이 없다 — 고객센터 전화(W8 개선 D23) */}
        {SUPPORT_CALL && (
          <p data-slot="find-email" className="text-sm break-keep text-muted">
            {tx.gaiphanImeiliGieoknaji} {SUPPORT_CALL}
          </p>
        )}
      </div>
    </Container>
  )
}
