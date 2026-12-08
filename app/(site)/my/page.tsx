// U16 마이페이지 첫 화면(R30) — 회사 · 등급 · 이용 권한 · 내 거래 수 넷(홈과 같은 칸 — 눌러서 그 화면으로) · 최근 주문 셋 · 바로가기
// 바로가기는 마이페이지 화면 전부(주문 · 결제 · 배송 · 견적 · 문의 · 계정 정보(비밀번호 변경 포함 — 손 시험 ② 2026-11-08) · 세금계산서 · 탈퇴) — 하위 화면은 이동 경로로 돌아온다(권고 채택 2026-10-24)
// 승인 전 계정은 앞문 대신 가입 상태 내용(SignupStatus — U20과 같은 부품 · 사용자 2026-11-06). 손님은 로그인 안내
import type { Metadata } from "next"
import Link from "next/link"
import { StatusBadge } from "@/components/kit/status-badge"
import { MARK_TONES, ORDER_TONES } from "@/components/order/status-tones"
import {
  BuildingIcon,
  CreditCardIcon,
  FileTextIcon,
  MessageSquareIcon,
  PackageIcon,
  ReceiptTextIcon,
  TruckIcon,
} from "lucide-react"

import { LogoutButton } from "@/components/account/settings-forms"
import { SignupStatus } from "@/components/account/signup-status"
import { MyDeals } from "@/components/home/home-sections"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { myGate } from "@/components/my/guard"
import { MY_STATES } from "@/components/my/states"
import { orderStatusLabel, kstDateTime } from "@/components/order/format"
import { won } from "@/components/product/format"
import { reviewState } from "@/components/review/mode"
import { LoadingCards } from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe, getMySummary, listOrders } from "@/lib/api/server"
import { appMyPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.maipeiji }

const LINKS = [
  { href: "/my/orders", label: tc.jumunNaeyeok, icon: PackageIcon },
  { href: "/my/payments", label: tc.gyeoljeNaeyeok, icon: CreditCardIcon },
  { href: "/my/shipping", label: tc.baesongHyeonhwang, icon: TruckIcon },
  { href: "/my/quotes", label: tc.gyeonjeokNaeyeok, icon: ReceiptTextIcon },
  { href: "/my/inquiries", label: tc.naeMunui, icon: MessageSquareIcon },
  { href: "/my/account", label: tc.gyejeongJeongbo, icon: BuildingIcon },
  {
    href: "/my/tax-info",
    label: tc.segeumgyesanseoJeongbo,
    icon: FileTextIcon,
  },
] as const

export default async function Page(props: PageProps<"/my">) {
  const state = reviewState(MY_STATES, (await props.searchParams).state)
  const me = await getMe()
  const gate = state === "loading" ? null : myGate(me, tx.maipeijireul, "/my")

  let body: React.ReactNode
  if (state === "loading")
    body = <LoadingCards count={4} label={tx.maipeijireulBulreooneun} />
  else if (me.ok && me.data.status !== "approved")
    body = <SignupStatus me={me.data} />
  else if (gate || !me.ok) body = gate
  else {
    const [summary, recent] = await Promise.all([
      state === "error" ? null : getMySummary(),
      listOrders({ size: 3 }),
    ])
    const p = me.data.permissions
    body = (
      <div className="flex flex-col gap-8">
        <section
          aria-labelledby="my-company"
          className="flex flex-col gap-2 rounded-(--card-radius) border border-border bg-surface p-5"
        >
          <h2 id="my-company" className="text-lg font-bold">
            {me.data.company.name}
          </h2>
          <p className="text-sm text-muted">
            {tx.damdangja}
            {me.data.manager.name} · {me.data.email}
          </p>
          <ul className="flex flex-wrap gap-2" aria-label={tx.iyongGwonhan}>
            {me.data.grade && (
              <li>
                <StatusBadge status={me.data.grade} tone={MARK_TONES.grade} />
              </li>
            )}
            <li>
              <StatusBadge
                status={
                  <>
                    {tx.gyeonjeokYocheong}
                    {p.quote ? tx.ganeung : tx.bulga}
                  </>
                }
                tone={MARK_TONES.quote}
              />
            </li>
            <li>
              <StatusBadge
                status={
                  <>
                    {tc.gyeolje}{" "}
                    {[p.transfer && tc.mutongjangIpgeum, p.card && tc.kadeu]
                      .filter(Boolean)
                      .join(" · ") || tc.eopeum}
                  </>
                }
                tone={MARK_TONES.pay}
              />
            </li>
          </ul>
        </section>

        <MyDeals
          viewer="dealer"
          me={me.data}
          summary={summary?.ok ? summary.data : "error"}
        />

        <section aria-labelledby="my-recent" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="my-recent" className="text-lg font-bold">
              {tx.choegeunJumun}
            </h2>
            <TextLink href="/my/orders">{tx.jumunNaeyeokJeonche}</TextLink>
          </div>
          {recent.ok && recent.data.items.length ? (
            <ul
              data-slot="recent-orders"
              className="divide-y divide-separator rounded-(--card-radius) border border-border bg-surface"
            >
              {recent.data.items.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/my/orders/${o.id}`}
                    className="flex flex-col gap-1 px-4 py-3 hover:bg-default sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm font-medium break-keep">
                        {o.firstLineName}
                        {o.lineCount > 1 ? tx.oeGae(o.lineCount - 1) : ""}
                      </span>
                      <span className="text-xs text-muted tabular-nums">
                        {o.number} · {kstDateTime(o.placedAt)}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3">
                      <StatusBadge
                        status={orderStatusLabel(o.status, o.payment.method)}
                        tone={ORDER_TONES[o.status]}
                      />
                      <span className="font-semibold tabular-nums">
                        {won(o.total)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              {recent.ok
                ? tx.ajikJumuniEopseupnida
                : tx.choegeunJumuneulBulreooji}
            </p>
          )}
        </section>

        <nav aria-labelledby="my-links" className="flex flex-col gap-3">
          <h2 id="my-links" className="text-lg font-bold">
            {tx.barogagi}
          </h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {LINKS.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex min-h-14 items-center gap-3 rounded-(--card-radius) border border-border bg-surface px-4 text-sm hover:border-accent"
                >
                  <Icon aria-hidden className="size-5 shrink-0 text-muted" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-sm">
            <Link
              href="/my/withdraw"
              className="text-muted underline underline-offset-4"
            >
              {tc.hoewonTaltoe}
            </Link>
          </p>
        </nav>
      </div>
    )
  }

  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[{ title: tc.hom, href: "/" }, { title: tc.maipeiji }]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold md:text-3xl">{tc.maipeiji}</h1>
        {me.ok && <LogoutButton />}
      </div>
      {body}
    </Container>
  )
}
