"use client"

// U03 상세 사진(계약 1.4.0 ProductDetail.images — 관리자가 정한 순서 · 대표는 image 1.5.0) — 큰 그림(large) 넘김 + 아래 작은 그림 단추 줄(이미지 설계안 §2-6)
// 넘김(2026-10-27 결정 「캐러셀 · 대표 분리」 · WAI-ARIA APG Carousel · 근거 docs/레이아웃-근거.md 「넘김(캐러셀)」 상세 줄):
// - 첫 사진에서 시작하고 정한 순서대로 돈다(W8 개선 처음-15 — 대표에서 시작하면 「3 / 5」로 열려 앞 사진이 없는 줄 알았다 ·
//   W7 질문 Q65 권고 답 「첫 사진부터」 — 2026-10-27 「대표에서 시작」을 바꿈. 대표는 목록 · 장바구니 카드의 그림) — 끝에서 다음 → 처음 · 처음에서 이전 → 끝(무한 순환)
// - 자동 넘김 없음(사람이 넘긴다 — 그래서 회전 멈춤 단추도 없다 · WCAG 2.2.2) · 이전 · 다음 단추 · 휴대폰 밀기 · 캐러셀 안에 초점이 있을 때 ← →
// - 「3 / 5」 위치 표시만 바뀔 때 읽힌다(aria-live polite — 큰 그림 전체를 다시 읽지 않게) · 지금 사진만 보이고(나머지는 aria-hidden · inert) eager — 나머지는 lazy
// - 넘김은 늘 한 칸 미끄러진다(사용자 2026-10-28 — W2 가정 G14 바뀜) — 거리와 무관하게 지금 사진이 빠지며 고른 사진이 들어온다(중간 사진을 지나가지 않는다 ·
//   끝 ↔ 처음 · 작은 그림으로 멀리도). 방향: 다음 · 왼쪽으로 밀기 → 오른쪽에서 · 이전 · 오른쪽으로 밀기 → 왼쪽에서 · 작은 그림은 순서가 뒤면 오른쪽에서, 앞이면 왼쪽에서
//   사진은 한 틀에 겹쳐 두고(지금 사진만 보임) 두 장만 Web Animations로 움직인다 — 미끄러지는 중에 또 넘기면 하던 것을 바로 끝 상태로 놓고 새로 미끄러진다
//   (빈 틀 · 겹친 두 장 · 위치 표시와 다른 사진이 남지 않는다) · 움직임 줄이기면 늘 바로
// 작은 그림 단추는 HeroUI ToggleButton(aria-pressed — 고른 칸은 강조색 테두리 · globals.css ④) · 이름 「사진 i 보기」 · 정한 순서 그대로.
// 고른 사진을 다시 눌러도 그대로(토글이 꺼지지 않는다 — 늘 한 장이 고른 상태). 큰 그림 alt는 「{품명} — 사진 i/n」
// 1장이면 넘김 · 단추 줄 없이 한 장 · 0장이면 분류 아이콘(ProductThumb)
// HeroUI v3에 캐러셀이 없다 — 단추 모양만 HeroUI(buttonVariants · components/kit/rail.tsx와 같은 꼴)
import { useId, useLayoutEffect, useRef, useState } from "react"
import { buttonVariants, ToggleButton } from "@heroui/react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import type { ProductImage } from "@/lib/api/types"
import { cn } from "@/lib/utils"

import { ProductThumb } from "./product-card"
import { ProductPhoto } from "./product-photo"
import { componentsProductProductGallery as tx } from "@/lib/copy/ko"

/** 밀기로 넘기는 가로 거리(px) — 세로 움직임보다 커야 한다(세로는 쪽 스크롤) */
const SWIPE = 40
/** 한 칸 미끄러지는 시간(ms) */
const SLIDE_MS = 300

export function ProductGallery({
  name,
  categoryId,
  images,
  className,
}: {
  name: string
  categoryId: string
  images: ProductImage[]
  className?: string
}) {
  const n = images.length
  const id = useId()
  const [view, setView] = useState(() => ({
    at: 0,
    /** 빠지는 사진 자리(-1이면 움직임 없음) · 들어오는 쪽(1 오른쪽에서 · -1 왼쪽에서) */
    from: -1,
    dir: 1,
  }))
  const touch = useRef<{ x: number; y: number } | null>(null)
  const slides = useRef<(HTMLDivElement | null)[]>([])
  const moving = useRef<Animation[]>([])
  const at = Math.min(view.at, Math.max(0, n - 1))

  // 그리기 전에 두 장의 움직임을 건다 — 하던 움직임은 끝 상태로(취소하면 지금 상태 그대로의 자리 · 보임으로 돌아간다)
  useLayoutEffect(() => {
    for (const a of moving.current) a.cancel()
    moving.current = []
    const out = slides.current[view.from]
    const into = slides.current[at]
    if (
      !out ||
      !into ||
      out === into ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return
    const timing = { duration: SLIDE_MS, easing: "ease-out" }
    moving.current = [
      out.animate(
        [
          { transform: "translateX(0)", visibility: "visible" },
          {
            transform: `translateX(${-view.dir * 100}%)`,
            visibility: "visible",
          },
        ],
        timing
      ),
      into.animate(
        [
          { transform: `translateX(${view.dir * 100}%)` },
          { transform: "translateX(0)" },
        ],
        timing
      ),
    ]
  }, [view, at])

  if (n <= 1)
    return (
      <div
        data-slot="product-gallery"
        className={cn("flex flex-col gap-3", className)}
      >
        <ProductThumb
          categoryId={categoryId}
          image={images[0] ?? null}
          size="large"
          alt={n ? tx.imiji11(name) : ""}
          eager
          priority
          className="w-full"
        />
      </div>
    )

  /** dir — 고른 사진이 들어오는 쪽(1 오른쪽에서 · -1 왼쪽에서) */
  const go = (to: number, dir: number) => {
    const next = (to + n) % n
    if (next !== at) setView({ at: next, from: at, dir })
  }
  const arrow = cn(
    buttonVariants({ variant: "outline", isIconOnly: true }),
    "absolute top-1/2 z-10 -translate-y-1/2 bg-surface/90"
  )

  return (
    <section
      aria-roledescription="carousel"
      aria-label={tx.imiji(name)}
      data-slot="product-gallery"
      data-at={at + 1}
      onKeyDown={(e) => {
        if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault()
          const dir = e.key === "ArrowRight" ? 1 : -1
          go(at + dir, dir)
        }
      }}
      className={cn("flex flex-col gap-3", className)}
    >
      <div
        data-slot="gallery-frame"
        className="relative aspect-square w-full touch-pan-y overflow-hidden rounded-(--radius) bg-default text-muted"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse")
            touch.current = { x: e.clientX, y: e.clientY }
        }}
        onPointerUp={(e) => {
          const start = touch.current
          touch.current = null
          if (!start) return
          const dx = e.clientX - start.x
          if (
            Math.abs(dx) >= SWIPE &&
            Math.abs(dx) > Math.abs(e.clientY - start.y)
          )
            go(at + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1)
        }}
        onPointerCancel={() => (touch.current = null)}
      >
        <div
          id={`${id}-slides`}
          data-slot="gallery-track"
          className="relative size-full"
        >
          {images.map((img, i) => (
            <div
              key={img.key}
              ref={(el) => {
                slides.current[i] = el
              }}
              role="group"
              aria-roledescription={tx.imiji2}
              aria-label={`${i + 1} / ${n}`}
              aria-hidden={i === at ? undefined : true}
              inert={i !== at}
              data-slot="gallery-slide"
              data-current={i === at || undefined}
              className={cn(
                "absolute inset-0 flex items-center justify-center",
                i !== at && "invisible"
              )}
            >
              <ProductPhoto
                image={img}
                size="large"
                categoryId={categoryId}
                alt={tx.imiji3(name, i + 1, n)}
                eager={i === at}
                priority={i === 0}
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          aria-label={tx.ijeonImiji}
          aria-controls={`${id}-slides`}
          data-slot="gallery-prev"
          onClick={() => go(at - 1, -1)}
          className={cn(arrow, "left-2")}
        >
          <ChevronLeftIcon aria-hidden />
        </button>
        <button
          type="button"
          aria-label={tx.daeumImiji}
          aria-controls={`${id}-slides`}
          data-slot="gallery-next"
          onClick={() => go(at + 1, 1)}
          className={cn(arrow, "right-2")}
        >
          <ChevronRightIcon aria-hidden />
        </button>
        <p
          aria-live="polite"
          aria-atomic="true"
          data-slot="gallery-position"
          className="absolute right-2 bottom-2 rounded-full bg-surface/90 px-2.5 py-0.5 text-sm text-foreground tabular-nums"
        >
          <span className="sr-only">{tx.imiji4}</span>
          {at + 1} / {n}
        </p>
      </div>
      <ul data-slot="gallery-thumbs" className="flex flex-wrap gap-2">
        {images.map((img, i) => (
          <li key={img.key}>
            <ToggleButton
              isSelected={i === at}
              onChange={() => go(i, i > at ? 1 : -1)}
              aria-label={tx.imijiBogi(i + 1)}
              className="size-16 min-w-0 overflow-hidden rounded-(--radius) p-0.5 sm:size-20"
            >
              <span className="flex size-full items-center justify-center overflow-hidden rounded-[calc(var(--radius)-2px)] bg-default text-muted">
                <ProductPhoto
                  image={img}
                  size="small"
                  categoryId={categoryId}
                  alt=""
                />
              </span>
            </ToggleButton>
          </li>
        ))}
      </ul>
    </section>
  )
}
