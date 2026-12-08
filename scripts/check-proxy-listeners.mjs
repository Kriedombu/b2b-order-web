// 넘기는 응답의 리스너 경고(스테이징 가동 검사 GET /api/settings마다 「MaxListenersExceededWarning: 11 close listeners added to [ServerResponse]」 — 2026-11-10)
//   원인: 바깥 rewrite(proxy.ts) 응답 하나에 close 리스너 Next 3 + httpxy 7 = 10(기본 상한) + Sentry 2 = 12 · 고침: D18이 rewrite를 proxy.ts의 fetch로 바꿔 httpxy 7이 없어짐(상한을 올리던 첫 고침은 걷어 냄 — 끄고 재도 경고 0)
//   Sentry는 DSN이 있는 빌드에서만 켜진다(lib/sentry.ts) — 게이트 일반 빌드(DSN 없음)로는 10에 멈춰 울리지 않는다. 그래서 가짜 수신기를 DSN으로 주고 일반 빌드를 다시 한다(check:sentry와 같은 꼴 —
//   .next를 덮는다 · 뒤에 DSN 없는 `pnpm build`가 와야 한다)
// 재는 것: 백엔드 모드(API_BACKEND_URL — `pnpm with-backend --no-review check:proxy-listeners`)로 next start → /api 연산을 keep-alive 한 소켓 N번 · 새 소켓 N번 →
//   서버 stderr의 MaxListenersExceededWarning 0 · 응답 200
// 사용: pnpm with-backend --no-review check:proxy-listeners · 판정은 종료 코드(0 통과 · 1 실패 · 2 쓰임새 틀림)
import { spawn } from "node:child_process"
import { once } from "node:events"
import { createServer } from "node:http"
import http from "node:http"

import { startServer } from "./lib/server.mjs"

const N = Number(process.env.PROXY_LISTENERS_N ?? 30)
const PATHS = ["/api/settings", "/api/products"]
if (!process.env.API_BACKEND_URL) {
  console.error(
    "API_BACKEND_URL이 없다 — 목 모드는 넘기지 않아 잴 것이 없다. pnpm with-backend --no-review check:proxy-listeners"
  )
  process.exit(2)
}

const receiver = createServer((req, res) => {
  req.resume()
  req.on("end", () => res.writeHead(200).end("{}"))
})
receiver.listen(0, "127.0.0.1")
await once(receiver, "listening")
process.env.NEXT_PUBLIC_SENTRY_DSN = `http://publickey@127.0.0.1:${receiver.address().port}/1`

const build = spawn("pnpm", ["exec", "next", "build"], {
  env: {
    ...process.env,
    NEXT_PUBLIC_REVIEW: "0",
    NEXT_TELEMETRY_DISABLED: "1",
  },
  stdio: ["ignore", "pipe", "pipe"],
})
let buildLog = ""
build.stdout.on("data", (c) => (buildLog += c))
build.stderr.on("data", (c) => (buildLog += c))
const [buildCode] = await once(build, "exit")
if (buildCode !== 0) {
  console.error(`빌드 exit ${buildCode}\n${buildLog.slice(-1500)}`)
  process.exit(1)
}

const failures = []
const server = await startServer("PROXY_LISTENERS_PORT", {
  stderr: true,
  nodeOptions: "--trace-warnings",
})
const warnings = () =>
  (server.stderr().match(/MaxListenersExceededWarning/g) ?? []).length

function get(path, agent) {
  return new Promise((resolve, reject) => {
    const req = http.get(`${server.base}${path}`, { agent }, (res) => {
      res.resume()
      res.on("end", () =>
        resolve({ status: res.statusCode, socket: req.socket })
      )
    })
    req.on("error", reject)
  })
}

try {
  for (const path of PATHS) {
    const keep = new http.Agent({ keepAlive: true, maxSockets: 1 })
    const sockets = new Set()
    const before = warnings()
    for (let i = 0; i < N; i++) {
      const r = await get(path, keep)
      sockets.add(r.socket)
      if (r.status !== 200)
        failures.push(`${path} 같은 소켓 ${i + 1}번째 → ${r.status}`)
    }
    keep.destroy()
    if (sockets.size !== 1)
      failures.push(`${path} keep-alive가 한 소켓이 아니다(${sockets.size}개)`)
    for (let i = 0; i < N; i++) {
      const r = await get(path, new http.Agent({ keepAlive: false }))
      if (r.status !== 200)
        failures.push(`${path} 새 소켓 ${i + 1}번째 → ${r.status}`)
    }
    await new Promise((r) => setTimeout(r, 300)) // 경고는 다음 틱에 stderr로 간다
    const n = warnings() - before
    console.log(`${path}: 같은 소켓 ${N}번 + 새 소켓 ${N}번 → 경고 ${n}`)
    if (n) failures.push(`${path} MaxListenersExceededWarning ${n}건`)
  }
} finally {
  server.stop()
  receiver.close()
}

if (failures.length) {
  const log = server.stderr()
  const i = log.indexOf("MaxListenersExceededWarning")
  console.error(
    `실패 ${failures.length}:\n  ${failures.slice(0, 10).join("\n  ")}`
  )
  if (i >= 0) console.error(`첫 경고:\n${log.slice(i, i + 1200)}`)
  process.exit(1)
}
console.log("넘기는 응답 리스너 경고 0 — 통과")
