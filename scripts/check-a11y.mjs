// 접근성 게이트 — axe-core로 WCAG 2.2 AA 규칙 위반을 센다 (backlog 8 · B1 · 검수 기준: 자동 검사 위반 0)
// 폭 360 · 1280 두 번 잰다(좁은 폭에서만 보이는 메뉴 단추 등). 상태 경로(?state=…)도 경로 목록에 넣는다
// 모드마다 잰다(backlog 38 · D55-③): 브라우저의 기기 설정(colorScheme)을 라이트 · 다크로 — 머리 스크립트가 저장값이 없으면 그것을 따른다
//   MODES=dark 처럼 좁힐 수 있다
// 「<경로>#bottom」은 맨 아래까지 내린 뒤 잰다(맨 위로 단추 · 얇아진 머리글 — scripts/lib/paths.mjs가 프리셋마다 목록 화면에 붙인다)
// 경로 × 폭 × 모드를 A11Y_CONCURRENCY(기본 4)개씩 함께 연다 — 화면을 바꾸지 않고 보기만 하므로 서로 걸리지 않는다. 결과는 경로 순서로 적는다
// 사용: pnpm build 뒤 `pnpm check:a11y` — 경로는 scripts/paths/*.json(layout + a11y) + 프리셋 대장(견본 화면 넷 + 상태) · A11Y_PATHS · 인수로 주면 그것만
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { chromium } from "playwright"

import { logIn, userFor } from "./lib/login.mjs"
import { a11yPaths } from "./lib/paths.mjs"
import { startServer } from "./lib/server.mjs"

const require = createRequire(import.meta.url)
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8")
const argPaths = process.argv.slice(2).filter((a) => a.startsWith("/"))
const PATHS = argPaths.length ? argPaths : a11yPaths()
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const WIDTHS = [360, 1280]
const MODES = (process.env.MODES ?? "light,dark").split(",").filter(Boolean)
const CONCURRENCY = Number(process.env.A11Y_CONCURRENCY ?? 4)

/** 한 장 — [경로, 폭, 모드]를 재서 { count, lines }(위반 수 · 적을 줄) */
async function measure(browser, base, [path, width, mode]) {
  const at = `${path} @ ${width}px · ${mode === "dark" ? "다크" : "라이트"}`
  const lines = []
  let count = 0
  // 견본 사용자로 시험 로그인한 채 잰다(검토 빌드 — 목은 쿠키가 없으면 손님이다 · backlog 55). 견본이 없거나 손님 경로(flow.guest)면 손님
  const ctx = await browser.newContext({
    viewport: { width, height: 900 },
    locale: "ko-KR",
    colorScheme: mode,
  })
  try {
    await logIn(ctx, base, userFor(path))
    const page = await ctx.newPage()
    // 화면이 죽어도(Next 오류 화면) axe는 통과할 수 있다 — 불러오며 생긴 브라우저 오류도 위반으로 센다
    const errors = []
    page.on("pageerror", (e) => errors.push(e.message.split("\n")[0]))
    const res = await page.goto(`${base}${path}`, { waitUntil: "load" })
    // 없는 경로(404)는 셸만 그려져 axe를 통과한다 — 대장 · 경로 파일의 틀린 경로를 위반으로 센다(경로마다 한 번)
    if (
      width === WIDTHS[0] &&
      mode === MODES[0] &&
      (!res || res.status() >= 400)
    ) {
      count++
      lines.push(
        `✗ ${path} — 응답 ${res?.status() ?? "없음"}(${(res?.status() ?? 0) >= 500 ? "서버 오류" : "없는 경로"})`
      )
    }
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(path.includes("state=") ? 900 : 400)
    // 「#bottom」 경로 — 맨 아래까지 내린 화면(맨 위로 떠 있는 단추 · 얇아진 고정 머리글이 보이는 상태 · backlog 36 · 37)
    //   맨 위로 단추가 나올 만큼 긴 화면만(한 화면의 1.25배 넘게 더 내릴 곳) — 짧은 화면은 조금만 내려가 고정 머리글이 위 칸을 반쯤 덮은
    //   자리에서 재게 된다(axe target-size가 「가려진 단추」로 센다 — 스크롤 한 자리의 우연)
    if (path.endsWith("#bottom")) {
      const scrolled = await page.evaluate(() => {
        const room = document.documentElement.scrollHeight - window.innerHeight
        if (room < window.innerHeight * 1.25) return false
        window.scrollTo(0, room)
        return true
      })
      if (scrolled) await page.waitForTimeout(500)
    }
    // 모드가 기기 설정을 따랐는가 — 머리 스크립트가 빠지면 다크 장이 라이트를 잰다
    const theme = await page.evaluate(() =>
      document.documentElement.getAttribute("data-theme")
    )
    if (theme !== mode) {
      count++
      lines.push(
        `✗ ${at} — 모드가 기기 설정을 따르지 않았다(<html data-theme="${theme}">)`
      )
    }
    await page.addScriptTag({ content: axeSource })
    const result = await page.evaluate(
      (tags) =>
        window.axe.run(document, { runOnly: { type: "tag", values: tags } }),
      TAGS
    )
    for (const e of errors) {
      count++
      lines.push(`✗ ${at} — 브라우저 오류: ${e}`)
    }
    for (const v of result.violations) {
      count += v.nodes.length
      lines.push(`✗ ${at} — ${v.id} (${v.impact}) ${v.help}`)
      for (const n of v.nodes.slice(0, 3))
        lines.push(
          `    ${n.target.join(" ")} — ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`
        )
    }
  } catch (e) {
    count++
    lines.push(`✗ ${at} — 실행 오류: ${e.message.split("\n")[0]}`)
  } finally {
    await ctx.close()
  }
  return { count, lines }
}

let violations = 0
const tasks = PATHS.flatMap((p) =>
  WIDTHS.flatMap((w) => MODES.map((m) => [p, w, m]))
)
const server = await startServer("A11Y_PORT")
try {
  const browser = await chromium.launch()
  const results = new Array(tasks.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.max(1, CONCURRENCY) }, async () => {
      while (next < tasks.length) {
        const i = next++
        results[i] = await measure(browser, server.base, tasks[i])
      }
    })
  )
  for (const r of results) {
    violations += r.count
    for (const line of r.lines) console.error(line)
  }
  await browser.close()
} finally {
  server.stop()
}
if (violations) {
  console.error(`접근성 게이트 실패 — 위반 ${violations}건`)
  process.exit(1)
}
console.log(
  `접근성 게이트 통과 — ${PATHS.length}개 경로 × ${WIDTHS.join("/")}px × 모드 ${MODES.join(" · ")} = ${tasks.length}장 (axe ${TAGS.join(" · ")} · 동시 ${CONCURRENCY})`
)
