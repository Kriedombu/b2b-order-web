// 메뉴 아이콘 — NavItem.icon 이름 → lucide 아이콘. 아이콘 + 글자 탭 머리글(앱형)이 그린다(NavLinks withIcons)
// 이름으로 두는 까닭: 메뉴 값(lib/site.ts)은 글자 데이터라 서버 · 클라이언트 경계를 그대로 넘는다(컴포넌트 함수는 넘지 못한다)
// 장식이다(aria-hidden) — 메뉴 이름은 글자가 말한다. 필요한 아이콘은 여기 더한다
import {
  BookmarkIcon,
  CircleCheckIcon,
  HouseIcon,
  LayoutGridIcon,
  ListIcon,
  SearchIcon,
  UserRoundIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

const ICONS = {
  home: HouseIcon,
  grid: LayoutGridIcon,
  list: ListIcon,
  search: SearchIcon,
  check: CircleCheckIcon,
  bookmark: BookmarkIcon,
  user: UserRoundIcon,
} as const

export type NavIconName = keyof typeof ICONS

export function NavIcon({
  name,
  className,
}: {
  name: string
  className?: string
}) {
  const Icon = ICONS[name as NavIconName]
  if (!Icon) return null
  return (
    <Icon aria-hidden className={cn("size-[1.125rem] shrink-0", className)} />
  )
}
