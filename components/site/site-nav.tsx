"use client"

// 머리글 메뉴 — 넓은 화면의 가로 메뉴(NavLinks)와 좁은 화면의 서랍 메뉴(MobileNav) (backlog 10 · B2)
// - 지금 있는 곳은 aria-current="page" — 주소와 맞는 링크 중 가장 구체적인 것 하나만(「/안내」와 「/안내/자주」가 함께 켜지지 않게 ·
//   쿼리가 붙은 메뉴(「/목록?상태=열림」)는 그 경로에서 그 쿼리 값이 주소에 있을 때 — 쿼리 없는 같은 경로 메뉴보다 앞선다 · backlog 45)
//   쿼리는 useSearchParams로 읽는다 — 정적 화면에서는 Suspense가 있어야 빌드된다(Next 16 문서 use-search-params.md).
//   그래서 메뉴 목록만 Suspense로 감싸고, 기다리는 동안(정적 화면의 첫 그림)은 쿼리 없이 고른 같은 목록을 그린다
// - 서랍 안의 링크를 누르거나 폼(검색)을 보내면 서랍이 닫힌다. 머리글은 레이아웃에 있어 페이지를 옮겨도 다시 그려지지 않으므로
//   닫지 않으면 도착 화면 위에 서랍이 열린 채 남는다(참고 구현 7곳의 결함)
// - 레이아웃 게이트(scripts/check-layout.mjs)가 data-slot으로 잰다: site-nav-desktop(넓으면 보임) ·
//   site-nav-mobile-trigger(좁으면 보임) · site-nav-mobile(서랍 안 메뉴 — 링크마다 누르면 닫히는지, 도착 화면에서 그 링크만 aria-current인지)
import { Suspense } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { Button, Drawer, useOverlayState } from "@heroui/react"
import { MenuIcon } from "lucide-react"

import type { SlotClassNames } from "@/components/kit/slots"
import { NavIcon } from "@/components/site/nav-icons"
import { ThemeMenuRow } from "@/components/site/theme-toggle"
import type { NavItem } from "@/lib/site"
import { cn } from "@/lib/utils"
import { componentsSiteNav as tx } from "@/lib/copy/ko"

/** 지금 주소에 해당하는 메뉴 링크 하나 — 해시 링크(#…)는 페이지가 아니라 고르지 않는다
 *  - 쿼리 없는 링크: 경로가 같거나 그 아래(/안내/…)
 *  - 쿼리가 붙은 링크(/목록?상태=열림): 경로가 같고 그 쿼리 값이 지금 주소에 모두 있을 때(다른 쿼리 · 쪽 번호가 더 붙어도)
 *  맞는 것 가운데 경로가 긴 것, 같으면 쿼리 값이 많은 것, 그래도 같으면 메뉴 순서가 앞인 것 */
export function currentHref(
  items: NavItem[],
  pathname: string,
  search: URLSearchParams | string = ""
) {
  const here = new URLSearchParams(search)
  let best: { href: string; path: number; query: number } | null = null
  for (const { href } of items) {
    if (!href.startsWith("/") || href.includes("#")) continue
    const [rawPath, rawQuery = ""] = href.split("?")
    const path = rawPath.replace(/\/+$/, "") || "/"
    const query = [...new URLSearchParams(rawQuery)]
    const hit = query.length
      ? pathname === path && query.every(([k, v]) => here.getAll(k).includes(v))
      : path === "/"
        ? pathname === "/"
        : pathname === path || pathname.startsWith(`${path}/`)
    if (!hit) continue
    const better =
      !best ||
      path.length > best.path ||
      (path.length === best.path && query.length > best.query)
    if (better) best = { href, path: path.length, query: query.length }
  }
  return best?.href ?? null
}

/** 메뉴 목록을 지금 있는 곳(current)과 함께 그린다 — 쿼리까지 본 값으로, 기다리는 동안은 쿼리 없이 고른 값으로 */
function WithCurrent({
  items,
  render,
}: {
  items: NavItem[]
  render: (current: string | null) => React.ReactNode
}) {
  const pathname = usePathname()
  return (
    <Suspense fallback={render(currentHref(items, pathname))}>
      <WithSearch items={items} pathname={pathname} render={render} />
    </Suspense>
  )
}

function WithSearch({
  items,
  pathname,
  render,
}: {
  items: NavItem[]
  pathname: string
  render: (current: string | null) => React.ReactNode
}) {
  return render(currentHref(items, pathname, useSearchParams()))
}

type Breakpoint = "md" | "lg"

/** 가로 메뉴 — breakpoint부터 보인다(그 아래는 MobileNav). 지금 있는 곳은 글자색 + 밑줄
 *  항목의 emphasis는 data-emphasis로(모양은 쓰는 쪽 classNames.link) · withIcons면 항목의 icon을 글자 앞에 */
export function NavLinks({
  items,
  label = tx.juMenyu,
  breakpoint = "md",
  withIcons = false,
  className,
  classNames,
}: {
  items: NavItem[]
  label?: string
  /** 이 폭부터 가로 메뉴 — 같이 쓰는 MobileNav와 같은 값으로 */
  breakpoint?: Breakpoint
  /** 아이콘 + 글자 탭(앱형 머리글) */
  withIcons?: boolean
  className?: string
  classNames?: SlotClassNames<"list" | "item" | "link" | "icon">
}) {
  return (
    <nav
      aria-label={label}
      data-slot="site-nav-desktop"
      className={cn(
        "hidden",
        breakpoint === "lg" ? "lg:block" : "md:block",
        className
      )}
    >
      <WithCurrent
        items={items}
        render={(current) => (
          <ul className={cn("flex items-center gap-1", classNames?.list)}>
            {items.map((item) => (
              <li key={item.href} className={classNames?.item}>
                <Link
                  href={item.href}
                  aria-current={item.href === current ? "page" : undefined}
                  data-emphasis={item.emphasis || undefined}
                  className={cn(
                    "inline-flex h-10 items-center rounded-md px-3 text-sm font-medium text-muted decoration-2 underline-offset-8 transition-colors hover:text-foreground aria-[current=page]:text-foreground aria-[current=page]:underline",
                    classNames?.link
                  )}
                >
                  {withIcons && item.icon && (
                    <NavIcon name={item.icon} className={classNames?.icon} />
                  )}
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      />
    </nav>
  )
}

/** 서랍 한 줄 — 메뉴 링크와 아래 묶음(children — 견적함 · 장바구니 · 마이페이지 · 고객센터)이 같은 꼴(6차 #14 · 2026-11-15):
 *  높이 48 · 아래 구분선 · 사이 간격 0 · 누르면 바탕이 짙어짐(hover · 눌림) — 글은 줄 왼쪽 끝에서 8px 안(바탕이 글에 붙지 않게 -mx-2 px-2) */
export const drawerRowClass =
  "-mx-2 flex min-h-12 items-center border-b border-separator px-2 text-base font-medium transition-colors hover:bg-default active:bg-default motion-reduce:transition-none"

/** 서랍 메뉴 — breakpoint 아래에서만 메뉴 단추가 보인다. children은 메뉴 아래 칸(주요 행동 · 계정 등) — 그 안의 링크를 눌러도 닫힌다
 *  맨 아래는 모드 바꾸기 한 줄(ThemeMenuRow — 누르면 서랍은 열린 채 모드만 바뀐다) */
export function MobileNav({
  items,
  title,
  label = tx.juMenyu,
  breakpoint = "md",
  placement = "right",
  defaultOpen = false,
  className,
  classNames,
  children,
  themeRow = true,
}: {
  items: NavItem[]
  /** 서랍 머리의 제목(보통 사이트 이름) */
  title: string
  label?: string
  breakpoint?: Breakpoint
  placement?: "left" | "right"
  /** 처음부터 연 채로 — 견본 · 상태 경로(접근성 게이트가 연 서랍을 재게)용 */
  defaultOpen?: boolean
  className?: string
  classNames?: SlotClassNames<"trigger" | "dialog" | "list" | "link" | "extra">
  children?: React.ReactNode
  /** 맨 아래 모드 바꾸기 한 줄 — 모드를 다른 곳(계정 메뉴 등)에서 바꾸는 머리글은 false */
  themeRow?: boolean
}) {
  const state = useOverlayState({ defaultOpen })
  // 서랍 안 어디의 링크든 누르면 닫는다(메뉴 링크 · children의 링크). children의 폼(검색 등)을 보내도 닫는다 —
  // 결과 화면으로 옮겨도 머리글은 다시 그려지지 않아 열린 채 남는다(backlog 50)
  const closeOnLink = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a[href]")) state.close()
  }
  return (
    <div
      className={cn(breakpoint === "lg" ? "lg:hidden" : "md:hidden", className)}
    >
      <Drawer state={state}>
        <Button
          variant="ghost"
          isIconOnly
          aria-label={tx.menyuYeolgi}
          data-slot="site-nav-mobile-trigger"
          className={classNames?.trigger}
        >
          <MenuIcon aria-hidden className="size-5" />
        </Button>
        <Drawer.Backdrop>
          <Drawer.Content placement={placement}>
            <Drawer.Dialog aria-label={tx.menyu} className={classNames?.dialog}>
              <Drawer.CloseTrigger aria-label={tx.menyuDatgi} />
              <Drawer.Header>
                <Drawer.Heading>{title}</Drawer.Heading>
              </Drawer.Header>
              <Drawer.Body onClick={closeOnLink} onSubmit={() => state.close()}>
                <nav aria-label={label} data-slot="site-nav-mobile">
                  <WithCurrent
                    items={items}
                    render={(current) => (
                      <ul className={cn("flex flex-col", classNames?.list)}>
                        {items.map((item) => (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              aria-current={
                                item.href === current ? "page" : undefined
                              }
                              className={cn(
                                drawerRowClass,
                                "aria-[current=page]:font-bold aria-[current=page]:text-accent",
                                classNames?.link
                              )}
                            >
                              {item.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  />
                </nav>
                {/* 아래 묶음 — 메뉴와 같은 줄 꼴로 이어진다(간격 0 · 구분선 — 6차 #14). 줄 꼴은 쓰는 쪽이 drawerRowClass로 */}
                {children && (
                  <div className={cn("flex flex-col", classNames?.extra)}>
                    {children}
                  </div>
                )}
                {/* 모드 바꾸기 한 줄(backlog 38) — 좁은 화면에서는 머리글의 해 · 달 대신 여기서 */}
                {themeRow && <ThemeMenuRow className="mt-4" />}
              </Drawer.Body>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
    </div>
  )
}
