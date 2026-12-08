// 칩 줄(링크) — 하나만 고르는 거르기 · 탭 (backlog 17 · B4)
// 칩마다 그 조건을 건 주소로 가는 링크 — 자바스크립트 없이도 · 새 탭 · 공유. 고른 칩은 aria-current="true"
// HeroUI Chip은 누를 수 없는 표시(span)이고 TagGroup은 고르기 격자(grid — 링크가 아니다) — 주소를 바꾸는 칩은 링크라 직접 짠다(모양만 칩)
// 서버 화면에서 그대로 쓴다(sp = 페이지의 searchParams). 쪽 번호 · 상태 스위치는 지운 주소로 간다
import Link from "next/link"

import { type QueryRecord, hrefWith, one } from "@/components/kit/list-query"
import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { common as tc } from "@/lib/copy/ko"

export function QueryChips({
  path,
  sp,
  param,
  options,
  allLabel = tc.jeonche,
  label,
  className,
  classNames,
}: {
  /** 목록 화면 경로 */
  path: string
  sp: QueryRecord
  param: string
  options: { value: string; label: string }[]
  /** 조건 없음 칩의 이름 — null이면 없음 */
  allLabel?: string | null
  /** 칩 묶음의 접근 이름(예: 「분류」) */
  label: string
  className?: string
  classNames?: SlotClassNames<"list" | "chip">
}) {
  const raw = one(sp[param]) ?? ""
  const items =
    allLabel === null ? options : [{ value: "", label: allLabel }, ...options]
  const current = items.some((o) => o.value === raw) ? raw : ""
  return (
    <nav aria-label={label} className={className}>
      <ul className={cn("flex flex-wrap gap-2", classNames?.list)}>
        {items.map((o) => (
          <li key={o.value || "_all"}>
            <Link
              href={hrefWith(path, sp, { [param]: o.value || null })}
              aria-current={o.value === current ? "true" : undefined}
              scroll={false}
              className={cn(
                "inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-medium transition-colors hover:bg-default aria-[current=true]:border-accent aria-[current=true]:bg-accent aria-[current=true]:text-accent-foreground",
                classNames?.chip
              )}
            >
              {o.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
