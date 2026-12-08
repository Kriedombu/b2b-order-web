"use client"

// 고정 머리글 — 스크롤해도 화면 위에 남고, 내려가면 얇아진다 (backlog 36 · D55-① · 납품 조건 4-7)
// - 머리글 변형(d-b3)이 <header> 대신 이것을 쓴다. 얇아지는 칸은 쓰는 쪽이 group-data-[scrolled]/header:로 고른다
//   (예: 「h-20 group-data-[scrolled]/header:h-14」 + transition-[height,padding] motion-reduce:transition-none — 움직임 줄이기면 전환 없이)
// - 좁은 화면은 양옆 여백도 16 → 8px — 바로 안의 Container(data-slot=container)를 app/globals.css 한 곳이 고른다(넓은 화면은 그대로)
// - 얇아짐은 사이를 둔다: SHRINK_AT 넘게 내리면 얇게, GROW_AT 위로 올라와야 다시 두껍게 — 같은 값이면 얇아지며 줄어든 문서 높이 때문에
//   스크롤 위치가 문턱 위아래를 오가며 머리글이 떨린다(문서가 문턱보다 조금만 긴 화면)
// - 높이를 --header-h(<html>)에 적는다 — app/globals.css의 scroll-padding-top이 써서 Tab 초점 · 앵커가 머리글 밑에 숨지 않는다
//   (WCAG 2.2 SC 2.4.11 초점 가려지지 않음). 머리글 아래 붙는 칸(sticky 옆 칸)도 top-[calc(var(--header-h)+…)]로
// - 레이아웃 게이트(scripts/check-layout.mjs)가 data-slot=site-header로 잰다: 스크롤 뒤 위에 남고 높이가 줄어듦(360 · 1280) ·
//   Tab · Shift+Tab 초점이 머리글 밑에 숨지 않음 · 200% 확대(640px)에서 얇아진 머리글이 화면 높이의 20% 이하 · 움직임 줄이기면 전환 없음
import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

const SHRINK_AT = 64
const GROW_AT = 8

export function StickyHeader({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let on = false
    const update = () => {
      const next = on ? window.scrollY > GROW_AT : window.scrollY > SHRINK_AT
      if (next !== on) {
        on = next
        setScrolled(next)
      }
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => window.removeEventListener("scroll", update)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const root = document.documentElement
    const write = () =>
      root.style.setProperty("--header-h", `${el.offsetHeight}px`)
    write()
    const observer = new ResizeObserver(write)
    observer.observe(el)
    return () => {
      observer.disconnect()
      root.style.removeProperty("--header-h")
    }
  }, [])

  return (
    <header
      ref={ref}
      data-slot="site-header"
      data-scrolled={scrolled ? "" : undefined}
      className={cn(
        "group/header sticky top-0 z-40 border-b border-transparent bg-background transition-colors data-[scrolled]:border-separator motion-reduce:transition-none",
        className
      )}
    >
      {children}
    </header>
  )
}
