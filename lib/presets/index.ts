// 프리셋 대장 읽기 — lib/presets/registry.json (backlog 30 · B39)
// 프리셋 하나 = 테마 블록(app/presets.css의 :root:has([data-preset="<id>"])) + 머리글 · 바닥글의 배치 변형 이름.
// 변형 이름 → 컴포넌트는 components/presets/variants.tsx. 게이트 · 캡처 스크립트는 같은 JSON을 scripts/lib/paths.mjs로 읽는다
// 이 레포는 lib/site.ts의 preset 한 줄(d-b3)로 고른다 — 화면 넷의 변형(메인 · 목록 · 상세 · 내 것)은 지웠다: 화면은 app/(site) 페이지가 그린다(W1 단위 1)
import registry from "./registry.json"

export type PresetPart = "header" | "footer"

export type Preset = {
  id: string
  name: string
  summary: string
  /** 근거 — 시안 · 갤러리 · 출처 URL · 사용자 판정 */
  basis: {
    sian?: string
    leaf?: string
    gallery?: string
    source?: string
    url?: string
    judgment?: string
    note?: string
  }
  /** 부분마다 배치 변형 이름 */
  variants: Record<PresetPart, string>
}

export const presets = registry.presets as Preset[]

export function presetOf(id: string): Preset | undefined {
  return presets.find((p) => p.id === id)
}
