// U17 계정 정보(로그인 이메일 · 담당자 · 비밀번호 · 회사 — 손 시험 ②③ 2026-11-08 한 화면 · 순서 — 비밀번호 변경을 찾기 어렵다는 지적 뒤) (R14) — 회사(사업자) 정보는 읽기만(바꾸려면 문의 — Q7 · 승인에 쓴 정보라 다시 확인이 필요하다)
// 계약 1.10.0: 회사 전화 · 우편번호 · 주소는 거래처가 직접 고친다(결정 ⑩ — CompanyForm) · 상호 · 사업자등록번호(000-00-00000 — F가-21) · 대표자 · 신청일(처음 신청 — Me.appliedAt)은 읽기만
// 마이페이지 바로가기 「비밀번호 변경」은 #acc-password로 온다 — 고정 머리글 밑에 숨지 않게 app/globals.css의 scroll-padding-top
import type { Metadata } from "next"

import { bizNoLabel } from "@/components/account/biz-no"
import {
  AccountEditing,
  CompanySection,
  ManagerSection,
  PasswordSection,
} from "@/components/account/account-sections"
import { ReauthForm } from "@/components/account/settings-forms"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { myGate } from "@/components/my/guard"
import { kstDateTime } from "@/components/order/format"
import { Container } from "@/components/site/container"
import { rejection } from "@/lib/api/messages"
import { getMe, getReauth } from "@/lib/api/server"
import { siteConfig } from "@/lib/site"
import { appMyAccountPage as tx, common as tc } from "@/lib/copy/ko"
import { DetailList } from "@/components/kit/detail-list"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.gyejeongJeongbo }

/** 숫자 없는 글이라 운영 설정값이 필요 없다(REAUTH_REQUIRED — 저장하다 확인이 지나 돌아왔을 때 · 손 시험 ⑤-3) */
const NO_RULES = { transferDeadlineDays: 0, returnPeriodDays: 0 }

export default async function Page(props: PageProps<"/my/account">) {
  const expired = (await props.searchParams).reauth === "expired"
  const me = await getMe()
  const gate = myGate(me, tx.gyejeongJeongboreul, "/my/account")
  // 들어갈 때 비밀번호 다시 확인(계약 1.9.0 · 손 시험 ⑤) — 이 세션의 확인이 없거나 지났으면 확인 화면만(폼 · 값을 그리지 않는다)
  const reauth = gate || !me.ok ? null : await getReauth()
  const confirmed = !!(reauth?.ok && reauth.data.until !== null)
  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[
          { title: tc.hom, href: "/" },
          { title: tc.maipeiji, href: "/my" },
          { title: tc.gyejeongJeongbo },
        ]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">{tc.gyejeongJeongbo}</h1>
      {gate ??
        (me.ok && !confirmed ? (
          <ReauthForm
            notice={
              expired ? rejection("auth", "REAUTH_REQUIRED", NO_RULES) : null
            }
          />
        ) : (
          me.ok && (
            <AccountEditing>
              <div className="flex flex-col gap-10">
                {/* 손 시험 ②③(2026-11-08): 한 화면 — 맨 위 로그인 이메일(글 · 바꿀 수 없음) → 이름 · 연락처 · 알림 받을 이메일 → 회사(사업자) 정보 → 비밀번호 변경(6차 #1 — 맨 아래) */}
                <section
                  aria-labelledby="acc-manager"
                  className="flex flex-col gap-4"
                >
                  <h2 id="acc-manager" className="text-lg font-bold">
                    {tx.naeJeongbo}
                  </h2>
                  <div className="flex max-w-xl flex-col gap-1">
                    <p className="text-sm font-medium">{tx.rogeuinImeil}</p>
                    <p data-slot="login-email" className="text-base">
                      {me.data.email}
                    </p>
                    <p className="text-sm break-keep text-muted">
                      {tx.rogeuinImeileun}{" "}
                      <TextLink href={siteConfig.support?.href ?? "/faq"}>
                        {tc.gogaeksenteo}
                      </TextLink>
                      {tx.roMunuihaeBakkulSu}
                    </p>
                  </div>
                  {/* 1.11.0 바 ②: 보기 → 수정 구역(이름 · 연락처 · 알림 받을 이메일) */}
                  <ManagerSection
                    manager={me.data.manager}
                    title={tx.damdangjaJeongbo}
                  />
                </section>
                <section
                  aria-labelledby="acc-company"
                  className="flex flex-col gap-3"
                >
                  <h2 id="acc-company" className="text-lg font-bold">
                    {tx.hoesaSaeopjaJeongbo}
                  </h2>
                  <DetailList
                    data-slot="company"
                    className="rounded-(--card-radius) border border-border bg-surface p-5 md:grid-cols-[auto_1fr_auto_1fr]"
                  >
                    <dt className="text-muted">{tc.sangho}</dt>
                    <dd>{me.data.company.name}</dd>
                    <dt className="text-muted">{tc.saeopjadeungrokbeonho}</dt>
                    <dd className="tabular-nums">
                      {bizNoLabel(me.data.company.bizNo)}
                    </dd>
                    <dt className="text-muted">{tc.daepyoja}</dt>
                    <dd>{me.data.company.ceo}</dd>
                    <dt className="text-muted">{tx.sincheongil}</dt>
                    <dd className="tabular-nums">
                      {me.data.appliedAt
                        ? kstDateTime(me.data.appliedAt)
                        : tx.girokEopeum}
                    </dd>
                  </DetailList>
                  <p className="text-sm break-keep text-muted">
                    {tx.sangho}{" "}
                    <TextLink href="/my/inquiries/new">{tc.munui}</TextLink>
                    {tx.roAlryeoJusipsio}
                  </p>
                  {/* 1.11.0 바 ②: 회사 연락처도 보기 → 수정 구역 */}
                  <CompanySection company={me.data.company} />
                </section>
                {/* 6차 #1(2026-11-15): 비밀번호 변경은 맨 아래 · 담당자 정보처럼 「수정」을 눌러야 칸이 나온다 */}
                <section
                  aria-labelledby="acc-password"
                  className="flex flex-col gap-3"
                >
                  <h2 id="acc-password" className="text-lg font-bold">
                    {tc.bimilbeonhoByeongyeong}
                  </h2>
                  <PasswordSection />
                </section>
              </div>
            </AccountEditing>
          )
        ))}
    </Container>
  )
}
