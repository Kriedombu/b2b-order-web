// 링크를 단추 모양으로 — HeroUI buttonVariants 클래스를 Next 링크에(6차 ④ 11 — 2026-11-14 · 어드민 components/kit/button-link.tsx 꼴). 서버 컴포넌트에서도 쓴다.
// 크기 · 색을 한 곳에서: 주요 행동은 size="lg"(좁은 폭 44 · 넓은 폭 40 — HeroUI 기준) · 보조는 tone="outline".
// 기다림 표시는 셸 한 곳(components/site/nav-progress.tsx — 같은 사이트 링크를 누르면 맨 위 막대 · 화면 읽기 글)이라 링크마다 달지 않는다(어드민은 NavPending을 링크 안에)
// cn을 거쳐 쓰는 쪽 className과 충돌하는 클래스가 정리된다
import Link from "next/link"
import { buttonVariants } from "@heroui/react"

import { cn } from "@/lib/utils"

export function ButtonLink({
  tone = "primary",
  size = "md",
  fullWidth,
  className,
  children,
  ...link
}: {
  /** primary 채움(주 행동) · outline 윤곽(보조) */
  tone?: "primary" | "outline"
  size?: "sm" | "md" | "lg"
  fullWidth?: boolean
  className?: string
  children: React.ReactNode
} & Omit<React.ComponentProps<typeof Link>, "className" | "children">) {
  return (
    <Link
      {...link}
      className={cn(
        buttonVariants({ variant: tone, size, fullWidth }),
        className
      )}
    >
      {children}
    </Link>
  )
}
