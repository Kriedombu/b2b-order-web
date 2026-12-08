// 견본 전용 경로 — 이 레포에 있으면 안 되는 견본 · 프리셋 견본 화면 · 견본 경로 표.
// 잔재 검사(scripts/check-residue.mjs 7절)가 남았는지 본다
export const TEMPLATE_ONLY = [
  "docs/backlog.md",
  "lib/sample",
  "lib/presets/samples",
  "app/(site)/(sample)",
  "app/(presets)",
  "scripts/paths/kit.json",
  "scripts/paths/sample.json",
]
