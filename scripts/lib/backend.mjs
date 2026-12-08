// 백엔드 띄우기(W5) — 백엔드 레포의 커밋을 이 레포 .cache에 풀고(git archive) → 설치 → app_web DB에 마이그레이션 · 시드 → pnpm start
//   백엔드 레포는 실행만 한다(작업 폴더가 아니라 커밋을 푼다 · 고치는 중인 폴더를 띄우지 않는다)
// - 커밋: BACKEND_COMMIT(기본 HEAD — 백엔드 레포의 지금 커밋) · 레포: BACKEND_REPO(기본 형제 ../b2b-order-backend)
// - 폴더: BACKEND_DIR(기본 이 레포 .cache/backend/<커밋 12자> — git 무시) — 이미 풀려 있으면 다시 풀지 않는다 · 서버 기록은 그 폴더 server.log
//   BACKEND_DIR에 이미 풀린 백엔드(package.json)가 있으면 BACKEND_REPO의 커밋을 찾지 않는다(레포 없이 풀어 둔 폴더만으로 띄운다)
//   OS 임시 폴더에 두면 설치본의 파일이 사라져 ERR_MODULE_NOT_FOUND로 깨졌다(macOS 임시 폴더 청소로 추정) — 그래서 레포 .cache
// - DB: BACKEND_DATABASE_URL(기본 postgres://app:app@127.0.0.1:54331/app_web — 사용자 웹 몫. 시험 약속 리셋이 DB를 통째로 비운다) · 포트 BACKEND_PORT(기본 18181)
// - 검토 모드: { review: true }면 REVIEW_MODE=1(시험 약속 켬 — 검토 빌드와 짝) · false면 끔(일반 빌드와 짝 — lib/api/backend.ts 머리)
// - 공유 비밀: INTERNAL_SECRET이 있으면 백엔드에도 같은 값(로컬 · 게이트는 비움) · 토스 시크릿 키는 셸 환경 변수 TOSS_SECRET_KEY로 줄 때만 넘긴다 — 비밀 파일(.env 계열)은 읽지 않는다(게이트는 키 없이 돈다: 검토 모드 시험 결제 · 결제창 열기까지)
// - 끄기: scripts/lib/server.mjs와 같은 약속 — detached 프로세스 묶음 · 이 스크립트가 어떻게 끝나도(exit · 신호) 끈다
import { spawn, spawnSync } from "node:child_process"
import { existsSync, mkdirSync, openSync } from "node:fs"
import net from "node:net"
import os from "node:os"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "../..")
export const BACKEND_REPO =
  process.env.BACKEND_REPO ?? path.join(root, "../b2b-order-backend")
export const CHECKPOINT = process.env.BACKEND_COMMIT ?? "HEAD"
const DATABASE_URL =
  process.env.BACKEND_DATABASE_URL ??
  "postgres://app:app@127.0.0.1:54331/app_web"
const PORT = Number(process.env.BACKEND_PORT ?? 18181)

const run = (cmd, args, opts) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", ...opts })
  if (r.status !== 0)
    throw new Error(
      `${cmd} ${args.join(" ")} → ${r.status}\n${(r.stderr || r.stdout || "").slice(-2000)}`
    )
  return r.stdout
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

/** 체크포인트를 풀고 설치한 폴더(있으면 그대로) */
export function prepareBackend(commit = CHECKPOINT) {
  const given = process.env.BACKEND_DIR
  // 이미 풀어 둔 폴더를 주면 커밋을 찾지 않는다(백엔드 레포가 없거나 커밋이 달라도 그 폴더로 띄운다)
  const ready = Boolean(given) && existsSync(path.join(given, "package.json"))
  const sha = ready
    ? "(BACKEND_DIR)"
    : run("git", [
        "-C",
        BACKEND_REPO,
        "rev-parse",
        "--verify",
        `${commit}^{commit}`,
      ]).trim()
  const dir = given ?? path.join(root, ".cache", "backend", sha.slice(0, 12))
  if (!ready && !existsSync(path.join(dir, "package.json"))) {
    mkdirSync(dir, { recursive: true })
    run("sh", [
      "-c",
      `git -C "$0" archive "$1" | tar -x -C "$2"`,
      BACKEND_REPO,
      sha,
      dir,
    ])
  }
  if (!existsSync(path.join(dir, "node_modules")))
    // --ignore-workspace: 폴더가 이 레포 안이라 pnpm이 위쪽 pnpm-workspace.yaml(이 레포)을 뿌리로 잡고 아무것도 설치하지 않았다(실측)
    // 백엔드에 자기 pnpm-workspace.yaml이 있으면(overrides) 그 파일이 먼저 잡히고, 플래그를 주면 그 파일까지 무시해 잠금 파일과 어긋난다(ERR_PNPM_LOCKFILE_CONFIG_MISMATCH 실측)
    run(
      "pnpm",
      [
        "install",
        "--frozen-lockfile",
        ...(existsSync(path.join(dir, "pnpm-workspace.yaml"))
          ? []
          : ["--ignore-workspace"]),
      ],
      { cwd: dir }
    )
  return { sha, dir }
}

/** 백엔드를 띄운다 — { base, sha, dir, review, stop } · 그 포트에 이미 다른 서버가 있으면 멈춘다(남의 서버를 재지 않게) */
export async function startBackend({
  commit = CHECKPOINT,
  review = true,
} = {}) {
  if (await answers(PORT))
    throw new Error(
      `포트 ${PORT}에 이미 서버가 답한다 — 지난 백엔드가 남았거나 남의 서버다(lsof -iTCP:${PORT} -sTCP:LISTEN). 끄고 다시`
    )
  const { sha, dir } = prepareBackend(commit)
  const env = {
    ...process.env,
    DATABASE_URL,
    PORT: String(PORT),
    HOST: "127.0.0.1",
  }
  delete env.REVIEW_MODE
  if (review) env.REVIEW_MODE = "1"
  // 백엔드 스크립트는 --env-file-if-exists=.env — 스크래치 폴더에는 .env가 없다(셸 env만)
  run("pnpm", ["db:migrate"], { cwd: dir, env })
  run("pnpm", ["db:seed"], { cwd: dir, env })
  const log = openSync(path.join(dir, "server.log"), "a")
  const child = spawn("pnpm", ["start"], {
    cwd: dir,
    env,
    stdio: ["ignore", log, log],
    detached: true,
  })
  const kill = () => {
    try {
      process.kill(-child.pid, "SIGTERM")
    } catch (e) {
      if (e.code !== "ESRCH") throw e
    }
  }
  const onSignal = (sig) => process.exit(128 + os.constants.signals[sig])
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"]
  process.once("exit", kill)
  for (const sig of signals) process.once(sig, onSignal)
  const stop = () => {
    process.off("exit", kill)
    for (const sig of signals) process.off(sig, onSignal)
    kill()
  }
  const base = `http://127.0.0.1:${PORT}`
  const headers = process.env.INTERNAL_SECRET
    ? { "x-internal-secret": process.env.INTERNAL_SECRET.trim() }
    : {}
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null || child.signalCode !== null)
      throw new Error(
        `백엔드가 끝나 버렸다(포트 ${PORT}) — ${path.join(dir, "server.log")} · 의존성을 못 찾는다면(ERR_MODULE_NOT_FOUND) 풀어 둔 설치본이 깨진 것 — ${dir}를 지우고 다시(2026-10-26 · 2026-10-29 임시 폴더에서 겪음 — 지금은 레포 .cache)`
      )
    try {
      if ((await fetch(`${base}/api/settings`, { headers })).status === 200)
        return { base, sha, dir, review, stop }
    } catch {
      // 아직 뜨는 중
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  stop()
  throw new Error(
    `백엔드가 ${base}에서 뜨지 않았다 — ${path.join(dir, "server.log")}`
  )
}

/** 시험 약속 리셋(검토 모드 백엔드만) — 목 모드에서 검사 스크립트마다 새 next start(새 목 상태)로 시작하는 것과 같은 출발점 */
export async function resetBackend(base) {
  const headers = process.env.INTERNAL_SECRET
    ? { "x-internal-secret": process.env.INTERNAL_SECRET.trim() }
    : {}
  const r = await fetch(`${base}/api/review/reset`, { method: "POST", headers })
  if (r.status !== 204) throw new Error(`백엔드 리셋 → ${r.status}`)
}
