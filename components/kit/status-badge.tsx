// 상태 배지 — 어드민 components/kit/status-badge.tsx 꼴(6차 ④ 6 — 2026-11-14 · W8 컴포넌트 교차 점검 1절 6).
// HeroUI Chip soft · 아이콘 + 글 · 알약 꼴(9999px) · 글자 600 · 줄바꿈 없음. 색만으로 뜻을 전하지 않는다(WCAG 1.4.1 — 글 + 아이콘 모양).
// 부품은 도메인을 모른다 — 받은 상태 글을 그대로 쓰고, 색 · 아이콘은 대응표(components/order/status-tones.ts 한 곳)에서 받는다. 서버 컴포넌트에서도 쓴다
import { Chip } from "@heroui/react"
import { Circle, type LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/** 색 — HeroUI Chip color(옅은 바탕 · 글자 쌍은 토큰 *-soft · *-soft-foreground) */
export type StatusColor =
  "accent" | "warning" | "success" | "danger" | "default"
export type StatusTone = { color: StatusColor; icon: LucideIcon }

const FALLBACK: StatusTone = { color: "default", icon: Circle }

export function StatusBadge({
  status,
  tone = FALLBACK,
  className,
  ...data
}: {
  /** 보이는 상태 글 */
  status: React.ReactNode
  /** 색 · 아이콘(대응표) — 없으면 회색 + 점 */
  tone?: StatusTone
  className?: string
} & Record<`data-${string}`, string>) {
  const { color, icon: Icon } = tone
  return (
    <Chip
      size="sm"
      variant="soft"
      color={color}
      className={cn("rounded-full font-semibold whitespace-nowrap", className)}
      {...data}
    >
      <Icon aria-hidden className="size-3.5" />
      {status}
    </Chip>
  )
}
