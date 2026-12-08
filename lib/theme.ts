// 라이트 · 다크 모드 (backlog 38 · D55-③ · 납품 조건 4-3) — 처음에는 기기 설정(prefers-color-scheme)을 따르고,
// 화면에서 바꿀 수 있고(머리글 해 · 달 단추 · 좁은 화면 메뉴 서랍의 한 줄 — components/site/theme-toggle.tsx), 바꾼 값이 다음 방문에도 남는다
// - 모드는 <html data-theme="light|dark" class="light|dark"> 하나(HeroUI v3 — Provider 없음). 색은 app/globals.css · app/presets.css의 다크 블록
// - 첫 그림: app/layout.tsx 머리의 THEME_SCRIPT가 HTML을 읽는 중에(그리기 전) 저장값 → 없으면 기기 설정으로 <html>을 고친다
//   (Next 문서 01-app/02-guides/preventing-flash-before-hydration.md). CSP는 script-src를 막지 않는다(next.config.ts) — 인라인 스크립트가 돈다
// - 저장: localStorage THEME_KEY. 막힌 브라우저(저장소 거부 · 사생활 창)에서는 읽기 · 쓰기가 던진다 — 모두 try로 감싸 저장 없이 기기 설정으로 돈다
// - 주소창 색: <meta name="theme-color">(app/layout.tsx viewport — 기기 설정별 두 줄)를 지금 모드의 바탕색으로 고친다(ThemeSync)
// - 동작 시험 scripts/flow/theme.mjs · 첫 그림 · 저장 · 단추를 잰다

export type Theme = "light" | "dark"

export const THEME_KEY = "theme"
/** 모드를 바꿀 때 window에 쏘는 이벤트 — 단추 · ThemeSync가 듣는다 */
export const THEME_EVENT = "themechange"
const DARK_QUERY = "(prefers-color-scheme: dark)"

/** 주소창 색의 첫 값 — 기본 프리셋의 바탕(라이트 #ffffff · 다크 #101319 — app/globals.css). 프리셋 바탕은 ThemeSync가 그린 뒤 맞춘다 */
export const THEME_COLOR: Record<Theme, string> = {
  light: "#ffffff",
  dark: "#101319",
}

/** 머리 인라인 스크립트 — 저장값 → 없으면 기기 설정. 이 문자열은 아무것도 부르지 않는다(그리기 전에 홀로 돈다) */
export const THEME_SCRIPT = `(function(){var m=null;try{m=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}if(m!=="light"&&m!=="dark")m=matchMedia(${JSON.stringify(DARK_QUERY)}).matches?"dark":"light";var h=document.documentElement;h.setAttribute("data-theme",m);h.classList.remove("light","dark");h.classList.add(m);var c=${JSON.stringify(THEME_COLOR)}[m];document.querySelectorAll('meta[name="theme-color"]').forEach(function(t){t.setAttribute("content",c)})})()`

export function storedTheme(): Theme | null {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === "light" || v === "dark" ? v : null
  } catch {
    return null
  }
}

export function systemTheme(): Theme {
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light"
}

export function currentTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark"
    ? "dark"
    : "light"
}

/** <html>에 건다(저장하지 않는다) — 기기 설정을 따를 때 · 개발 모드 다시 붙이기 */
export function applyTheme(theme: Theme) {
  const html = document.documentElement
  html.setAttribute("data-theme", theme)
  html.classList.remove("light", "dark")
  html.classList.add(theme)
  window.dispatchEvent(new Event(THEME_EVENT))
}

/** 사람이 고른 값 — 걸고 저장한다(저장이 막히면 이번 방문에만) */
export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // 저장소가 막힌 브라우저 — 이번 방문에만 바뀐다
  }
  applyTheme(theme)
}

export function subscribeTheme(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange)
  return () => window.removeEventListener(THEME_EVENT, onChange)
}

export function watchSystemTheme(onChange: () => void) {
  const q = window.matchMedia(DARK_QUERY)
  q.addEventListener("change", onChange)
  return () => q.removeEventListener("change", onChange)
}
