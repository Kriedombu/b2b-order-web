"use client"

// 모드 바꾸기 단추 (backlog 38 · D55-③) — 모드 규칙은 lib/theme.ts
// - ThemeToggle: 머리글 오른쪽 해 · 달 아이콘 단추(가로 메뉴가 보이는 폭에서 — 쓰는 쪽이 className으로 고른다). 라이트면 달(어둡게), 다크면 해(밝게)
//   아이콘은 둘 다 그리고 CSS(app/globals.css .theme-icon-*)가 모드로 하나만 보인다 — 하이드레이션 전 첫 그림부터 맞는 아이콘.
//   접근 이름은 하이드레이션 뒤 지금 모드로 고쳐진다(서버는 모드를 모른다 — useSyncExternalStore의 서버 값 "light")
// - ThemeMenuRow: 좁은 화면 메뉴 서랍(MobileNav) 안 한 줄 — 서랍은 연 뒤에 그려져 처음부터 지금 모드다
// - ThemeSync: 루트 레이아웃에 한 번 — 기기 설정이 바뀌면(저장값이 없을 때만) 따르고, 다른 탭에서 바꾸면 따르고,
//   모드가 바뀔 때마다 주소창 색을 지금 바탕색으로. 개발 모드의 다시 붙이기(Strict Mode)가 <html> 속성을 지우면 다시 건다
import { useLayoutEffect, useSyncExternalStore } from "react"
import { Button } from "@heroui/react"
import { MoonIcon, SunIcon } from "lucide-react"

import {
  THEME_COLOR,
  THEME_KEY,
  applyTheme,
  currentTheme,
  setTheme,
  storedTheme,
  subscribeTheme,
  systemTheme,
  type Theme,
  watchSystemTheme,
} from "@/lib/theme"
import { cn } from "@/lib/utils"
import { componentsThemeToggle as tx } from "@/lib/copy/ko"

const serverTheme = (): Theme => "light"

export function useTheme() {
  return useSyncExternalStore(subscribeTheme, currentTheme, serverTheme)
}

const LABEL: Record<Theme, string> = {
  light: tx.dakeuModeuroByeongyeong,
  dark: tx.raiteuModeuroByeongyeong,
}

const toggle = () => setTheme(currentTheme() === "dark" ? "light" : "dark")

function ModeIcon() {
  return (
    <>
      <MoonIcon aria-hidden className="theme-icon-to-dark size-5" />
      <SunIcon aria-hidden className="theme-icon-to-light size-5" />
    </>
  )
}

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useTheme()
  return (
    <Button
      variant="ghost"
      isIconOnly
      aria-label={LABEL[theme]}
      data-slot="theme-toggle"
      onPress={toggle}
      className={className}
    >
      <ModeIcon />
    </Button>
  )
}

export function ThemeMenuRow({ className }: { className?: string }) {
  const theme = useTheme()
  return (
    <Button
      variant="ghost"
      fullWidth
      data-slot="theme-toggle-row"
      onPress={toggle}
      className={cn("min-h-12 justify-start gap-3 px-0 text-base", className)}
    >
      <ModeIcon />
      {LABEL[theme]}
    </Button>
  )
}

/** 주소창 색 = 지금 바탕색(body) — 색 이름(oklch 등)을 그대로 넘기지 않고 rgb로 바꿔 넣는다.
 *  캔버스 읽기는 던질 수 있다(사파리가 1×1 getImageData에서 InvalidStateError — 8차 스테이징 Sentry WEB-6 · 루트 레이아웃이 죽어 전체 오류 화면).
 *  주소창 색은 꾸밈이라 화면을 죽이지 않는다 — 던지면 기본 바탕색(THEME_COLOR · 머리 스크립트와 같은 값) */
function bodyColor(): string | null {
  try {
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 1
    const ctx = canvas.getContext("2d")
    if (!ctx) return null
    ctx.fillStyle = getComputedStyle(document.body).backgroundColor
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
    return `rgb(${r}, ${g}, ${b})`
  } catch {
    return null
  }
}

function syncThemeColor() {
  const color = bodyColor() ?? THEME_COLOR[currentTheme()]
  for (const meta of document.querySelectorAll('meta[name="theme-color"]'))
    meta.setAttribute("content", color)
}

export function ThemeSync() {
  useLayoutEffect(() => {
    // 개발 모드의 다시 붙이기는 <html>을 JSX 속성(라이트)으로 되돌린다 — 저장값 → 기기 설정으로 다시 건다(운영에서는 같은 값)
    const want = storedTheme() ?? systemTheme()
    if (currentTheme() !== want) applyTheme(want)
    syncThemeColor()
    const offTheme = subscribeTheme(syncThemeColor)
    const offSystem = watchSystemTheme(() => {
      if (!storedTheme()) applyTheme(systemTheme())
    })
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY) applyTheme(storedTheme() ?? systemTheme())
    }
    window.addEventListener("storage", onStorage)
    return () => {
      offTheme()
      offSystem()
      window.removeEventListener("storage", onStorage)
    }
  }, [])
  return null
}
