// 목록 상태 ↔ 주소 — 서버 화면 · 클라이언트 거르기가 같이 쓰는 도구 (backlog 17 · B4)
// 근거: 참고 구현 1DR · 1SI · 1WDI · 3WDI · 4LIB(query.ts · find.tsx · find-client.tsx)
// 고른 조건(검색어 · 거르기 · 정렬 · 쪽)은 주소에 남긴다 — 새로고침 · 뒤로 가기 · 공유 뒤에도 그대로, 서버가 주소로 목록을 그린다
// 조건이 바뀌면 쪽 번호(page)와 상태 스위치(state)를 지운다 — 바뀐 결과는 첫 쪽부터, 검토용 상태는 조건과 섞지 않는다

export type QueryRecord = Record<string, string | string[] | undefined>

/** 조건이 바뀔 때 지우는 주소 값 */
export const RESET_ON_CHANGE = ["page", "state"] as const

/** 주소 값 하나(같은 이름이 여럿이면 첫째 · 빈 값은 없음) */
export function one(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v)?.trim() || undefined
}

/** 쪽 번호 — 1 이상 정수가 아니면 1 */
export function pageOf(sp: QueryRecord, key = "page") {
  const n = Number(one(sp[key]) ?? 1)
  return Number.isInteger(n) && n > 0 ? n : 1
}

/** 쪽 수 — 응답이 답한 쪽 크기로 센다(요청한 상수가 아니다 — 서버가 크기를 깎아 답하면 쪽 번호가 어긋난다 · backlog 51).
 *  크기가 0 이하면 1쪽. 이 파일은 아무것도 부르지 않는다 — 동작 시험(scripts/flow/page-count.mjs)이 node로 바로 부른다 */
export function pageCountOf(page: { total: number; size: number }) {
  return page.size > 0 ? Math.max(1, Math.ceil(page.total / page.size)) : 1
}

/** 지금 주소에서 몇 개만 바꾼 주소. null · 빈 값은 지운다. 쪽 번호 · 상태 스위치는 늘 지운다(바꿀 값에 page를 주면 그 값) */
export function hrefWith(
  path: string,
  sp: QueryRecord,
  changes: Record<string, string | null | undefined>
) {
  const next = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) {
    const val = one(v)
    if (val && !(RESET_ON_CHANGE as readonly string[]).includes(k))
      next.set(k, val)
  }
  for (const [k, v] of Object.entries(changes)) {
    if (v) next.set(k, v)
    else next.delete(k)
  }
  const s = next.toString()
  return s ? `${path}?${s}` : path
}

/** 검색 폼이 함께 보낼 조건(hidden) — 검색어 · 쪽 번호 · 상태 스위치를 뺀 지금 조건 */
export function keepFor(sp: QueryRecord, name = "q") {
  const keep: Record<string, string> = {}
  for (const [k, v] of Object.entries(sp)) {
    const val = one(v)
    if (
      val &&
      k !== name &&
      !(RESET_ON_CHANGE as readonly string[]).includes(k)
    )
      keep[k] = val
  }
  return keep
}
