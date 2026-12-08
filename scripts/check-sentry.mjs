// 오류 추적 점검(Sentry — lib/sentry.ts). 판정은 종료 코드(0 통과 · 1 실패)
//   가짜 수신기(로컬 HTTP)를 DSN으로 주고:
//   1. 일반 빌드(DSN은 빌드 때 브라우저 묶음에 박힌다 — .next를 덮는다. gate에서는 바로 뒤 `pnpm build`가 DSN 없이 다시 빌드한다) + next start →
//      브라우저의 처리되지 않은 오류가 이벤트로 간다 · 주소의 질의 값(이메일) · 쿠키 값이 실리지 않는다
//   2. 개발 서버(검토 모드) — DSN이 있어도 보내지 않는다
//   3. 서버 오류는 instrumentation.ts의 onRequestError = Sentry.captureRequestError로 잇는다 — 서버를 던지게 할 화면이 없어 글로 본다(실제 확인은 배포 단계)
// 사용: `pnpm check:sentry` — 서버 · 수신기는 끝에 끈다
import { spawn } from "node:child_process"
import { once } from "node:events"
import { readFileSync } from "node:fs"
import { createServer } from "node:http"
import { chromium } from "playwright"

import { startServer } from "./lib/server.mjs"

const LEAKS = ["leak-query@example.com", "leak-cookie-value"]
const failures = []
const fail = (m) => failures.push(m)
const started = Date.now()

const bodies = []
const receiver = createServer((req, res) => {
  let body = ""
  req.on("data", (c) => (body += c.toString("utf8")))
  req.on("end", () => {
    if (req.method === "POST") bodies.push(`${req.url}\n${body}`)
    res
      .writeHead(200, {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
        "content-type": "application/json",
      })
      .end("{}")
  })
})
receiver.listen(0, "127.0.0.1")
await once(receiver, "listening")
const DSN = `http://publickey@127.0.0.1:${receiver.address().port}/1`
// startServer는 이 프로세스의 env를 물려준다
process.env.NEXT_PUBLIC_SENTRY_DSN = DSN

async function build() {
  const child = spawn("pnpm", ["exec", "next", "build"], {
    env: {
      ...process.env,
      NEXT_PUBLIC_REVIEW: "0",
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  })
  let log = ""
  child.stdout.on("data", (c) => (log += c))
  child.stderr.on("data", (c) => (log += c))
  const [code] = await once(child, "exit")
  if (code !== 0) throw new Error(`빌드 exit ${code}\n${log.slice(-1500)}`)
}

/** 브라우저에서 처리되지 않은 오류를 던지고, 수신기에 그 이름이 든 이벤트가 오는지 본다 */
async function probe(browser, base, marker, waitMs) {
  const ctx = await browser.newContext({ locale: "ko-KR" })
  await ctx.addCookies([
    { name: "leakcookie", value: "leak-cookie-value", url: base },
  ])
  const page = await ctx.newPage()
  await page.goto(`${base}/?email=leak-query@example.com`, {
    waitUntil: "load",
  })
  await page.waitForTimeout(500)
  await page.evaluate((m) => {
    setTimeout(() => {
      throw new Error(m)
    }, 0)
  }, marker)
  const until = Date.now() + waitMs
  while (Date.now() < until && !bodies.some((b) => b.includes(marker)))
    await page.waitForTimeout(200)
  await ctx.close()
  return bodies.filter((b) => b.includes(marker))
}

let browser
let server
try {
  const inst = readFileSync("instrumentation.ts", "utf8")
  if (!/export const onRequestError = Sentry\.captureRequestError/.test(inst))
    fail(
      "instrumentation.ts — onRequestError가 Sentry.captureRequestError가 아니다(서버 오류가 안 간다)"
    )

  await build()
  browser = await chromium.launch()

  server = await startServer("SENTRY_PORT")
  const got = await probe(browser, server.base, "sentry-probe-build", 10000)
  if (got.length !== 1)
    fail(`일반 빌드 — 브라우저 오류 이벤트 ${got.length}건(1이어야)`)
  else if (!/\/api\/1\/envelope\//.test(got[0]))
    fail("일반 빌드 — 이벤트가 envelope 주소로 오지 않았다")
  for (const leak of LEAKS) {
    const all = bodies.join("\n")
    const at = all.indexOf(leak)
    if (at >= 0)
      fail(
        `일반 빌드 — 이벤트에 ${leak}가 실렸다: …${all.slice(Math.max(0, at - 160), at + 40).replace(/\s+/g, " ")}…`
      )
  }
  server.stop()
  server = null

  server = await startServer("SENTRY_DEV_PORT", { dev: true })
  const dev = await probe(browser, server.base, "sentry-probe-dev", 4000)
  if (dev.length) fail(`개발 서버(검토 모드) — 이벤트 ${dev.length}건(0이어야)`)
} catch (e) {
  fail(`실행 오류: ${String(e?.message ?? e).split("\n")[0]}`)
} finally {
  await browser?.close()
  server?.stop()
  receiver.close()
}

const secs = Math.round((Date.now() - started) / 1000)
if (failures.length) {
  console.error(
    `오류 추적 점검 실패 ${failures.length}건 (${secs}초)\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `오류 추적 점검 통과 (${secs}초) — 일반 빌드: 브라우저 오류 이벤트 1건 · 질의 값 · 쿠키 안 실림 / 검토 모드: 0건 / 서버: onRequestError 연결`
)
