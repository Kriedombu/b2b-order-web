// 데모 모드(데모 전환 2026-11-17 — Vercel 무료 플랜 · 업로드 상한만 줄임 · docs/데모-배포.md)
// 빌드 값 NEXT_PUBLIC_DEMO=1일 때만 켜진다 — 없으면 지금과 똑같다(일반 빌드는 그대로). next.config.ts env가 빌드 때 값으로 박는다(실행 env로 다시 켜지지 않게 — 검토 모드와 같은 꼴)
// 켜지면: 모든 화면 위 데모 띠(components/site/demo-bar.tsx) · 로그인 체험 계정 안내 · 가입 시험 사업자등록번호 안내 · noindex(메타 robots · robots.txt) ·
//   회사 값은 가상 회사(lib/site.ts COMPANY) · 체험 계정이 못 하는 비밀번호 변경 · 탈퇴 안내(서버는 403 DEMO_LOCKED — 계약 1.14.0)
// 서버 · 브라우저 어디서나 같은 값(NEXT_PUBLIC_ — 빌드 때 박힘)

export const DEMO = process.env.NEXT_PUBLIC_DEMO === "1"

/** 체험 계정(시드 acc-hanbit) — 빌드 값 · 데모일 때만 화면에 보인다 */
export const DEMO_LOGIN = process.env.NEXT_PUBLIC_DEMO_LOGIN ?? ""
export const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? ""

/** 데모 띠의 「관리자 화면」 링크 주소(빌드 값 — 데모 어드민 · 데모 띠에서 어드민과 웹을 오가는 얇은 링크).
 *  http(s) 주소만 · 없거나 깨진 값이면 링크를 그리지 않는다 */
export const DEMO_ADMIN_URL = (() => {
  const v = process.env.NEXT_PUBLIC_DEMO_ADMIN_URL ?? ""
  try {
    const u = new URL(v)
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : ""
  } catch {
    return ""
  }
})()

/** 가입해 볼 때 쓰는 시험 사업자등록번호(검증 숫자가 맞는 번호 — 실제 사업자와 무관한 시험 값) */
export const DEMO_BIZ_NO = "215-81-12349"

/** 다음 정각까지 남은 분(브라우저 시계 — 1-60 · 올림) — 어드민 데모 띠와 같은 식(2026-11-17 웹 · 어드민 남은 시간 맞춤).
 *  전에는 버림이라 어드민(올림)보다 늘 1분 적었고, 정각 직전 1분 안(예 10:59:30)은 0 → 「60분」으로 보였다. 정각 그 순간은 60 · 직전 1ms도 1.
 *  check:demo 0이 시각 다섯으로 잰다 */
export function minutesToNextHour(now: Date): number {
  const next = new Date(now)
  next.setMinutes(60, 0, 0)
  return Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 60_000))
}
