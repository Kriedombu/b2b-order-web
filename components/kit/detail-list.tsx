// 이름 · 값 목록 — 이름 | 값 두 열(6차 ④ 10 — 2026-11-14 · 어드민 components/kit/detail-section.tsx DetailList와 같은 이름 · 같은 뜻).
// 이름 칸은 기본 auto(그 목록의 가장 긴 이름 폭) · 이름 끝 → 값 12px(6차 고침 ③ 간격 훑기 기준 — 전: 화면마다 5.5 · 6 · 7rem · auto 제각각).
// 이름 칸 폭을 맞춰야 하는 곳(옆으로 선 두 목록 — 인쇄 당사자 칸)은 nameWidth로 고정한다. 값 열은 1fr(전과 같음).
// 두 꼴로 쓴다: items(이름 · 값 배열 — 어드민 꼴) 또는 children(dt · dd를 그대로 — 줄마다 data-* · 조건 줄이 있는 곳). 서버 컴포넌트에서도 쓴다
// 쓰지 않는 곳: 금액 합계(값 오른쪽 정렬 표 꼴) · 상품 정보 표(칸마다 바탕 · 줄) · 바닥글 사업자 정보(한 줄 꼴)
import { Fragment } from "react"

import { cn } from "@/lib/utils"

export function DetailList({
  items,
  nameWidth = "auto",
  className,
  children,
  ...rest
}: {
  items?: { label: React.ReactNode; value: React.ReactNode; key?: string }[]
  /** 이름 칸 폭 — 기본 auto(가장 긴 이름). 고정이 필요하면 CSS 길이(예 「7rem」) */
  nameWidth?: "auto" | `${number}rem`
  className?: string
  children?: React.ReactNode
} & Omit<React.HTMLAttributes<HTMLDListElement>, "children">) {
  return (
    <dl
      {...rest}
      data-detail-list=""
      style={
        nameWidth === "auto"
          ? undefined
          : { gridTemplateColumns: `${nameWidth} 1fr` }
      }
      className={cn(
        "grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm",
        className
      )}
    >
      {items?.map((it, i) => (
        <Fragment key={it.key ?? i}>
          <dt className="text-muted">{it.label}</dt>
          <dd className="min-w-0 break-keep">{it.value}</dd>
        </Fragment>
      ))}
      {children}
    </dl>
  )
}
