// 백엔드 모드로 게이트 단계 돌리기(W5 B1 · B2 · B4) — 체크포인트 백엔드를 띄운 채(scripts/lib/backend.mjs) pnpm 스크립트를 차례로 돌리고 끈다
//   Next 경유(기본): 단계마다 API_BACKEND_URL=<백엔드> — 같은 검토 빌드 · 일반 빌드가 목을 걷어내고 백엔드로 간다(lib/api/backend.ts)
//   --direct: FLOW_BASE=<백엔드> — 판정 표를 백엔드에 바로(scripts/lib/server.mjs). Next를 띄우는 단계에는 뜻이 없다
//   --no-review: 백엔드 검토 모드 끔(REVIEW_MODE 없이) — 일반 빌드와 짝(check:review-off · check:headers)
//   --keep-going: 빨강이 나와도 다음 단계까지(끝에 단계마다 원시 종료 코드 · 하나라도 0이 아니면 1)
//   --require-secret: 공유 비밀이 켜져 있어야 한다(pnpm gate:backend가 준다 — W6 재검토 WR-02). 단계에 REQUIRE_INTERNAL_SECRET=1을 넘겨
//     check:backend-link가 꺼진 비밀을 빨강으로 · 손으로 따로 돌릴 때(이 표시 없이)는 꺼짐도 허용
// 단계마다 앞에서 시험 약속 리셋(검토 모드 백엔드만) — 목 모드는 단계마다 새 next start라 새 목 상태로 시작한다. 같은 출발점을 맞춘다
// 목에 닿으면(lib/mock/guard.ts) MOCK_CALL_LOG에 한 줄 — 끝에 0줄이 아니면 실패(W4b 검증 ② 「목 핸들러 호출 0」)
// 공유 비밀: Next 경유면 실행마다 무작위 INTERNAL_SECRET을 만들어 백엔드 · Next 둘에 준다(파일에서 읽지 않는다 · 찍지 않는다) —
//   백엔드 직접은 Next 없이 부르므로 주지 않는다(셸에 있어도 지운다). Next 경유에서 밖에서 INTERNAL_SECRET을 주면 그 값을 쓴다
// 사용: node scripts/with-backend.mjs [--direct] [--no-review] [--keep-going] check:flow-line check:flow …
//   커밋 · 포트 · DB는 scripts/lib/backend.mjs 머리(BACKEND_COMMIT · BACKEND_PORT · BACKEND_DATABASE_URL)
import { spawnSync } from "node:child_process"
import { randomBytes } from "node:crypto"
import { existsSync, readFileSync, rmSync } from "node:fs"
import path from "node:path"

import { resetBackend, startBackend } from "./lib/backend.mjs"

/** 커밋이면 앞 7자 · BACKEND_DIR로 띄웠으면 그 표시 그대로 */
const short = (sha) => (/^[0-9a-f]{40}$/.test(sha) ? sha.slice(0, 7) : sha)

const args = process.argv.slice(2)
const flag = (f) => args.includes(f)
const steps = args.filter((a) => !a.startsWith("--"))
if (!steps.length) {
  console.error("돌릴 pnpm 스크립트를 준다 — 예: check:flow-line check:flow")
  process.exit(2)
}
const direct = flag("--direct")
const review = !flag("--no-review")
if (!direct && !process.env.INTERNAL_SECRET)
  process.env.INTERNAL_SECRET = randomBytes(24).toString("hex")
// 백엔드 직접은 셸에 INTERNAL_SECRET이 있어도 지운다 — 판정 표(FLOW_BASE)는 비밀 머리글을 싣지 않아 백엔드가 403을 냈다(W6 재검토 WR-04)
if (direct) delete process.env.INTERNAL_SECRET

const backend = await startBackend({ review })
const mockLog = path.join(backend.dir, "mock-calls.log")
rmSync(mockLog, { force: true })
console.log(
  `백엔드 ${short(backend.sha)} · ${backend.base} · 검토 모드 ${review ? "켬" : "끔"} · ${direct ? "백엔드 직접(FLOW_BASE)" : "Next 경유(API_BACKEND_URL)"} · 공유 비밀 ${process.env.INTERNAL_SECRET ? "켬(실행마다 무작위)" : "끔"}`
)
const results = []
try {
  for (const step of steps) {
    if (review) await resetBackend(backend.base)
    // BACKEND_REVIEW — 띄운 백엔드의 검토 모드(check:review-off가 잘못 짝지은 경우를 잴 때 본다)
    const env = {
      ...process.env,
      MOCK_CALL_LOG: mockLog,
      REQUIRE_INTERNAL_SECRET: flag("--require-secret") ? "1" : "0",
      BACKEND_REVIEW: review ? "1" : "0",
    }
    if (direct) env.FLOW_BASE = backend.base
    else env.API_BACKEND_URL = backend.base
    const started = Date.now()
    const r = spawnSync("pnpm", [step], { env, stdio: "inherit" })
    const code = r.status ?? 128
    results.push([step, code, Math.round((Date.now() - started) / 1000)])
    console.log(`— ${step} exit=${code}`)
    if (code !== 0 && !flag("--keep-going")) break
  }
} finally {
  backend.stop()
}
const mockCalls = existsSync(mockLog)
  ? readFileSync(mockLog, "utf8").split("\n").filter(Boolean)
  : []
console.log(
  `\n백엔드 모드 결과(${short(backend.sha)}):\n` +
    results.map(([s, c, t]) => `  ${s} exit=${c} ${t}s`).join("\n") +
    `\n  목에 닿은 호출 ${mockCalls.length}건${mockCalls.length ? "\n    " + mockCalls.slice(0, 10).join("\n    ") : ""}`
)
const ran = new Set(results.map(([s]) => s))
const failed =
  results.some(([, c]) => c !== 0) ||
  mockCalls.length > 0 ||
  steps.some((s) => !ran.has(s))
process.exit(failed ? 1 : 0)
