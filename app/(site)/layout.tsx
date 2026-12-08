// 사이트 화면의 셸 — lib/site.ts의 preset(d-b3)으로 고른 프리셋이 그린다 (backlog 30 · B39)
// 파생 레포는 preset 한 줄로 테마 · 머리글 · 바닥글을 바꾼다. 404는 app/not-found.tsx가 같은 프리셋으로 그린다
// 맨 위 검토 막대는 검토 모드에서만(일반 빌드에는 없다) — 계정 바꾸기(시험 로그인) · 상태 스위치 · 처음으로
// 브라우저 뒤로 · 앞으로로 돌아온 쪽은 서버에서 다시 받는다(BackForwardRefresh — 이미지 W1-5) · 정적 쪽이 생겨도 useSearchParams가 막지 않게 Suspense
// 승인 전 계정은 탭 · 창으로 돌아올 때도 다시 받는다(SignupStatusRefresh — 사용자 2026-11-06 · 승인된 계정에는 그리지 않는다 · 정지 계정도 — 해제되면 화면이 따라온다)
// 정지된 거래처(계약 1.10.0 · 8-①)는 거래 화면 대신 정지 안내 하나(SuspendedGate — 고객센터 · 공지 · 약관은 그대로 · components/my/suspended.tsx)
import { Suspense } from "react"

import { CART_STATES } from "@/components/cart/states"
import { CHECKOUT_STATES, COMPLETE_STATES } from "@/components/checkout/states"
import { HOME_STATES } from "@/components/home/states"
import {
  MY_STATES,
  PAYMENTS_STATES,
  SHIPPING_STATES,
} from "@/components/my/states"
import { ORDER_DETAIL_STATES, ORDERS_STATES } from "@/components/orders/states"
import {
  FAQ_STATES,
  INQUIRIES_STATES,
  NOTICES_STATES,
} from "@/components/support/states"
import { DETAIL_STATES, PRODUCTS_STATES } from "@/components/products/states"
import {
  BASKET_STATES,
  QUOTES_STATES,
  QUOTE_DETAIL_STATES,
} from "@/components/quotes/states"
import { PresetShell, siteShell } from "@/components/presets/preset-shell"
import { REVIEW_MODE, type ReviewScreen } from "@/components/review/mode"
import { ClockTools } from "@/components/review/clock-tools"
import { ReviewBar } from "@/components/review/review-bar"
import { BackForwardRefresh } from "@/components/site/back-forward-refresh"
import { NavProgress } from "@/components/site/nav-progress"
import { PickBar } from "@/components/product/cart-picker"
import { LeaveGuard } from "@/components/kit/leave-guard"
import { SuspendedBlock } from "@/components/my/guard"
import { SuspendedGate } from "@/components/my/suspended"
import { Container } from "@/components/site/container"
import { SignupStatusRefresh } from "@/components/site/signup-status-refresh"
import {
  currentAccountId,
  getMe,
  getMySummary,
  getQuoteBasket,
  reviewAccounts,
  reviewClock,
} from "@/lib/api/server"
import type { Me } from "@/lib/api/types"
import { siteConfig } from "@/lib/site"
import { appLayout as tx, common as tc } from "@/lib/copy/ko"

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { site, picker, suspended } = await shellWithCounts()
  return (
    <PresetShell
      id={siteConfig.preset}
      site={site}
      before={REVIEW_MODE ? <SiteReviewBar /> : null}
    >
      {site.account?.status ? <SignupStatusRefresh /> : null}
      <Suspense fallback={null}>
        <BackForwardRefresh />
        <NavProgress />
      </Suspense>
      {/* 떠날 때 안내(6차 결과 — 초안 저장을 없애고 · 링크 · 뒤로 가기 모달 · 옛 저장값 지움) */}
      <LeaveGuard />
      <SuspendedGate
        active={suspended}
        fallback={
          <Container className="flex flex-col gap-6 py-6 md:py-8">
            <h1 className="text-2xl font-bold md:text-3xl">
              {tx.georaeJeongjiAnnae}
            </h1>
            <SuspendedBlock />
          </Container>
        }
      >
        {children}
      </SuspendedGate>
      {/* 담기 막대(2차 검토 7 — 화면을 옮겨도 남는 「담을 목록」 · 승인된 거래처만 · 보이는 곳은 PickBar가 고른다) */}
      <PickBar
        owner={picker?.owner ?? null}
        canQuote={picker?.canQuote ?? false}
      />
    </PresetShell>
  )
}

// 화면마다 검토 막대가 고르는 상태(?state=) — 화면 단위마다 더한다
const REVIEW_SCREENS: ReviewScreen[] = [
  { pattern: "^/$", states: HOME_STATES },
  { pattern: "^/products$", states: PRODUCTS_STATES },
  { pattern: "^/products/[^/]+$", states: DETAIL_STATES },
  { pattern: "^/cart$", states: CART_STATES },
  { pattern: "^/checkout$", states: CHECKOUT_STATES },
  { pattern: "^/orders/[^/]+/complete$", states: COMPLETE_STATES },
  { pattern: "^/quote-basket$", states: BASKET_STATES },
  { pattern: "^/my/quotes$", states: QUOTES_STATES },
  { pattern: "^/my/quotes/[^/]+$", states: QUOTE_DETAIL_STATES },
  { pattern: "^/my$", states: MY_STATES },
  { pattern: "^/notices$", states: NOTICES_STATES },
  { pattern: "^/faq$", states: FAQ_STATES },
  { pattern: "^/my/inquiries$", states: INQUIRIES_STATES },
  { pattern: "^/my/payments$", states: PAYMENTS_STATES },
  { pattern: "^/my/shipping$", states: SHIPPING_STATES },
  { pattern: "^/my/orders$", states: ORDERS_STATES },
  { pattern: "^/my/orders/[^/]+$", states: ORDER_DETAIL_STATES },
]

/** 계정 메뉴 제목 옆 상태 — 승인 전만(승인된 거래처는 표시 없음) */
const PRE_APPROVAL_STATUS: Partial<
  Record<Me["status"], { label: string; color: "warning" | "danger" }>
> = {
  pending: { label: tx.seunginDaegi, color: "warning" },
  rejected: { label: tx.banryeo, color: "danger" },
  // 정지된 거래처(계약 1.10.0) — 메뉴는 고객센터 · 화면 모드 · 로그아웃만(바로가기 없음)
  suspended: { label: tx.jeongji, color: "danger" },
}

/** 셸 값 + 거래처의 장바구니 줄 수 · 견적함 줄 수(머리글 아이콘의 숫자). 손님 · 승인 전은 수 없음(401 · 403).
 *  레이아웃은 화면을 옮겨 다녀도 다시 그리지 않는다 — 담기 뒤에는 화면이 router.refresh()로 다시 읽게 한다(cart-picker) */
async function shellWithCounts() {
  const base = siteShell()
  const [me, summary, basket] = await Promise.all([
    getMe(),
    getMySummary(),
    getQuoteBasket(),
  ])
  // 로그인했으면 계정 메뉴의 제목 · 바로가기(고객센터 · 화면 모드 · 로그아웃은 메뉴가 늘 둔다)
  const site = me.ok
    ? {
        ...base,
        // 첫 줄은 상태와 관계없이 마이페이지(사용자 2026-11-06 — W2 F3을 바꿈) · 승인 전이면 제목 옆에 상태 표시
        account: {
          label: tx.nim(me.data.company.name),
          href: "/my",
          status: PRE_APPROVAL_STATUS[me.data.status],
          items:
            me.data.status === "suspended"
              ? []
              : me.data.status === "approved"
                ? [
                    { title: tc.maipeiji, href: "/my" },
                    { title: tc.jumunNaeyeok, href: "/my/orders" },
                    { title: tc.gyeonjeokNaeyeok, href: "/my/quotes" },
                  ]
                : [
                    { title: tc.maipeiji, href: "/my" },
                    { title: tc.naeMunui, href: "/my/inquiries" },
                  ],
        },
      }
    : base
  // 담을 목록의 주인 — 승인된 거래처만(손님 · 승인 전은 막대 없음)
  const picker =
    me.ok && me.data.status === "approved"
      ? { owner: me.data.id, canQuote: me.data.permissions.quote }
      : null
  // 정지된 거래처(계약 1.10.0) — 거래 화면 대신 정지 안내
  const suspended = me.ok && me.data.status === "suspended"
  if (!summary.ok) return { site, picker, suspended }
  const counts: Record<string, number> = {
    "/cart": summary.data.cartLines,
    "/quote-basket": basket.ok ? basket.data.lines.length : 0,
  }
  return {
    site: {
      ...site,
      actions: site.actions?.map((a) =>
        a.href in counts ? { ...a, count: counts[a.href] } : a
      ),
    },
    picker,
    suspended,
  }
}

const STATUS_LABEL = {
  approved: tx.georaecheo,
  pending: tx.seunginDaegi,
  rejected: tx.banryeo,
  withdrawn: tx.taltoe,
  suspended: tx.jeongji,
} as const

async function SiteReviewBar() {
  const [accounts, current, clock] = await Promise.all([
    reviewAccounts(),
    currentAccountId(),
    reviewClock(),
  ])
  return (
    <ReviewBar
      label={tx.geomtoDogu}
      users={accounts.map((a) => ({
        id: a.id,
        label: `${a.name}(${STATUS_LABEL[a.status]}) — ${a.short}`,
      }))}
      currentUserId={current}
      screens={REVIEW_SCREENS}
      tools={<ClockTools now={clock.now} shiftDays={clock.shiftDays} />}
      links={[
        { href: "/", label: tc.hom },
        { href: "/products", label: tx.sangpumMokrok },
        { href: "/products/bx-0101", label: tx.sangseTaekbaeBakseu1ho },
        { href: "/cart", label: tc.jangbaguni },
        { href: "/checkout", label: tc.jumunseo },
        {
          href: "/orders/or-01/complete",
          label: tx.jumunWanryoMutongjangDaegi,
        },
        { href: "/orders/or-03/complete", label: tx.jumunWanryoKadeuSilpae },
        { href: "/quote-basket", label: tc.gyeonjeokham },
        { href: "/my/quotes", label: tc.gyeonjeokNaeyeok },
        { href: "/my/quotes/qt-02", label: tx.gyeonjeokseoDochak },
        { href: "/my", label: tc.maipeiji },
        { href: "/my/orders", label: tc.jumunNaeyeok },
        { href: "/my/orders/or-06", label: tx.jumunSangseChulgo },
        { href: "/my/payments", label: tc.gyeoljeNaeyeok },
        { href: "/my/shipping", label: tc.baesongHyeonhwang },
        { href: "/login", label: tc.rogeuin },
        { href: "/signup", label: tx.gaip },
        { href: "/my/status", label: tc.gaipSangtae },
        { href: "/my/account", label: tc.gyejeongJeongbo },
        { href: "/my/tax-info", label: tx.segeumgyesanseo },
        { href: "/my/withdraw", label: tx.taltoe },
        { href: "/notices", label: tc.gongjisahang },
        { href: "/faq", label: "FAQ" },
        { href: "/my/inquiries", label: tc.naeMunui },
        { href: "/my/inquiries/iq-02", label: tx.munuiDapbyeonWanryo },
      ]}
    />
  )
}
