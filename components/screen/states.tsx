// 화면 상태 칸 — 오류(다시 시도) · 빈 상태 · 불러오는 중. 화면 단위(홈 · 목록 · 상세 · 마이페이지)가 같이 쓴다
// 이 칸들은 원래 프리셋 화면 변형의 parts.tsx에 있었다 — 화면 변형을 지우며(W1 단위 1) 함께 사라져 여기 다시 둔다
// 모양은 토큰(색 · 모서리)을 따른다. HeroUI 부품(Alert · EmptyState · Skeleton)을 먼저 쓴다
import type { ReactNode } from "react"
import { Alert, EmptyState, Skeleton } from "@heroui/react"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { componentsScreenStates as tx, common as tc } from "@/lib/copy/ko"
import { ButtonLink } from "@/components/kit/button-link"
import { TextLink } from "@/components/kit/text-link"

/** 본 조회 실패 — 이유 + 다시 시도(같은 주소를 다시 연다) */
export function ErrorBlock({
  title,
  text,
  retryHref,
  className,
}: {
  title: string
  text: string
  retryHref: string
  className?: string
}) {
  return (
    <Alert status="danger" className={className}>
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{title}</Alert.Title>
        <Alert.Description>{text}</Alert.Description>
        <ButtonLink href={retryHref} size="sm" className="mt-3 self-start">
          {tc.dasiSido}
        </ButtonLink>
      </Alert.Content>
    </Alert>
  )
}

/** 빈 상태 — 무엇이 없는지 + 다음에 할 일. props는 어드민 components/kit/data-table.tsx EmptyBlock과 같다(6차 ④ 12 — 아이콘 선택 · 제목 · 글 · 행동 · 덧붙임).
 *  모양은 앱마다(웹 — 쪽 안 왼쪽 정렬 · 점선 틀 · 밑줄 링크 / 어드민 — 표 안 가운데 · 단추) */
export function EmptyBlock({
  icon: Icon,
  title,
  text,
  action,
  className,
  children,
}: {
  /** 제목 위 아이콘(장식 — 선택) */
  icon?: LucideIcon
  title: string
  text?: string
  action?: { label: string; href: string }
  className?: string
  /** 글 아래 덧붙임(안내 줄 · 다른 링크 — 검색 빈 결과의 품번 안내 · W8 개선 처음-03) */
  children?: ReactNode
}) {
  return (
    <EmptyState
      className={cn(
        "flex flex-col items-start gap-2 rounded-(--card-radius) border border-dashed border-separator p-6",
        className
      )}
    >
      {Icon && <Icon aria-hidden className="size-6" />}
      <p className="font-semibold text-foreground">{title}</p>
      {text && <p>{text}</p>}
      {children}
      {action && (
        <TextLink href={action.href} className="mt-1">
          {action.label}
        </TextLink>
      )}
    </EmptyState>
  )
}

/** 불러오는 중 — 카드 격자(그림 + 두 줄). 읽어 주는 글은 하나(role=status) */
export function LoadingCards({
  count = 5,
  label = tx.sangpumeulBulreooneun,
  className,
}: {
  count?: number
  label?: string
  className?: string
}) {
  return (
    <div
      role="status"
      className={cn(
        "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5",
        className
      )}
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          aria-hidden
          className={cn(
            "flex flex-col gap-3 rounded-(--card-radius) border border-border p-3",
            i >= 2 && "hidden md:flex",
            i >= 3 && "md:hidden lg:flex"
          )}
        >
          <Skeleton className="aspect-square w-full rounded-(--radius)" />
          <Skeleton className="h-4 w-3/4 rounded" />
          <Skeleton className="h-3 w-1/2 rounded" />
        </div>
      ))}
    </div>
  )
}
