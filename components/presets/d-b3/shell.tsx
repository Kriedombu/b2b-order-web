// D-B3 머리글 · 바닥글 — 변형 이름 「d-b3」
// 근거: 이 레포 시안 D3(Dribbble 27808692 「Garden & Industrial Equipment eCommerce Website」) — 시안 판정 2026-10-23
//   모양: 흰 줄(로고 · 넓은 검색 칸 · 아이콘) + 단추 색 메뉴 띠(--hero = 채움 단추 색 · 2026-11-16)에 뒤집은 「전체 분류」 단추(띠 글자색 칸 + 띠 색 글자 — 띠와 같은 색이 되지 않게) + 밝은 글자 메뉴
//   구조: 운영 사이트 빈도(첫 화면 15곳 — docs/레이아웃-근거.md) — 보조 줄 13/15 · 로고 왼쪽 12/15 · 머리글 검색 칸 13/15 · 전체 분류 12/15 ·
//   가로 글자 메뉴 9/15 · 좁은 폭은 ≡ 왼쪽 + 로고 + 오른쪽 아이콘 11/14 · 머리글 아래 전체 폭 검색 칸 7/12
// 내리면(StickyHeader): 보조 줄이 접히고 두 줄이 얇아진다. 로고 · 아이콘 줄은 머리글 바로 아래 Container —
//   좁은 폭에서 양옆 여백 16 → 8px(app/globals.css)이 그 줄에 걸린다
// 값이 없으면 그 칸을 그리지 않는다: 보조 줄(site.utility · site.account) · 아이콘(site.actions) · 전체 분류(site.browse)
// 머리글 검색 칸은 뺐다(6차 #6 · 2026-11-15 — 넓은 폭 · 좁은 폭 모두) — 상품 검색은 상품 목록 쪽 안 칸(components/products/product-search.tsx)
import Link from "next/link"
import {
  LayoutGridIcon,
  ReceiptTextIcon,
  ShoppingCartIcon,
  UserRoundIcon,
  type LucideIcon,
} from "lucide-react"

import { CategoryIcon } from "@/components/product/category-icon"
import { Container } from "@/components/site/container"
import { MobileNav, NavLinks, drawerRowClass } from "@/components/site/site-nav"
import { StickyHeader } from "@/components/site/sticky-header"
import { DEMO } from "@/lib/demo"
import { cn } from "@/lib/utils"

import type { ShellProps, ShellSite } from "../types"
import { AccountMenu } from "./account-menu"
import { componentsPresetsDB3Shell as tx, common as tc } from "@/lib/copy/ko"

/** 아이콘 링크 이름 → 아이콘(site.actions[].icon) */
const ACTION_ICONS: Record<string, LucideIcon> = {
  quote: ReceiptTextIcon,
  cart: ShoppingCartIcon,
  my: UserRoundIcon,
}

/** 로고 — 아이소메트릭 상자(겉 육각형 + 안쪽 Y · 강조색) + 이름
 *  선 정리(2026-11-17 「아이소메트릭 박스 선정리」 · 실측 — 크롬 · 웹킷 DPR 1 · 2): 전에는 획(stroke 1.8 → 2)으로 그려
 *  ① 빗금(기울기 1/2)이 픽셀 격자점을 지나지 않아 계단 무늬가 엔진마다 달랐고(DPR 1 크롬 대 웹킷 96픽셀 다름) 반쯤 찬 단계가 들쭉날쭉 ·
 *  ② 겉 꼭짓점(3,8.5 · 21,8.5)에서 두 빗금 사이 53° 틈이 픽셀보다 좁아져 흐린 점이 남았다(선 끝 butt · round는 차이 1픽셀 안 — 원인 아님).
 *  지금은 채운 도형 하나(evenodd — 겉 육각형에서 세 면 구멍을 뺌 · 겹치는 획 없음): 세로 선 2px(x 2-4 · 11-13 · 20-22) · 빗금은 세로 두께 2로
 *  양쪽 가장자리가 짝수 x마다 정수 격자점을 지난다(계단이 25 · 75% 두 단계로 고르고 크롬 · 웹킷이 같은 그림) · 위 면 구멍의 뾰족한 끝은
 *  x 6 · 18에서 1px 세로로 잘라 틈이 남지 않게. 절대 좌표만(check:demo 5-2가 읽는다)
 *  데모 빌드는 분류 「골판지 박스」 아이콘(CategoryIcon box = lucide BoxIcon — 홈 분류 칸과 같은 출처 · 굵기 · text-accent · 사용자 2026-11-17
 *  「카테고리 골판지 박스에 사용된 아이콘 그거 로고로」) · 납품판은 위 상자 그대로 */
export function BoxLogo({
  site,
  className,
}: {
  site: Pick<ShellSite, "name" | "home">
  className?: string
}) {
  return (
    <Link
      href={site.home}
      data-slot="logo"
      className={cn(
        "inline-flex shrink-0 items-center gap-2 font-heading text-lg font-bold tracking-tight",
        className
      )}
    >
      {DEMO ? (
        <CategoryIcon icon="box" className="size-6 text-accent" />
      ) : (
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          data-slot="logo-mark"
          data-mark="box"
          className="size-6 text-accent"
        >
          <path
            d="M12 3L22 8V16L12 21L2 16V8Z M12 5L6 8V9L12 12L18 9V8Z M4 10V15L11 18.5V13.5Z M20 10L13 13.5V18.5L20 15Z"
            fill="currentColor"
            fillRule="evenodd"
          />
        </svg>
      )}
      {site.name}
    </Link>
  )
}

function ActionLink({
  item,
}: {
  item: NonNullable<ShellSite["actions"]>[number]
}) {
  const Icon = (item.icon && ACTION_ICONS[item.icon]) || UserRoundIcon
  return (
    <Link
      href={item.href}
      className="relative inline-flex size-11 items-center justify-center rounded-(--radius) text-foreground hover:bg-default md:size-10"
    >
      <Icon aria-hidden className="size-5" />
      <span className="sr-only">
        {item.title}
        {item.count ? tx.gae(item.count) : ""}
      </span>
      {item.count ? (
        <span
          aria-hidden
          className="absolute top-1 right-1 min-w-4 rounded-full bg-accent px-1 text-center text-[11px] leading-4 font-semibold text-accent-foreground"
        >
          {item.count}
        </span>
      ) : null}
    </Link>
  )
}

export function GreenBandHeader({ site }: ShellProps) {
  const actions = site.actions ?? []
  // 보조 줄은 링크만 — 계정(회사 이름)은 계정 아이콘 메뉴에 둔다(W2 판정 1회차 4번 — 「○○ 님」과 마이페이지 아이콘이 같은 곳이었다)
  const utilityLinks = site.utility?.links ?? []
  return (
    <StickyHeader>
      {/* 보조 줄 — 넓은 폭 · 내리면 접힌다 */}
      {utilityLinks.length > 0 && (
        <div
          data-slot="utility"
          className="hidden bg-background text-muted group-data-[scrolled]/header:hidden md:block"
        >
          <Container className="flex h-9 items-center justify-between gap-4 text-xs">
            {site.utility?.note ? <p>{site.utility.note}</p> : <span />}
            <ul className="flex items-center gap-4">
              {utilityLinks.map((n) => (
                <li key={n.href + n.title}>
                  <Link href={n.href} className="hover:text-foreground">
                    {n.title}
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </div>
      )}
      {/* 로고 · 아이콘 */}
      <Container className="flex h-16 items-center gap-2 transition-[height] group-data-[scrolled]/header:h-12 motion-reduce:transition-none md:gap-6">
        <MobileNav
          items={site.nav}
          title={site.name}
          breakpoint="lg"
          placement="left"
          className="-ml-2"
          themeRow={false}
        >
          {site.browse && (
            <Link
              href={site.browse.href}
              className={cn(drawerRowClass, "gap-2")}
            >
              <LayoutGridIcon aria-hidden className="size-4" />
              {site.browse.label}
            </Link>
          )}
          {/* 서랍 순서: 견적함 · 장바구니 · 마이페이지(승인 전에도 — 사용자 2026-11-06 · 손님은 로그인) · 고객센터 — 사용자 결정 2026-10-25 */}
          {[
            ...actions,
            site.account?.items?.[0] ?? { title: tc.rogeuin, href: "/login" },
            ...(site.support ? [site.support] : []),
          ].map((a) => (
            <Link key={a.href} href={a.href} className={drawerRowClass}>
              {a.title}
            </Link>
          ))}
        </MobileNav>
        <BoxLogo site={site} />
        <div className="ml-auto flex items-center gap-0.5">
          {actions.map((a) => (
            <span
              key={a.href}
              className={a.narrow ? "contents" : "hidden md:contents"}
            >
              <ActionLink item={a} />
            </span>
          ))}
          {/* 계정 메뉴 — 맨 오른쪽 · 모든 폭(바로가기 · 고객센터 · 화면 모드 · 로그아웃 — 해 · 달 단추 · 서랍 줄 대신) */}
          <AccountMenu
            account={site.account}
            support={site.support}
            guestItems={[{ title: tc.rogeuin, href: "/login" }]}
          />
        </div>
      </Container>
      {/* 넓은 폭 — 단추 색 띠: 전체 분류 + 가로 글자 메뉴 */}
      <div className="hidden bg-(--hero) text-(--hero-foreground) lg:block">
        <Container className="flex h-12 items-center gap-8 transition-[height] group-data-[scrolled]/header:h-10 motion-reduce:transition-none">
          {site.browse && (
            <Link
              href={site.browse.href}
              className="inline-flex h-9 items-center gap-2 rounded-(--radius) bg-(--hero-foreground) px-3 text-sm font-semibold text-(--hero) hover:opacity-90"
            >
              <LayoutGridIcon aria-hidden className="size-4" />
              {site.browse.label}
            </Link>
          )}
          <NavLinks
            items={site.nav}
            breakpoint="lg"
            classNames={{
              list: "gap-7",
              link: "h-10 px-0 text-sm font-medium text-(--hero-muted) no-underline hover:text-(--hero-foreground) aria-[current=page]:text-(--hero-foreground) aria-[current=page]:underline aria-[current=page]:underline-offset-8",
            }}
          />
        </Container>
      </div>
    </StickyHeader>
  )
}

export function GreenBandFooter({ site }: ShellProps) {
  return (
    <footer className="mt-16 border-t border-separator">
      {/* 아래 여백 pb-20 — 맨 위로 단추(오른쪽 아래 16px + 44px)가 맨 아래까지 내렸을 때 마지막 줄 링크를 가리지 않게(W7 B18 · D09 — 전 py-10) */}
      <Container className="flex flex-col gap-6 pt-10 pb-20 text-sm md:flex-row md:justify-between">
        <div className="flex flex-col gap-2">
          <BoxLogo site={site} />
          {site.footer.note && <p className="text-muted">{site.footer.note}</p>}
          {site.footer.business && (
            <dl
              aria-label={tx.saeopjaJeongbo}
              data-slot="business"
              className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted"
            >
              {site.footer.business.map((b) => (
                <div key={b.label} className="flex gap-1">
                  <dt>{b.label}</dt>
                  <dd>{b.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="text-muted">
            © {new Date().getFullYear()} {site.footer.company}
          </p>
        </div>
        <nav aria-label={tx.hadanMenyu}>
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {site.footer.links.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className="inline-flex min-h-10 items-center text-muted hover:text-foreground"
                >
                  {n.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </footer>
  )
}
