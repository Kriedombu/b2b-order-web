// 연결 스위치(수주 워크플로 「용어 — 연결 스위치」) — 서버 환경 변수 API_BACKEND_URL이 있으면 백엔드 모드, 없으면 목(W1 그대로)
//   백엔드 모드: 서버 화면은 백엔드를 직접 부르고(lib/api/server.ts) · 브라우저의 같은 출처 /api는 proxy.ts가 백엔드로 넘긴다 · 목은 부르지 않는다(lib/mock/store.ts가 막는다)
//   공유 비밀: INTERNAL_SECRET이 있으면 백엔드로 가는 모든 요청에 머리글 x-internal-secret — 값은 서버 환경 변수만(NEXT_PUBLIC_ 금지 · 브라우저에 가지 않는다)
// 실행 때 읽는다(빌드에 박지 않는다) — 같은 검토 빌드를 목 · 백엔드 두 갈래로 띄워 같은 판정 표를 돈다(W4b 검증 ② · W5 3)
// 백엔드의 검토 모드(시험 약속 — 백엔드 REVIEW_MODE=1)는 이 빌드의 검토 모드(NEXT_PUBLIC_REVIEW=1)와 짝으로 켠다 — 한쪽만 켜면 검토 막대 · 게이트가 404를 받는다
import "server-only"

const value = (v: string | undefined) =>
  v === undefined || v.trim() === "" ? null : v.trim()

/** 백엔드 주소(끝 / 없이) — null이면 목 모드 */
export const BACKEND_URL =
  value(process.env.API_BACKEND_URL)?.replace(/\/+$/, "") ?? null

/** 백엔드가 받는 공유 비밀 — 로컬 · 게이트는 비워 둔다(백엔드도 비어 있으면 받는다). 배포에서는 백엔드와 같은 32자 이상 값 */
export const INTERNAL_SECRET = value(process.env.INTERNAL_SECRET)

export const INTERNAL_HEADER = "x-internal-secret"

/** 백엔드로 보낼 요청 머리글에 공유 비밀을 싣는다(브라우저가 보낸 같은 이름 머리글은 지운다) */
export function withSecret(headers: Headers): Headers {
  headers.delete(INTERNAL_HEADER)
  if (INTERNAL_SECRET) headers.set(INTERNAL_HEADER, INTERNAL_SECRET)
  return headers
}
