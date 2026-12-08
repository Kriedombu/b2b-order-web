// 게이트 · 캡처가 잴 경로 — 두 원천을 합친다
//   1. scripts/paths/*.json — 화면을 더하는 쪽은 자기 파일 하나만 고친다. 모양: { "layout": ["/", …], "a11y": ["/?state=empty", …] }
//   2. 프리셋 대장 lib/presets/registry.json(backlog 30 · B39) — 프리셋마다 견본 화면 넷(메인 · 목록 · 상세 · 내 것) + 상태 경로
//      대장의 screens가 있으면 그 경로(기본 = 템플릿 자기 화면), 없으면 /presets/<id>/…(상세는 detailItemId)
//      견본 화면이 없으면(이 레포처럼 견본을 지웠으면) 대장에서 경로를 만들지 않는다
// a11y에는 layout 경로가 저절로 들어간다. 환경 변수 LAYOUT_PATHS · A11Y_PATHS가 있으면 그것이 이긴다(쉼표로 구분) · PRESETS=a,b면 그 프리셋만
import { existsSync, readFileSync, readdirSync } from "node:fs"
import path from "node:path"

const DIR = "scripts/paths"
const REGISTRY = "lib/presets/registry.json"
// 견본 화면이 있는 곳(템플릿 전용) — screens가 있는 프리셋(기본)은 템플릿 견본, 나머지는 프리셋 견본
const TEMPLATE_SAMPLES = "app/(site)/(sample)"
const PRESET_SAMPLES = "app/(presets)"

// 프리셋 견본 화면마다 접근성 게이트 · 캡처가 여는 상태(?state=) — 견본 화면의 상태 목록(lib/presets/samples)과 같은 id
// 기본(템플릿 견본)의 상태 경로는 scripts/paths/sample.json에 있다
export const PRESET_STATES = {
  home: ["loading", "aux-error"],
  list: ["empty", "error", "filters"],
  detail: ["confirm", "success-warning", "reject-limit", "guest"],
  me: ["cancel-confirm", "cancel-fail", "empty", "guest"],
}

function lists() {
  if (!existsSync(DIR)) return []
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(path.join(DIR, f), "utf8")))
}

const uniq = (a) => [...new Set(a)]

/** 대장의 프리셋 전부(PRESETS로 좁힐 수 있다) */
export function presets() {
  if (!existsSync(REGISTRY)) return []
  const all = JSON.parse(readFileSync(REGISTRY, "utf8")).presets
  const only = process.env.PRESETS?.split(",").filter(Boolean)
  return only ? all.filter((p) => only.includes(p.id)) : all
}

/** 프리셋의 화면 넷 — lib/presets/index.ts의 presetScreens와 같은 규칙 */
export function presetScreens(p) {
  if (p.screens) return p.screens
  const base = `/presets/${p.id}`
  return {
    home: base,
    list: `${base}/items`,
    detail: `${base}/items/${p.detailItemId}`,
    me: `${base}/me`,
  }
}

/** 견본 화면이 있는 프리셋 — { id, name, template, home, list, detail, me } */
export function presetSamples() {
  return presets()
    .filter((p) => existsSync(p.screens ? TEMPLATE_SAMPLES : PRESET_SAMPLES))
    .map((p) => ({
      id: p.id,
      name: p.name,
      template: Boolean(p.screens),
      ...presetScreens(p),
    }))
}

/** 프리셋 견본의 상태 경로 — 템플릿 견본(기본)은 scripts/paths/sample.json이 맡는다 */
export function presetStatePaths(s) {
  if (s.template) return []
  return Object.entries(PRESET_STATES).flatMap(([screen, states]) =>
    states.map((st) => `${s[screen]}?state=${st}`)
  )
}

export function layoutPaths() {
  if (process.env.LAYOUT_PATHS) return process.env.LAYOUT_PATHS.split(",")
  const all = uniq([
    ...lists().flatMap((l) => l.layout ?? []),
    ...(existsSync(PRESET_SAMPLES) && !process.env.PRESETS ? ["/presets"] : []),
    ...presetSamples().flatMap((s) => [s.home, s.list, s.detail, s.me]),
  ])
  return all.length ? all : ["/"]
}

/** 검토 모드에서만 열리는 경로(W0 리서치 페이지 등) — 일반 빌드에서는 404여야 한다(check:review-off). 모양: { "reviewOnly": ["/wireframe", …] } */
export function reviewOnlyPaths() {
  return uniq(lists().flatMap((l) => l.reviewOnly ?? []))
}

export function a11yPaths() {
  if (process.env.A11Y_PATHS) return process.env.A11Y_PATHS.split(",")
  return uniq([
    ...layoutPaths(),
    ...lists().flatMap((l) => l.a11y ?? []),
    ...presetSamples().flatMap(presetStatePaths),
    // 맨 아래까지 내린 화면(맨 위로 단추가 보이는 상태 · backlog 37) — 프리셋마다 목록(긴 화면)
    ...presetSamples().map((s) => `${s.list}#bottom`),
  ])
}
