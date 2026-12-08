"use client"

// 맨 위로 떠 있는 단추 (backlog 37 · D55-② · 납품 조건 4-8) — PresetShell이 모든 화면에 한 번 둔다
// - 한 화면 넘게 내렸을 때만 그린다(그 전에는 문서에 없다 — Tab으로도 닿지 않는다). 문서 끝(바닥글 뒤)에 있어 Tab 순서는 바닥글 다음
// - 누르면(Enter · Space 포함) 맨 위로 + 초점을 본문 첫머리(<main id="main" tabIndex={-1}>)로 — 다음 Tab이 본문 첫 요소로 간다.
//   움직임 줄이기면 부드러운 스크롤 없이 바로
// - 크기 44 × 44(md 이상 40) — SC 2.5.8 최소 24 × 24 위. 접근 이름 「맨 위로」
// - 다른 누르는 요소를 가리지 않는다: 오른쪽 아래 16px에 두고, 같은 세로 줄에 떠 있는 것(알림 .toast · 화면의 아래 고정 행동 막대 등
//   [data-float-avoid]를 단 것)이 있으면 그 위로 올라간다. 서랍 · 확인 창은 HeroUI 덮개(z 100000) 아래(z-30)라 덮개가 위에 그려진다
// - 누른 뒤에는 맨 위(scrollY 0)에 닿을 때까지 남는다(W8 개선 D10 — 전에는 한 화면 위로 올라오면 가는 도중에 사라졌다) · 부드러운 스크롤이
//   덜 가고 멈추면(머리글이 맨 위 가까이에서 두꺼워져 문서가 밀린다 — CPU 4배 감속 크롬 실측 끝 scrollY 22) 멈춘 뒤 한 번 더 맨 위로.
//   도중에 사람이 휠 · 터치 · 키로 스크롤하면 그만둔다(평소처럼 scrollY로 보임 · 숨김)
// - 레이아웃 게이트(scripts/check-layout.mjs 9)가 data-slot=back-to-top으로 잰다
import { useEffect, useRef, useState } from "react"
import { Button } from "@heroui/react"
import { ArrowUpIcon } from "lucide-react"
import { componentsBackToTop as tx } from "@/lib/copy/ko"

const GAP = 16
/** 스크롤이 이만큼 조용하면 멈춘 것으로 본다(ms — scrollend가 없는 브라우저도 같게) */
const SETTLE_MS = 200
const SCROLL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
])
const AVOID = ".toast-region .toast, [data-float-avoid]"

export function BackToTop() {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)
  const [bottom, setBottom] = useState(GAP)
  /** 맨 위로 가는 중(누른 뒤 scrollY 0까지) — 다시 맨 위로 보낸 횟수 */
  const going = useRef<{ retries: number } | null>(null)

  useEffect(() => {
    let settle: ReturnType<typeof setTimeout> | undefined
    const update = () =>
      setShown(window.scrollY > window.innerHeight || going.current !== null)
    const onScroll = () => {
      const g = going.current
      if (g && window.scrollY <= 0) going.current = null
      else if (g) {
        clearTimeout(settle)
        settle = setTimeout(() => {
          if (going.current !== g) return
          if (window.scrollY > 0 && g.retries < 2) {
            g.retries++
            window.scrollTo({ top: 0, behavior: "auto" })
          } else going.current = null
          update()
        }, SETTLE_MS)
      }
      update()
    }
    // 사람이 스크롤을 넘겨받으면 그만둔다(키는 스크롤 키만 — Enter · Space는 이 단추를 누르는 키)
    const takeOver = (e: Event) => {
      if (!going.current) return
      if (e instanceof KeyboardEvent && !SCROLL_KEYS.has(e.key)) return
      going.current = null
      update()
    }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", update)
    window.addEventListener("wheel", takeOver, { passive: true })
    window.addEventListener("touchstart", takeOver, { passive: true })
    window.addEventListener("keydown", takeOver)
    return () => {
      clearTimeout(settle)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", update)
      window.removeEventListener("wheel", takeOver)
      window.removeEventListener("touchstart", takeOver)
      window.removeEventListener("keydown", takeOver)
    }
  }, [])

  // 비킬 것 — 같은 세로 줄(가로로 겹치는)에 떠 있는 것 가운데 가장 높은 것의 위로. 알림은 들어오며 움직이므로 조금 뒤 한 번 더 잰다
  useEffect(() => {
    if (!shown) return
    let frame = 0
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const measure = () => {
      frame = 0
      const el = ref.current
      if (!el) return
      const b = el.getBoundingClientRect()
      let next = GAP
      for (const a of document.querySelectorAll(AVOID)) {
        const r = a.getBoundingClientRect()
        if (!r.width || !r.height || r.top >= window.innerHeight) continue
        if (r.right <= b.left || r.left >= b.right) continue
        next = Math.max(next, window.innerHeight - r.top + GAP / 2)
      }
      setBottom(Math.round(next))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    const later = () => {
      schedule()
      const t = setTimeout(() => {
        timers.delete(t)
        schedule()
      }, 450)
      timers.add(t)
    }
    const observer = new MutationObserver(later)
    observer.observe(document.body, { childList: true, subtree: true })
    window.addEventListener("resize", schedule)
    schedule()
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", schedule)
      cancelAnimationFrame(frame)
      for (const t of timers) clearTimeout(t)
    }
  }, [shown])

  // 단추가 아래에서 차지하는 높이(--btt-reach — 단추 위 끝까지) — 전역 scroll-padding-bottom(app/globals.css)이 Tab 초점을 단추 위에 둔다
  // (SC 2.4.11 — W7 B18 · D09: 수량 「+」 · 다음 페이지 · 주문서 칸 · 삭제 · 바닥글 링크가 단추 밑에 숨었다). 문서 끝 여백은 바닥글이 둔다(프리셋 셸)
  useEffect(() => {
    const el = ref.current
    if (!shown || !el) return
    const root = document.documentElement
    root.style.setProperty(
      "--btt-reach",
      `${bottom + Math.ceil(el.offsetHeight) + GAP / 2}px`
    )
    return () => {
      root.style.removeProperty("--btt-reach")
    }
  }, [shown, bottom])

  if (!shown) return null

  const toTop = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    going.current = { retries: 0 }
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })
    const main =
      document.getElementById("main") ?? document.querySelector("main")
    main?.focus({ preventScroll: true })
  }

  return (
    <div
      ref={ref}
      data-slot="back-to-top"
      className="fixed right-4 z-30"
      style={{ bottom }}
    >
      <Button
        isIconOnly
        size="lg"
        variant="outline"
        aria-label={tx.maenWiro}
        onPress={toTop}
        className="rounded-full bg-surface shadow-overlay [--button-bg:var(--surface)]"
      >
        <ArrowUpIcon aria-hidden className="size-5" />
      </Button>
    </div>
  )
}
