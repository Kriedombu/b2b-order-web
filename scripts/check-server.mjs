// 게이트 서버 시험(backlog 52) — 검사 스크립트가 어떻게 죽어도 `scripts/lib/server.mjs`가 띄운 서버가 남지 않는가
// 죽는 방식마다 작은 실행기를 띄운다: 실행기가 startServer로 서버를 띄우고 pid를 알린 뒤 그 방식으로 죽는다.
// 실행기가 끝난 뒤 서버 프로세스 묶음이 사라지고 포트가 더는 답하지 않아야 한다. 남은 서버는 이 시험이 끄고 실패로 센다.
// 일반 · 검토 빌드 어느 쪽이든 된다(`next start`가 뜨기만 하면). SIGKILL은 받을 수 없어 재지 않는다.
import { spawn } from "node:child_process"
import net from "node:net"
import { pathToFileURL } from "node:url"
import path from "node:path"

const serverUrl = pathToFileURL(path.resolve("scripts/lib/server.mjs")).href

// 죽는 방식 — `self`는 실행기 스스로 죽음, 신호는 이 시험이 실행기에 보낸다
const CASES = [
  { name: "처리되지 않은 거부", self: 'Promise.reject(new Error("시험"))' },
  { name: "던진 오류", self: 'setTimeout(() => { throw new Error("시험") })' },
  { name: "process.exit(3)", self: "process.exit(3)" },
  { name: "SIGINT", signal: "SIGINT" },
  { name: "SIGTERM", signal: "SIGTERM" },
  { name: "SIGHUP", signal: "SIGHUP" },
]

function runner(c) {
  const after = c.self ?? "setInterval(() => {}, 1000)"
  return `import { startServer } from ${JSON.stringify(serverUrl)}
const s = await startServer("CHECK_SERVER_PORT")
console.log(JSON.stringify({ pid: s.pid, port: s.port }))
${after}`
}

function groupAlive(pid) {
  try {
    process.kill(-pid, 0)
    return true
  } catch (e) {
    return e.code !== "ESRCH"
  }
}

function answers(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port })
    socket.setTimeout(500)
    socket.once("connect", () => {
      socket.destroy()
      resolve(true)
    })
    socket.once("timeout", () => {
      socket.destroy()
      resolve(false)
    })
    socket.once("error", () => resolve(false))
  })
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function runCase(c) {
  const child = spawn(
    process.execPath,
    ["--input-type=module", "-e", runner(c)],
    {
      stdio: ["ignore", "pipe", "pipe"],
    }
  )
  let out = ""
  let err = ""
  child.stderr.on("data", (d) => (err += d))
  const info = await new Promise((resolve, reject) => {
    child.stdout.on("data", (d) => {
      out += d
      const line = out.split("\n").find((l) => l.startsWith("{"))
      if (line) resolve(JSON.parse(line))
    })
    child.once("exit", () =>
      reject(new Error(`실행기가 서버를 띄우기 전에 끝났다\n${err}`))
    )
  })
  if (c.signal) child.kill(c.signal)
  if (child.exitCode === null && child.signalCode === null)
    await new Promise((r) => child.once("exit", r))
  // SIGTERM을 받은 next-server가 끝나는 데 시간이 걸린다 — 10초까지 기다린다
  for (let i = 0; i < 40 && groupAlive(info.pid); i++) await sleep(250)
  const alive = groupAlive(info.pid)
  const listening = await answers(info.port)
  if (alive) {
    try {
      process.kill(-info.pid, "SIGKILL")
    } catch {
      // 이미 끝남
    }
  }
  return { alive, listening, code: child.exitCode, signal: child.signalCode }
}

let failed = 0
for (const c of CASES) {
  const r = await runCase(c)
  const ok = !r.alive && !r.listening
  if (!ok) failed++
  console.log(
    `${ok ? "통과" : "실패"} ${c.name} — 실행기 끝(코드 ${r.code ?? "-"} · 신호 ${r.signal ?? "-"}) · 서버 ${r.alive ? "남음" : "없음"} · 포트 ${r.listening ? "답함" : "닫힘"}`
  )
}

if (failed) {
  console.error(
    `게이트 서버 시험 실패 ${failed}/${CASES.length} — 죽은 실행기 뒤에 서버가 남았다`
  )
  process.exit(1)
}
console.log(
  `게이트 서버 시험 통과 ${CASES.length}/${CASES.length} — 남은 서버 0`
)
