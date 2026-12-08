import type { Metadata, Viewport } from "next"
import { Geist_Mono } from "next/font/google"
import { connection } from "next/server"

// 한글 글꼴: Pretendard 동적 서브셋 — 화면에 쓰인 글자 조각만 내려받는다 (Geist에는 한글 글리프가 없다)
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css"
import "./globals.css"
// 프리셋 테마 블록 — :root:has([data-preset="<id>"]). 셸(머리글 · 바닥글)은 여기가 아니라 PresetShell이 그린다 (backlog 30 · B39)
import "./presets.css"
import { AriaRouter } from "@/components/kit/aria-router"
import { Toaster } from "@/components/kit/toaster"
import { DemoBar } from "@/components/site/demo-bar"
import { ThemeSync } from "@/components/site/theme-toggle"
import { DEMO } from "@/lib/demo"
import { siteConfig } from "@/lib/site"
import { THEME_COLOR, THEME_SCRIPT } from "@/lib/theme"
import { cn } from "@/lib/utils"

// preload: false — 첫 화면에 고정폭 글자가 없다. 미리 받으면 23KB가 높은 우선순위로 렌더 차단 CSS와 대역을 다툰다(LCP 측정 2026-11-10)
const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  preload: false,
})

// 제목 글꼴 슬롯 — 기본 제목(--font-heading)은 본문과 같은 Pretendard (backlog 26 · B13). 세리프 웹 글꼴(Noto Serif KR)은 뺐다:
// preload: false여도 next/font가 @font-face 249개(CSS 155KB · 전송 53KB)를 렌더 차단 CSS에 싣는데 d-b3는 세리프를 쓰지 않는다(LCP 측정 2026-11-10).
// 세리프 프리셋을 다시 들이면 그 프리셋이 쓰는 묶음 레이아웃에서 불러온다
// 표시용 글꼴(장식 · 좁은 굵은 제목)은 넣지 않는다 — 시안 판정(W-L3 글꼴 검토)

export const metadata: Metadata = {
  // 공유 미리보기(og:image 등)의 절대 주소 기준 — 배포 주소는 W7에 NEXT_PUBLIC_SITE_URL로(없으면 로컬)
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ),
  title: { default: siteConfig.name, template: `%s · ${siteConfig.name}` },
  description: siteConfig.description,
  openGraph: {
    siteName: siteConfig.name,
    locale: "ko_KR",
    type: "website",
    title: siteConfig.name,
    description: siteConfig.description,
  },
  // 데모(lib/demo.ts)는 검색에 잡히지 않게 — 메타 robots(robots.txt · X-Robots-Tag도 막는다)
  ...(DEMO ? { robots: { index: false, follow: false } } : {}),
}

// 주소창 색 — 자바스크립트 없이는 기기 설정별 두 줄. 머리 스크립트 · ThemeSync가 지금 모드의 바탕색으로 둘 다 고친다(backlog 38)
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR.dark },
  ],
}

// HeroUI v3는 Provider가 없다. 모드는 <html data-theme class> — 서버는 라이트로 그리고, 머리 인라인 스크립트(THEME_SCRIPT)가
// 그리기 전에 저장값 → 기기 설정으로 고친다(규칙 5 · backlog 38 · lib/theme.ts). 스크립트가 고친 속성을 하이드레이션이 되돌리지 않게 suppressHydrationWarning
// 루트는 html · body · 글꼴 · 링크 라우터 · 알림 자리 · 테마 CSS만 — 셸은 묶음 레이아웃이 PresetShell로 그린다
//   사이트 화면 app/(site)/layout.tsx(lib/site.ts의 preset) · 404 app/not-found.tsx
// CSP nonce(W8 D24 — proxy.ts · lib/csp.ts)는 요청마다 렌더링하는 화면에만 붙는다 — 미리 그려 둔 정적 화면(/_not-found)은 nonce 없는
// Next 스크립트가 막혀 하이드레이션이 안 된다(일반 빌드 404 실측 · `pnpm check:headers`). 그래서 루트에서 요청을 기다려 모든 화면을 동적으로
// (node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md 「Forcing dynamic rendering」). 사이트 화면은 원래 모두 동적(세션 쿠키)이라 바뀌는 것은 그 둘뿐
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  await connection()
  return (
    <html
      lang="ko"
      data-theme="light"
      suppressHydrationWarning
      className={cn("light antialiased", fontMono.variable, "font-sans")}
    >
      <head>
        {/* 첫 그림 전에 모드를 고친다 — 지우면 기기 · 저장 다크에서 라이트가 먼저 그려진다(동작 시험 scripts/flow/theme.mjs) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-svh flex-col break-keep">
        {/* HeroUI 링크 부품의 클라이언트 이동 · 알림 자리 — 앱에 한 번(backlog 20) */}
        {/* 데모 띠 — 데모 빌드에서만 · 모든 화면 맨 위(lib/demo.ts) */}
        {DEMO && <DemoBar />}
        <AriaRouter>
          {children}
          <Toaster />
          <ThemeSync />
        </AriaRouter>
      </body>
    </html>
  )
}
