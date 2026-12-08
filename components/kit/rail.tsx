"use client"

// 넘김 줄(캐러셀) — 가로 스크롤 스냅 + 이전 · 다음 단추 + 점 (backlog 27 · B37)
// 근거: 참고 구현 4LIB 다섯 벌(guide-banner · cover-rail · shelf-rail · shelf-row · rail) · 캐러셀 권고
// - 자동 넘김 없음 — 저절로 바뀌면 읽는 중에 내용이 사라지고, 멈출 수단을 따로 줘야 한다(WCAG 2.2.2). 사람이 넘긴다
// - 손가락 · 트랙패드로 그냥 밀어도 되고(스크롤 스냅), 단추는 한 화면씩, 점은 그 화면으로
// - 움직임 줄이기(prefers-reduced-motion: reduce)면 미끄러지지 않고 바로 옮긴다
// - 묶음은 aria-roledescription="carousel" + 제목 이름. 줄은 목록(ul) — 몇 개 중 몇 번째는 목록이 말한다
// - 줄(ul)은 relative — 카드 안 sr-only(absolute) 글이 줄 밖 조상을 기준으로 잡혀 문서 가로 넘침을 만들지 않게(4LIB W-L3)
// - 끝에 닿은 단추는 aria-disabled(포커스는 남는다 — disabled면 누르던 단추에서 포커스가 문서 처음으로 튄다)
// - 한 화면에 다 들어가면 단추 · 점을 그리지 않는다
// - 단추 자리(controls): header(기본 — 제목 줄 오른쪽) · footer(줄 아래 한 줄에 이전 · 점 · 다음 — 상자형 배너)
//   프리셋 변형(components/presets)은 이 부품 하나를 칸마다 classNames로 바꿔 쓴다(배너 넘김 · 표지 줄 · 겹친 화살표)
// - HeroUI v3에 캐러셀이 없다 — 단추 모양만 HeroUI(buttonVariants)
import {
  Children,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"
import { buttonVariants } from "@heroui/react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { componentsKitRail as tx } from "@/lib/copy/ko"

type View = { page: number; pages: number; start: boolean; end: boolean }

/** 점은 이만큼까지(그보다 길면 점이 아니라 단추로 넘긴다) */
const MAX_PAGES = 20

export function Rail({
  title,
  label,
  headingLevel = "h2",
  description,
  action,
  dots = true,
  controls = "header",
  className,
  classNames,
  children,
}: {
  /** 묶음 제목(보이는 제목 · 묶음 이름) */
  title: React.ReactNode
  /** 단추 이름 앞말(예: 「새 항목」 → 「새 항목 이전」) — 없으면 title이 글일 때 그것 */
  label?: string
  headingLevel?: "h2" | "h3"
  description?: React.ReactNode
  /** 제목 줄 오른쪽(「모두 보기」 링크 등) */
  action?: React.ReactNode
  /** 점(쪽 표시)을 그린다 */
  dots?: boolean
  /** 이전 · 다음 단추 자리 — header: 제목 줄 오른쪽 · footer: 줄 아래 한 줄(이전 · 점 · 다음) */
  controls?: "header" | "footer"
  className?: string
  classNames?: SlotClassNames<
    | "header"
    | "intro"
    | "heading"
    | "description"
    | "controls"
    | "button"
    | "prev"
    | "next"
    | "list"
    | "item"
    | "dots"
    | "dot"
    | "mark"
  >
  /** 줄의 칸들 — 하나씩 li로 감싼다. 칸 폭은 classNames.item(기본 w-64) */
  children: React.ReactNode
}) {
  const H = headingLevel
  const id = useId()
  const ref = useRef<HTMLUListElement>(null)
  const name = label ?? (typeof title === "string" ? title : tx.seulraideu)
  const [view, setView] = useState<View>({
    page: 0,
    pages: 1,
    start: true,
    end: true,
  })

  const measure = useCallback(() => {
    const el = ref.current
    // 폭이 0이면(감춘 칸 안 · 다시 그리는 중) 재지 않는다 — 나누면 쪽 수가 무한대가 되어 점을 그리다 화면이 죽는다
    // (실측: 360 전체 화면 캡처 중 「Invalid array length」 → Next 오류 화면)
    if (!el || el.clientWidth <= 0) return
    const width = el.clientWidth
    const max = el.scrollWidth - width
    const pages =
      max <= 4
        ? 1
        : Math.min(MAX_PAGES, Math.ceil(el.scrollWidth / width - 0.05))
    const end = el.scrollLeft >= max - 4
    const page = end
      ? pages - 1
      : Math.min(pages - 1, Math.round(el.scrollLeft / width))
    setView((v) =>
      v.page === page &&
      v.pages === pages &&
      v.end === end &&
      v.start === el.scrollLeft <= 4
        ? v
        : { page, pages, start: el.scrollLeft <= 4, end }
    )
  }, [])

  // 처음 한 번 · 폭이 바뀔 때마다 다시 잰다(관찰을 시작할 때 한 번 불린다)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure])

  const go = (page: number) => {
    const el = ref.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollTo({
      left: Math.max(0, Math.min(max, page * el.clientWidth)),
      behavior: reduce ? "auto" : "smooth",
    })
  }

  const arrow = cn(
    buttonVariants({ variant: "outline", isIconOnly: true }),
    classNames?.button
  )
  const many = view.pages > 1

  const prev = (
    <button
      type="button"
      aria-label={tx.ijeon(name)}
      aria-controls={`${id}-list`}
      aria-disabled={view.start || undefined}
      data-slot="rail-prev"
      onClick={() => !view.start && go(view.page - 1)}
      className={cn(arrow, classNames?.prev)}
    >
      <ChevronLeftIcon aria-hidden />
    </button>
  )
  const next = (
    <button
      type="button"
      aria-label={tx.daeum(name)}
      aria-controls={`${id}-list`}
      aria-disabled={view.end || undefined}
      data-slot="rail-next"
      onClick={() => !view.end && go(view.page + 1)}
      className={cn(arrow, classNames?.next)}
    >
      <ChevronRightIcon aria-hidden />
    </button>
  )
  const dotGroup = dots && many && (
    <div
      role="group"
      aria-label={tx.peiji(name)}
      data-slot="rail-dots"
      className={cn("flex justify-center gap-1", classNames?.dots)}
    >
      {Array.from({ length: view.pages }, (_, i) => (
        <button
          key={i}
          type="button"
          aria-label={tx.peijiBogi(i + 1)}
          aria-current={i === view.page ? "true" : undefined}
          onClick={() => go(i)}
          className={cn(
            "group/dot grid size-6 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus",
            classNames?.dot
          )}
        >
          <span
            aria-hidden
            className={cn(
              "block h-1.5 w-1.5 rounded-full bg-muted transition-all group-aria-[current=true]/dot:w-4 group-aria-[current=true]/dot:bg-accent motion-reduce:transition-none",
              classNames?.mark
            )}
          />
        </button>
      ))}
    </div>
  )

  return (
    <section
      aria-roledescription="carousel"
      aria-labelledby={`${id}-title`}
      data-slot="rail"
      className={cn("flex min-w-0 flex-col gap-4", className)}
    >
      <div
        className={cn(
          "flex flex-wrap items-end justify-between gap-3",
          classNames?.header
        )}
      >
        <div className={cn("flex min-w-0 flex-col gap-1", classNames?.intro)}>
          <H
            id={`${id}-title`}
            className={cn(
              "font-heading text-xl font-bold",
              classNames?.heading
            )}
          >
            {title}
          </H>
          {description && (
            <div className={cn("text-sm text-muted", classNames?.description)}>
              {description}
            </div>
          )}
        </div>
        {(action || (controls === "header" && many)) && (
          <div className={cn("flex items-center gap-2", classNames?.controls)}>
            {action}
            {controls === "header" && many && (
              <>
                {prev}
                {next}
              </>
            )}
          </div>
        )}
      </div>
      <ul
        id={`${id}-list`}
        ref={ref}
        onScroll={measure}
        className={cn(
          "relative flex snap-x snap-mandatory scrollbar-none gap-4 overflow-x-auto overscroll-x-contain pb-1",
          classNames?.list
        )}
      >
        {Children.toArray(children).map((child, i) => (
          <li
            key={i}
            className={cn("w-64 shrink-0 snap-start", classNames?.item)}
          >
            {child}
          </li>
        ))}
      </ul>
      {controls === "footer" && many ? (
        <div
          data-slot="rail-controls"
          className={cn("flex items-center gap-1", classNames?.controls)}
        >
          {prev}
          {dotGroup}
          {next}
        </div>
      ) : (
        dotGroup
      )}
    </section>
  )
}
