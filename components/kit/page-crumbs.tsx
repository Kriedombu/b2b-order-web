"use client"

// 현재 위치 — HeroUI Breadcrumbs를 nav로 감싸고 한국어 이름 · 좁은 폭 줄바꿈을 붙인다 (backlog 20 · B24)
// - react-aria가 목록(ol)에 영어 이름(「Breadcrumbs」)을 붙인다 → label로 덮는다(nav와 같은 이름)
// - HeroUI 기본은 항목이 줄지 않아(shrink-0) 긴 제목이 좁은 폭에서 가로로 넘친다
//   (실측: /kit/card/item-07 @360 가로 넘침 107px — 레이아웃 게이트) → 줄바꿈 · 줄어들기
// - 링크는 react-aria 링크 — AriaRouter(components/kit/aria-router.tsx) 안에서 클라이언트 이동. 마지막 항목은 지금 페이지(링크 아님)
// - 클라이언트 부품: Breadcrumbs도 react-aria 모음이라 항목 요소를 서버에서 만들면 RSC가 미룬 조각에서 서버 렌더의 숨긴 사본이 멈출 수 있다(components/kit/table-view.tsx 머리 — W5 표에서 실측). 받는 값은 글자 · 주소뿐
import { Breadcrumbs } from "@heroui/react"

import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { componentsKitPageCrumbs as tx } from "@/lib/copy/ko"

export type Crumb = { title: string; href?: string }

export function PageCrumbs({
  items,
  label = tx.hyeonjaeWichi,
  className,
  classNames,
}: {
  /** 처음부터 지금 페이지까지 — 마지막은 href 없이 */
  items: Crumb[]
  label?: string
  className?: string
  classNames?: SlotClassNames<"list" | "item">
}) {
  return (
    <nav aria-label={label} className={className}>
      <Breadcrumbs
        aria-label={label}
        className={cn("flex-wrap", classNames?.list)}
      >
        {items.map((c, i) => (
          <Breadcrumbs.Item
            key={`${i}-${c.title}`}
            href={c.href}
            className={cn("min-w-0 shrink", classNames?.item)}
          >
            {c.title}
          </Breadcrumbs.Item>
        ))}
      </Breadcrumbs>
    </nav>
  )
}
