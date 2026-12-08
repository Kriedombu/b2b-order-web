// 검토 모드 — 상태 스위치(?state=) · 검토 막대 · 목 리셋은 개발 서버와 검토 빌드에서만 켜진다 (backlog 14 · B6)
//   개발 서버: next dev(NODE_ENV=development) · 검토 빌드: pnpm build:review(NEXT_PUBLIC_REVIEW=1 next build)
//   일반 빌드: pnpm build(NEXT_PUBLIC_REVIEW=0 next build) — 꺼진다
// 일반 빌드도 값을 0으로 **명시**한다: 서버 번들은 빌드 때 정의되지 않은 NEXT_PUBLIC_ 값을 박지 않고 실행 때 읽는다
// (Next 16.3.4 · Turbopack 실측 — 그냥 `next build`면 `next start` 때 NEXT_PUBLIC_REVIEW=1을 주면 서버 쪽이 켜졌다).
// 정의해서 빌드하면 값이 박혀 실행 때 env로 바꿀 수 없다 — pnpm check:review-off가 실행 env를 1로 주고도 꺼졌는지 본다
export const REVIEW_MODE =
  process.env.NODE_ENV !== "production" ||
  process.env.NEXT_PUBLIC_REVIEW === "1"

export type ReviewStateDef = { readonly id: string; readonly label: string }

/** 주소의 ?state= 값 → 그 화면의 상태 id. 검토 모드가 아니거나 그 화면에 없는 값이면 null */
export function reviewState<const T extends readonly ReviewStateDef[]>(
  states: T,
  raw: string | string[] | undefined
): T[number]["id"] | null {
  if (!REVIEW_MODE) return null
  const v = Array.isArray(raw) ? raw[0] : raw
  return v && states.some((s) => s.id === v) ? (v as T[number]["id"]) : null
}

/** 검토 막대가 상태 목록을 고르는 화면 — pattern은 경로 정규식 문자열(처음 맞는 화면) */
export type ReviewScreen = {
  pattern: string
  states: readonly ReviewStateDef[]
}
