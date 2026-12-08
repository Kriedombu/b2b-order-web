// 변형 이름 → 컴포넌트 — 대장(lib/presets/registry.json)의 variants 값으로 고른다 (backlog 30 · B39 · backlog 31 · B38)
// 이 레포는 머리글 · 바닥글 「d-b3」 하나 — 화면 넷의 변형(HOMES · LISTS · DETAILS · MES)과 화면 모델은 W1 단위 1에서 지웠다(화면은 app/(site) 페이지)
import type { Preset } from "@/lib/presets"

import { GreenBandFooter, GreenBandHeader } from "./d-b3/shell"
import type { ShellProps } from "./types"
import { componentsPresetsVariants as tx } from "@/lib/copy/ko"

type Shell = (props: ShellProps) => React.ReactNode

export const HEADERS: Record<string, Shell> = {
  "d-b3": GreenBandHeader,
}

export const FOOTERS: Record<string, Shell> = {
  "d-b3": GreenBandFooter,
}

function pick<T>(
  map: Record<string, T>,
  part: string,
  name: string,
  preset: string
): T {
  const v = map[name]
  if (!v) throw new Error(tx.peurisetUiByeonhyeongI(preset, part, name))
  return v
}

export const headerOf = (p: Preset) =>
  pick(HEADERS, tx.meorigeul, p.variants.header, p.id)
export const footerOf = (p: Preset) =>
  pick(FOOTERS, tx.badakgeul, p.variants.footer, p.id)
