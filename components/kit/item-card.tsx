// 카드 — 제목 링크 하나로 카드 전체를 누른다 · 행동 칸은 그 위 · 제목 수준 prop · HeroUI Card (backlog 16 · B7 · B15)
// 근거: 참고 구현 8곳(제목 링크 after:inset-0 — 4LIB 9벌) · 2WDI · 3WDI(HeroUI Card)
// - 카드 전체를 <a>로 감싸지 않는다: 안의 글이 모두 링크 이름이 되어 길게 읽히고, 안에 단추를 둘 수 없다(a 안 button 금지)
// - 제목 링크의 ::after가 카드 전체를 덮는다(HeroUI Card는 relative) — 어디를 눌러도 제목 링크로 간다
// - 행동 칸(actions)은 relative z-10으로 그 덮개 위 — 저장 · 지우기 단추 · 다른 링크가 눌린다(동작 시험 scripts/flow/card.mjs)
//   (HeroUI 단추는 스스로 relative라 z-10 없이도 덮개 위에 그려진다 — 덮개에 가리는 것은 일반 링크 · 글 같은 position 없는 것)
// - 키보드 포커스는 카드 테두리 전체에 고리(링크 ::after의 outline). 마우스를 올리면 제목에 밑줄
// - 제목은 Card.Title(h3로 고정) 대신 수준을 받는 제목 — 목록 화면의 카드는 h2, 섹션 안의 카드는 h3
import Link from "next/link"
import { Card } from "@heroui/react"

import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"

export function ItemCard({
  href,
  title,
  headingLevel = "h3",
  media,
  eyebrow,
  meta,
  description,
  actions,
  layout = "vertical",
  variant = "default",
  className,
  classNames,
  children,
}: {
  href: string
  title: React.ReactNode
  headingLevel?: "h2" | "h3" | "h4"
  /** 그림 자리(CoverPlaceholder · 사진) — 장식이면 그 안에서 aria-hidden */
  media?: React.ReactNode
  /** 제목 위 작은 줄(분류 · 상태 칩) */
  eyebrow?: React.ReactNode
  /** 제목 아래 보조 줄(날짜 · 위치) */
  meta?: React.ReactNode
  /** 설명 — 두 줄까지 */
  description?: React.ReactNode
  /** 행동 칸(저장 · 지우기 단추) — 카드 덮개 위에 놓여 눌린다 */
  actions?: React.ReactNode
  /** vertical: 그림 위 · 글 아래(격자) / horizontal: 그림 왼쪽 · 글 오른쪽(줄 목록) */
  layout?: "vertical" | "horizontal"
  variant?: "default" | "secondary" | "tertiary" | "transparent"
  className?: string
  classNames?: SlotClassNames<
    | "media"
    | "body"
    | "eyebrow"
    | "title"
    | "link"
    | "meta"
    | "description"
    | "actions"
  >
  /** 설명 아래 더 붙일 것(정도 막대 등 — 누르는 것이 아닌 것) */
  children?: React.ReactNode
}) {
  const H = headingLevel
  const horizontal = layout === "horizontal"
  return (
    <Card
      variant={variant}
      data-slot="item-card"
      className={cn(
        "group",
        horizontal && "flex-row items-start gap-4",
        className
      )}
    >
      {media && (
        <div
          className={cn(
            horizontal ? "w-20 shrink-0 sm:w-28" : "w-full",
            classNames?.media
          )}
        >
          {media}
        </div>
      )}
      <div
        className={cn("flex min-w-0 flex-1 flex-col gap-1.5", classNames?.body)}
      >
        {eyebrow && (
          <div
            className={cn(
              "flex flex-wrap items-center gap-1.5",
              classNames?.eyebrow
            )}
          >
            {eyebrow}
          </div>
        )}
        <H
          className={cn(
            "line-clamp-2 font-heading text-base leading-snug font-semibold",
            classNames?.title
          )}
        >
          <Link
            href={href}
            className={cn(
              "group-hover:underline after:absolute after:inset-0 after:rounded-(--card-radius) focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus",
              classNames?.link
            )}
          >
            {title}
          </Link>
        </H>
        {meta && (
          <div className={cn("text-sm text-muted", classNames?.meta)}>
            {meta}
          </div>
        )}
        {description && (
          <p
            className={cn(
              "line-clamp-2 text-sm text-muted",
              classNames?.description
            )}
          >
            {description}
          </p>
        )}
        {children}
        {actions && (
          <div
            data-slot="item-card-actions"
            className={cn(
              "relative z-10 mt-1 flex flex-wrap items-center gap-2",
              classNames?.actions
            )}
          >
            {actions}
          </div>
        )}
      </div>
    </Card>
  )
}
