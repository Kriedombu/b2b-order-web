// 쪽 번호(링크) — 목록의 쪽을 주소(?page=)로 (backlog 17 · B4 · backlog 20 · B24)
// HeroUI Pagination의 뼈대(nav · ul · li · 요약)와 모양(pagination__link)을 그대로 쓰고, 쪽 칸만 Next 링크로 그린다 —
// Pagination.Link는 react-aria 단추라 주소가 없다(자바스크립트 없이 · 새 탭 · 공유가 안 된다)
// 좁은 폭(640px 미만)은 「이전 · 3 / 10쪽 · 다음」 한 줄 — 번호를 다 늘어놓으면 360에서 넘친다. 넓으면 번호 + 줄임(…)
// 지금 쪽은 aria-current="page" + 강조색 채움(HeroUI 기본은 옅은 회색이라 둘레와 3:1이 안 된다 — WCAG 1.4.11)
// 첫 쪽의 「이전」 · 끝 쪽의 「다음」은 자리만 남기고 감춘다(invisible) — 흐리게 두면 글자 대비가 모자라고(실측 2.52:1 — 접근성 게이트), 빼면 번호가 옆으로 밀린다
import Link from "next/link"
import { Pagination, paginationVariants } from "@heroui/react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { type QueryRecord, hrefWith } from "@/components/kit/list-query"
import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { componentsKitPageLinks as tx } from "@/lib/copy/ko"

/** 보일 쪽 번호 — 처음 · 끝 · 지금 쪽 앞뒤 siblings. 한 칸만 비면 그 번호를, 더 비면 줄임표(gap) */
export function pageWindow(page: number, count: number, siblings = 1) {
  const keep = new Set([1, count])
  for (let p = page - siblings; p <= page + siblings; p++)
    if (p >= 1 && p <= count) keep.add(p)
  const sorted = [...keep].sort((a, b) => a - b)
  const out: (number | "gap")[] = []
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1]
    if (i && p - prev === 2) out.push(p - 1)
    else if (i && p - prev > 2) out.push("gap")
    out.push(p)
  })
  return out
}

export function PageLinks({
  path,
  sp,
  page,
  pageCount,
  summary,
  label = tx.peijiIdong,
  siblings = 1,
  className,
  classNames,
}: {
  path: string
  sp: QueryRecord
  page: number
  pageCount: number
  /** 왼쪽 요약 — 어드민과 같은 꼴 「7–12 / 24개」(6차 ④ 9 · 지금 보이는 범위 / 전체) */
  summary?: React.ReactNode
  label?: string
  siblings?: number
  className?: string
  classNames?: SlotClassNames<"summary" | "list" | "link" | "current">
}) {
  if (pageCount <= 1) return null
  const slots = paginationVariants({ size: "lg" })
  const href = (p: number) =>
    hrefWith(path, sp, { page: p > 1 ? String(p) : null })
  const link = cn(slots.link(), classNames?.link)
  const nav = cn(link, "pagination__link--nav")
  const current = cn(
    "font-semibold [--pagination-link-bg-hover:var(--accent-hover)] [--pagination-link-bg-pressed:var(--accent-hover)] [--pagination-link-bg:var(--accent)] [--pagination-link-fg:var(--accent-foreground)]",
    classNames?.current
  )
  const prev =
    page > 1 ? (
      <Link href={href(page - 1)} className={nav}>
        <ChevronLeftIcon aria-hidden className="size-4" />
        {tx.ijeon}
        <span className="sr-only">{tx.peiji}</span>
      </Link>
    ) : (
      <span aria-hidden className={cn(nav, "invisible")}>
        <ChevronLeftIcon className="size-4" />
        {tx.ijeon}
      </span>
    )
  const next =
    page < pageCount ? (
      <Link href={href(page + 1)} className={nav}>
        {tx.daeum}
        <span className="sr-only">{tx.peiji}</span>
        <ChevronRightIcon aria-hidden className="size-4" />
      </Link>
    ) : (
      <span aria-hidden className={cn(nav, "invisible")}>
        {tx.daeum}
        <ChevronRightIcon className="size-4" />
      </span>
    )
  return (
    <Pagination aria-label={label} size="lg" className={className}>
      {summary && (
        <Pagination.Summary className={cn("tabular-nums", classNames?.summary)}>
          {summary}
        </Pagination.Summary>
      )}
      {/* 좁은 폭 — 이전 · 지금/전체 · 다음 */}
      <Pagination.Content className={cn("sm:hidden", classNames?.list)}>
        <Pagination.Item>{prev}</Pagination.Item>
        <Pagination.Item>
          <span className="px-2 text-sm tabular-nums">
            <span className="sr-only">
              {tx.jeonche}
              {pageCount}
              {tx.peijiJung}
            </span>
            {page}
            <span aria-hidden> / {pageCount}</span>
            {tx.peiji2}
          </span>
        </Pagination.Item>
        <Pagination.Item>{next}</Pagination.Item>
      </Pagination.Content>
      {/* 넓은 폭 — 번호 + 줄임 */}
      <Pagination.Content className={cn("hidden sm:flex", classNames?.list)}>
        <Pagination.Item>{prev}</Pagination.Item>
        {pageWindow(page, pageCount, siblings).map((p, i) =>
          p === "gap" ? (
            <Pagination.Item key={`gap-${i}`}>
              <Pagination.Ellipsis />
            </Pagination.Item>
          ) : (
            <Pagination.Item key={p}>
              <Link
                href={href(p)}
                aria-current={p === page ? "page" : undefined}
                data-active={p === page ? "true" : undefined}
                className={cn(link, p === page && current)}
              >
                <span className="sr-only">
                  {p}
                  {tx.peiji2}
                </span>
                <span aria-hidden>{p}</span>
              </Link>
            </Pagination.Item>
          )
        )}
        <Pagination.Item>{next}</Pagination.Item>
      </Pagination.Content>
    </Pagination>
  )
}
