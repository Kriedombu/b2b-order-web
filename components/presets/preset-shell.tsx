// 프리셋 셸 — data-preset 감싸개 + 머리글 · <main> · 바닥글 변형 (backlog 30 · B39) + 맨 위로 떠 있는 단추(backlog 37)
// 테마는 app/presets.css의 :root:has([data-preset="<id>"]) 블록 — 감싸개가 문서에 있으면 <html>에 걸려
// 서랍 · 팝오버 · 확인 창(문서 끝 포털)도 같은 값을 받는다. 블록이 없는 id는 :root 기본값(app/globals.css)
// 그리는 곳: 사이트 화면은 app/(site)/layout.tsx(lib/site.ts의 preset) · 404는 app/not-found.tsx
// 한 문서에 감싸개는 하나만 — 둘이면 두 블록이 함께 걸려 나중 것이 이긴다
import { createElement } from "react"

import { BackToTop } from "@/components/site/back-to-top"
import { presetOf } from "@/lib/presets"
import { siteConfig } from "@/lib/site"

import type { ShellSite } from "./types"
import { footerOf, headerOf } from "./variants"
import { componentsPresetsPresetShell as tx } from "@/lib/copy/ko"

/** 사이트 화면의 셸 값 — lib/site.ts */
export function siteShell(): ShellSite {
  return {
    name: siteConfig.name,
    home: "/",
    nav: siteConfig.nav,
    cta: siteConfig.cta,
    utility: siteConfig.utility,
    actions: siteConfig.actions,
    browse: siteConfig.browse,
    support: siteConfig.support,
    footer: {
      company: siteConfig.footer.company,
      note: siteConfig.description,
      links: siteConfig.footer.links,
      business: siteConfig.footer.business,
    },
  }
}

export function PresetShell({
  id,
  site = siteShell(),
  before,
  children,
}: {
  /** 대장의 프리셋 id */
  id: string
  site?: ShellSite
  /** 머리글 위(검토 막대 등) */
  before?: React.ReactNode
  children: React.ReactNode
}) {
  const preset = presetOf(id)
  if (!preset) throw new Error(tx.peurisetDaejangLibPresets(id))
  // 변형은 대장 값으로 고른 모듈 수준 컴포넌트다(렌더마다 새로 만드는 것이 아니다) — createElement로 그린다
  return (
    <div data-preset={preset.id} className="flex flex-1 flex-col">
      {before}
      {createElement(headerOf(preset), { site })}
      {/* 본문 첫머리 — 맨 위로 단추가 초점을 여기로 옮긴다(tabIndex -1 · 프로그램 초점만 — backlog 37) */}
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      {createElement(footerOf(preset), { site })}
      <BackToTop />
    </div>
  )
}
