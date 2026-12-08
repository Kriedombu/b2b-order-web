// 게이트 · 캡처가 띄우는 운영 서버(next start) — 모든 검사 스크립트가 이 파일 하나로 띄우고 끈다
//   개발 서버(next dev)를 재야 하는 검사는 { dev: true }로 같은 길을 쓴다(check:headers — backlog 64). 개발 서버는 `.next/dev`에 따로 써서 빌드 결과를 건드리지 않는다
// - 포트: 기본은 OS가 고른 빈 포트. 환경 변수로 정하면 그 포트에 IPv4 · IPv6 어느 쪽이든 이미 답하는 서버가 있는지 먼저 본다
//   (예전 결함: 127.0.0.1만 보고 `::`로 듣는 서버를 놓쳐 남의 서버를 쟀다 — backlog 1)
// - 확인: 띄운 서버가 응답하고, 우리가 띄운 프로세스가 살아 있어야 한다(포트를 못 잡고 죽었으면 멈춘다)
// - 종료: 프로세스 묶음을 끈다. 이미 죽었으면(ESRCH) 조용히 넘어간다. 검사 스크립트가 도중에 죽어도(던진 오류 · 처리되지 않은 거부 ·
//   process.exit · SIGINT · SIGTERM · SIGHUP) 끈다 — 서버는 detached(제 프로세스 묶음)라 저절로 같이 죽지 않는다(backlog 52).
//   SIGKILL은 받을 수 없다 — 그때는 남는다. 이 약속은 `pnpm check:server`가 잰다
import { spawn } from "node:child_process"
import net from "node:net"
import os from "node:os"

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.once("error", reject)
    srv.listen(0, () => {
      const { port } = srv.address()
      srv.close(() => resolve(port))
    })
  })
}

function answers(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port })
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

/** 판정 표 기준 주소(W4b — 수주 워크플로 「판정 표」 기준 주소 셋): FLOW_BASE가 있으면 판정 표(envName "FLOW_PORT")는 서버를 띄우지 않고 그 주소를 쓴다.
 *  백엔드 직접 = 백엔드 주소(예 http://127.0.0.1:18081 — 계약 연산은 그 아래 /api). 목 · Next 경유는 비워 둔다(빈 포트에 next start — Next 경유면 API_BACKEND_URL을 함께 · lib/api/backend.ts)
 *  표 · 실행기(잠긴 파일)는 그대로 — 기준 주소만 여기서 고른다 */
async function externalBase(envName) {
  const raw = envName === "FLOW_PORT" ? process.env.FLOW_BASE : undefined
  if (!raw) return null
  const base = raw.replace(/\/+$/, "")
  const url = new URL(base)
  const port = Number(url.port || (url.protocol === "https:" ? 443 : 80))
  if (!(await answers(url.hostname, port)))
    throw new Error(`FLOW_BASE ${base}가 답하지 않는다 — 백엔드를 먼저 띄운다`)
  return { base, port, pid: null, stop: () => {} }
}

/** env 이름(예: "LAYOUT_PORT")에 값이 있으면 그 포트, 없으면 OS가 고른 빈 포트로 next start(dev면 next dev)를 띄운다
 *  { stderr: true }면 서버 stderr를 모아 반환값의 stderr()로 준다(check:proxy-listeners — 서버가 남기는 경고를 센다) · nodeOptions는 서버의 NODE_OPTIONS
 *  readyPath — 떴는지 볼 경로(기본 첫 화면). 첫 화면이 백엔드에 기대 500일 수 있는 검사(가짜 백엔드 — check:proxy)는 정적 경로로 */
export async function startServer(
  envName,
  { dev = false, stderr = false, nodeOptions, readyPath = "" } = {}
) {
  const external = await externalBase(envName)
  if (external) return external
  const fixed = process.env[envName] ? Number(process.env[envName]) : null
  if (fixed) {
    const busy =
      (await answers("127.0.0.1", fixed)) || (await answers("::1", fixed))
    if (busy) {
      console.error(
        `포트 ${fixed}에 이미 다른 서버가 답한다 — 그 서버를 재게 되므로 멈춘다. ${envName}를 비우면 빈 포트를 고른다`
      )
      process.exit(2)
    }
  }
  const port = fixed ?? (await freePort())
  const child = spawn(
    "pnpm",
    ["exec", "next", dev ? "dev" : "start", "-p", String(port)],
    {
      stdio: stderr ? ["ignore", "ignore", "pipe"] : "ignore",
      detached: true,
      ...(nodeOptions
        ? { env: { ...process.env, NODE_OPTIONS: nodeOptions } }
        : {}),
    }
  )
  let errLog = ""
  if (stderr) child.stderr.on("data", (c) => (errLog += c))
  const onExit = () => {
    try {
      stopServer(child)
    } catch {
      // 끝나는 중 — 더 할 수 있는 일이 없다
    }
  }
  // 신호로 끝날 때는 exit 이벤트가 오지 않는다 — 신호를 받으면 그 신호의 관례 코드(128 + 번호)로 끝내 onExit를 부른다
  const onSignal = (sig) => process.exit(128 + os.constants.signals[sig])
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"]
  process.once("exit", onExit)
  for (const sig of signals) process.once(sig, onSignal)
  const stop = () => {
    process.off("exit", onExit)
    for (const sig of signals) process.off(sig, onSignal)
    stopServer(child)
  }
  const base = `http://127.0.0.1:${port}`
  const hint = dev
    ? "같은 폴더에 next dev가 이미 떠 있는가(개발 서버는 폴더마다 하나 — 끄고 다시)"
    : "pnpm build를 했는가"
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null || child.signalCode !== null)
      throw new Error(`띄운 서버가 끝나 버렸다(포트 ${port}) — ${hint}`)
    try {
      if ((await fetch(base + readyPath)).status < 500) {
        if (child.exitCode !== null)
          throw new Error(`포트 ${port}의 응답이 우리가 띄운 서버가 아니다`)
        return { base, port, pid: child.pid, stop, stderr: () => errLog }
      }
    } catch (e) {
      if (String(e.message).startsWith("포트")) throw e
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  stop()
  throw new Error(`서버가 ${base}에서 뜨지 않았다 (${hint})`)
}

export function stopServer(child) {
  try {
    process.kill(-child.pid, "SIGTERM")
  } catch (e) {
    if (e.code !== "ESRCH") throw e
  }
}
