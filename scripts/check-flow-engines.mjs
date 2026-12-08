// 흐름 모듈을 다른 엔진으로(이미지 새 검토 IR-15) — scripts/flow/*.mjs를 파이어폭스 · 웹킷 브라우저로 그대로 돌린다
// 까닭: check:flow는 크롬 하나라 파이어폭스 · 웹킷에서만 나는 화면 결함(IR-14 — 장바구니 「+」 뒤 칸이 서버보다 한 단계 늦음)을 놓쳤다.
//   원문 「Chrome·Safari·Edge 지원」 · 검수 1-3 — 웹킷은 사파리 엔진(Playwright 빌드 — 실제 사파리 확인은 사람)
// - 모듈 모양은 check:flow와 같다(`run({ browser, base })` · 실패면 Error · 문자열이면 끝 줄) · 모듈마다 앞에서 시험 약속 리셋
// - 크롬 전용(CDP)은 모듈이 browser.browserType().name()으로 그 줄만 건너뛴다(photo.mjs 넘김 움직임 중간 모습)
// - API 판정 표 · 같은 키 다시 보내기 · 주소 대조는 check:flow(크롬)만 — 엔진과 무관한 서버 판정이라 다시 돌리지 않는다
// - 백엔드 직접(FLOW_BASE)이면 건너뛴다(화면은 Next가 그린다 — check:flow 머리 「기준 주소 셋」)
// 사용: pnpm build:review 뒤 `pnpm check:flow-engines` · ENGINES=firefox(또는 webkit · chromium) · ONLY=<파일,…>로 좁힘 · PART=1/2로 반만 · 브라우저가 없으면 `pnpm exec playwright install firefox webkit`
import { existsSync, readdirSync } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import * as playwright from "playwright"

import { startServer } from "./lib/server.mjs"

const MODULES = "scripts/flow"
const ENGINES = (process.env.ENGINES ?? "firefox,webkit")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean)

if (process.env.FLOW_BASE) {
  console.log("흐름 엔진 셋 건너뜀 — 백엔드 직접(FLOW_BASE · 화면은 Next 경유)")
  process.exit(0)
}
const unknown = ENGINES.filter(
  (e) => !["chromium", "firefox", "webkit"].includes(e)
)
if (!ENGINES.length || unknown.length) {
  console.error(
    `ENGINES는 chromium · firefox · webkit 중에서 — 받은 값 ${process.env.ENGINES}`
  )
  process.exit(2)
}

// ONLY=list.mjs,photo.mjs — 그 모듈만(손으로 좁혀 볼 때 · 게이트는 전부)
const only = process.env.ONLY?.split(",").map((f) => f.trim())
const allFiles = existsSync(MODULES)
  ? readdirSync(MODULES)
      .filter((f) => f.endsWith(".mjs") && (!only || only.includes(f)))
      .sort()
  : []
// PART=k/n — 이름 차례로 n 토막 가운데 k번째(한 명령이 10분을 넘지 않게 — 게이트는 엔진마다 1/2 · 2/2)
const part = process.env.PART?.match(/^(\d+)\/(\d+)$/)
if (process.env.PART && (!part || +part[1] < 1 || +part[1] > +part[2])) {
  console.error(`PART는 k/n 꼴(1 ≤ k ≤ n) — 받은 값 ${process.env.PART}`)
  process.exit(2)
}
const files = part
  ? allFiles.filter(
      (_, i) => Math.floor((i * +part[2]) / allFiles.length) === +part[1] - 1
    )
  : allFiles
const server = await startServer("FLOW_PORT")
const base = server.base
const reset = async () => {
  const r = await fetch(`${base}/api/review/reset`, { method: "POST" })
  if (r.status !== 204)
    throw new Error(
      `시험 약속 리셋 → ${r.status}(검토 빌드 pnpm build:review 뒤에 돈다)`
    )
}

const failures = []
const lines = []
try {
  await reset()
  for (const engine of ENGINES) {
    const start = Date.now()
    const browser = await playwright[engine].launch()
    const version = browser.version()
    const notes = []
    let passed = 0
    try {
      for (const file of files) {
        const mod = await import(
          pathToFileURL(path.resolve(MODULES, file)).href
        )
        const name = mod.name ?? file
        await reset()
        try {
          if (typeof mod.run !== "function")
            throw new Error(
              "export async function run({ browser, base })이 없다"
            )
          const note = await mod.run({ browser, base })
          if (typeof note === "string" && /크롬만|건너뜀/.test(note))
            notes.push(`${file} — ${note.split(" — ")[0]}`)
          passed++
        } catch (e) {
          failures.push(
            `[${engine}] 흐름 ${name}(${file}): ${e.message.split("\n")[0]}`
          )
        }
      }
    } finally {
      await browser.close()
    }
    lines.push(
      `${engine} ${version} — ${passed}/${files.length} · ${Math.round((Date.now() - start) / 1000)}초${notes.length ? `(${notes.join(" · ")})` : ""}`
    )
  }
  await reset()
} catch (e) {
  failures.push(`실행 오류: ${e.message.split("\n")[0]}`)
} finally {
  server.stop()
}

if (failures.length) {
  console.error(
    `흐름 엔진 셋 실패 ${failures.length}건\n${lines.join("\n")}\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `흐름 엔진 셋 통과 — scripts/flow ${files.length}개\n${lines.join("\n")}`
)
