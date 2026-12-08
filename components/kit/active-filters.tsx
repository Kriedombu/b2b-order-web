// 걸린 조건 — 하나씩 풀기(링크) + 모두 풀기 (backlog 17 · B4)
// 지금 주소에 걸린 조건을 칩으로 보이고, 누르면 그 조건만 뺀 주소로 간다(자바스크립트 없이도). 정렬은 조건이 아니라 남긴다
// HeroUI TagGroup의 지우기 단추는 상태를 바꾸는 단추(링크 아님) — 주소를 바꾸는 것이라 링크로 직접 짠다
import Link from "next/link"
import { XIcon } from "lucide-react"

import { type QueryRecord, hrefWith } from "@/components/kit/list-query"
import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { componentsKitActiveFilters as tx } from "@/lib/copy/ko"
import { textLinkClass } from "@/components/kit/text-link"

export type ActiveFilter = {
  /** 주소 이름(예: place) */
  key: string
  /** 보이는 이름(예: 「위치: 부산」) */
  label: string
}

export function ActiveFilters({
  path,
  sp,
  items,
  label = tx.jeokyongdoenPilteo,
  clearLabel = tx.moduHaeje,
  className,
  classNames,
}: {
  path: string
  sp: QueryRecord
  /** 걸린 조건 — 비면 아무것도 그리지 않는다 */
  items: ActiveFilter[]
  label?: string
  clearLabel?: string
  className?: string
  classNames?: SlotClassNames<"label" | "list" | "chip" | "clear">
}) {
  if (!items.length) return null
  const clearAll = hrefWith(
    path,
    sp,
    Object.fromEntries(items.map((i) => [i.key, null]))
  )
  return (
    <div
      data-slot="active-filters"
      className={cn("flex flex-wrap items-center gap-2", className)}
    >
      <span aria-hidden className={cn("text-sm text-muted", classNames?.label)}>
        {label}
      </span>
      <ul
        aria-label={label}
        className={cn("flex flex-wrap gap-2", classNames?.list)}
      >
        {items.map((i) => (
          <li key={i.key}>
            <Link
              href={hrefWith(path, sp, { [i.key]: null })}
              scroll={false}
              className={cn(
                "inline-flex min-h-8 items-center gap-1 rounded-full bg-default px-3 text-sm hover:bg-default-hover",
                classNames?.chip
              )}
            >
              {i.label}
              <XIcon aria-hidden className="size-3.5" />
              <span className="sr-only">{tx.pilteoHaeje}</span>
            </Link>
          </li>
        ))}
      </ul>
      {items.length > 1 && (
        <Link
          href={clearAll}
          scroll={false}
          className={cn(
            "inline-flex min-h-8 items-center",
            textLinkClass,
            classNames?.clear
          )}
        >
          {clearLabel}
        </Link>
      )}
    </div>
  )
}
