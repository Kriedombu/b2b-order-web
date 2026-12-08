// 웹 앱 매니페스트(/manifest.webmanifest · W7 D08) — 홈 화면에 더할 때의 이름 · 아이콘 · 색. Next가 <link rel="manifest">를 붙인다(Next 문서 manifest)
// 아이콘은 파비콘(app/icon.svg)과 홈 화면 아이콘(app/apple-icon.png — 180 PNG · iOS는 SVG를 받지 않는다). 둘 다 어드민이 쓰던 「나」 칸(2026-11-16 사용자 — 어드민은 초록 고리로 바뀜). 색은 라이트 모드 바탕(주소창 색과 같은 값 — lib/theme.ts)
import type { MetadataRoute } from "next"

import { THEME_COLOR } from "@/lib/theme"
import { siteConfig } from "@/lib/site"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: siteConfig.name,
    description: siteConfig.description,
    lang: "ko",
    start_url: "/",
    display: "browser",
    background_color: THEME_COLOR.light,
    theme_color: THEME_COLOR.light,
    icons: [
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { src: "/apple-icon.png", type: "image/png", sizes: "180x180" },
    ],
  }
}
