// 백엔드 모드(lib/api/backend.ts)에서 목에 닿으면 — 기록하고 던진다. 백엔드 모드의 「목 핸들러 호출 0」(W4b 검증 ②)을 재는 곳이자 막는 곳
// 목의 입구마다 부른다: 상태(store.ts state · sessions · resetState) · Route Handler 응답 · 본문 · 쿠키(http.ts respond · jsonBody · sessionCookie) —
//   상태를 읽지 않는 목 연산(예: 설정 getSettings — 목 데이터 상수)도 Route Handler 응답(respond)에서 걸린다(위반 주입으로 찾은 틈 — W4b 연결층 · docs/adr/0004-mock-guard-in-backend-mode.md)
// MOCK_CALL_LOG(서버 환경 변수)가 있으면 그 파일에 한 줄씩(scripts/check-flow-line.mjs가 센다)
import "server-only"

import { appendFileSync } from "node:fs"

import { BACKEND_URL } from "@/lib/api/backend"

export function guardBackendMode(what: string) {
  if (!BACKEND_URL) return
  const at = new Error().stack?.split("\n")[3]?.trim() ?? ""
  if (process.env.MOCK_CALL_LOG)
    appendFileSync(
      process.env.MOCK_CALL_LOG,
      `${new Date().toISOString()} ${what} — ${at}\n`
    )
  throw new Error(
    `백엔드 모드에서 목에 닿았다(${what}) — 연결층(lib/api/server.ts · proxy.ts)이 목을 부른다`
  )
}
