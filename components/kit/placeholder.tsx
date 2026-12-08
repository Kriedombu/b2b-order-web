// 자리표시 그림 — 표지형(이름 글자를 얹은 색 칸) · 사진형(줄무늬) (backlog 15 · B9)
// 근거: 참고 구현 1SI · 1WDI · 1DR · 3SI · 3WDI · 4LIB(표지 자리표시 · 컨테이너 쿼리 글자 · 토큰 색)
// 견본 · 시안 단계에서 진짜 그림 대신 쓴다. 표지형은 장식이라 통째로 aria-hidden(이름은 옆 글이 말한다)
// 색은 토큰: --placeholder-1 … 6 · --placeholder-fg · --placeholder-radius · --photo-a · --photo-b(app/globals.css) — 프리셋이 덮는다
// 표지형 글자 크기는 표지 폭을 따른다(컨테이너 쿼리 단위 cqw) — 격자 · 줄 · 상세 어디서나 같은 비율로 보인다
// HeroUI Skeleton은 「불러오는 중」 표시라 여기 쓰지 않는다(이것은 그림이 들어갈 자리). HeroUI에 그림 자리표시 부품은 없다
import { placeholderTone } from "@/components/kit/placeholder-tone"
import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { componentsKitPlaceholder as tx } from "@/lib/copy/ko"

export { placeholderTone }

export type PlaceholderRatio = "2/3" | "3/4" | "1/1" | "4/3" | "16/9"

const RATIO: Record<PlaceholderRatio, string> = {
  "2/3": "aspect-2/3",
  "3/4": "aspect-3/4",
  "1/1": "aspect-square",
  "4/3": "aspect-4/3",
  "16/9": "aspect-video",
}

/** 표지형 — 색 칸 위에 이름 · 보조 글. 색은 seed(없으면 title)로 정해진다 */
export function CoverPlaceholder({
  title,
  sub,
  seed,
  tone,
  ratio = "2/3",
  className,
  classNames,
}: {
  title: string
  sub?: string
  /** 색을 고를 씨앗 — 같은 씨앗은 늘 같은 색(목록 · 상세가 같은 표지) */
  seed?: string
  /** 색 번호를 직접(1~6) */
  tone?: 1 | 2 | 3 | 4 | 5 | 6
  ratio?: PlaceholderRatio
  className?: string
  classNames?: SlotClassNames<"rule" | "title" | "sub">
}) {
  const n = tone ?? placeholderTone(seed ?? title)
  return (
    <div
      aria-hidden
      data-slot="cover-placeholder"
      className={cn(
        "@container relative w-full shrink-0 overflow-hidden rounded-(--placeholder-radius)",
        RATIO[ratio],
        className
      )}
      style={{
        background: `var(--placeholder-${n})`,
        color: "var(--placeholder-fg)",
      }}
    >
      <div className="absolute inset-0 flex flex-col justify-between gap-[4cqw] p-[9cqw]">
        <span
          className={cn(
            "block h-[1.5cqw] w-[30cqw] shrink-0 bg-current opacity-70",
            classNames?.rule
          )}
        />
        <span
          className={cn(
            "line-clamp-4 font-heading text-[10cqw] leading-[1.3] font-bold",
            classNames?.title
          )}
        >
          {title}
        </span>
        <span
          className={cn(
            "line-clamp-1 min-h-[1lh] text-[7cqw] opacity-85",
            classNames?.sub
          )}
        >
          {sub}
        </span>
      </div>
    </div>
  )
}

/** 사진형 — 비스듬한 줄무늬 + 두 색 그러데이션. children을 위에 얹을 수 있다(첫 화면 큰 그림 위 글 등) */
export function PhotoPlaceholder({
  label = tx.imijiJari,
  ratio,
  className,
  classNames,
  children,
}: {
  /** 오른쪽 아래 작은 꼬리표(장식 · aria-hidden). 빈 문자열이면 뺀다 */
  label?: string
  ratio?: PlaceholderRatio
  className?: string
  classNames?: SlotClassNames<"label">
  children?: React.ReactNode
}) {
  return (
    <div
      data-slot="photo-placeholder"
      className={cn(
        "relative overflow-hidden rounded-(--placeholder-radius)",
        ratio && RATIO[ratio],
        className
      )}
      style={{
        background:
          "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.07) 0 14px, transparent 14px 28px), linear-gradient(160deg, var(--photo-b), var(--photo-a))",
      }}
    >
      {label && (
        <span
          aria-hidden
          className={cn(
            "absolute right-3 bottom-3 rounded bg-black/70 px-2 py-0.5 text-xs text-white",
            classNames?.label
          )}
        >
          {label}
        </span>
      )}
      {children}
    </div>
  )
}
