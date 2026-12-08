// 엔진 셋 좁은 폭 넘침 — 파이어폭스 · 웹킷에서 레이아웃 경로마다 320px 가로 넘침이 없는가(WCAG 2.2 SC 1.4.10 · 수주 워크플로 「브라우저 점검 목록」 12)
//   크롬 레이아웃 게이트(scripts/check-layout.mjs — 320 · 360 · 768 · 1280)가 못 잡는 것: 입력 칸 · select · fieldset의 고유 최소 폭이 엔진마다 다르다.
//   W6 실측(W6 웹 점검 W-03): 크롬 320은 맞는데 파이어폭스 329 · 웹킷 345 — 열을 정하지 않은 grid가 입력 고유 폭으로 열을 잡고,
//   fieldset 기본 min-width: min-content가 칸을 밀고, 웹킷은 select 안 글을 문서 넘침에 넣었다(검토 막대 504)
//   넘치면 잘리지 않는(조상에 overflow가 없는) 가장 깊은 요소를 함께 적는다 — 고칠 곳 찾기
// 브라우저 오류는 보지 않는다 — 웹킷만 미리 불러오기 오류를 남긴다(W6 W-06 · 화면 정상)
// 사용: pnpm build:review 뒤 `pnpm check:layout-engines`(ENGINES=firefox,webkit · WIDTH=320으로 바꿀 수 있다). 브라우저가 없으면 pnpm exec playwright install firefox webkit
import { firefox, webkit } from "playwright"

import { logIn, userFor } from "./lib/login.mjs"
import { layoutPaths } from "./lib/paths.mjs"
import { startServer } from "./lib/server.mjs"

const ENGINES = { firefox, webkit }
const names = (process.env.ENGINES ?? "firefox,webkit").split(",")
const W = Number(process.env.WIDTH ?? 320)
const failures = []
const server = await startServer("ENGINES_PORT")
let measured = 0
try {
  for (const name of names) {
    const browser = await ENGINES[name].launch()
    const contexts = new Map()
    const contextFor = async (user) => {
      if (!contexts.has(user)) {
        const c = await browser.newContext({
          viewport: { width: W, height: 800 },
          locale: "ko-KR",
        })
        if (user && !(await logIn(c, server.base, user)))
          throw new Error("시험 로그인이 404 — 검토 빌드인가")
        contexts.set(user, c)
      }
      return contexts.get(user)
    }
    for (const path of layoutPaths()) {
      const page = await (await contextFor(userFor(path))).newPage()
      await page.goto(server.base + path, { waitUntil: "load" })
      await page.waitForTimeout(300)
      const m = await page.evaluate((W) => {
        const sw = document.documentElement.scrollWidth
        if (sw <= W) return { sw, at: [] }
        const clipped = (el) => {
          for (let a = el.parentElement; a; a = a.parentElement)
            if (getComputedStyle(a).overflowX !== "visible") return true
          return false
        }
        const at = []
        for (const el of document.querySelectorAll("body *")) {
          const r = el.getBoundingClientRect()
          if (!r.width || r.right <= W + 0.5 || clipped(el)) continue
          if (
            [...el.children].some(
              (c) => c.getBoundingClientRect().right > W + 0.5
            )
          )
            continue
          at.push(
            `${el.tagName.toLowerCase()}${el.dataset.slot ? `[${el.dataset.slot}]` : ""} ${Math.round(r.left)}~${Math.round(r.right)}`
          )
        }
        return { sw, at: [...new Set(at)].slice(0, 3) }
      }, W)
      measured++
      if (m.sw > W)
        failures.push(
          `${name} ${path} @ ${W}px: 가로 넘침 ${m.sw - W}px${m.at.length ? ` — ${m.at.join(" · ")}` : ""}`
        )
      await page.close()
    }
    await browser.close()
  }
} catch (e) {
  failures.push(`실행 오류: ${e.message.split("\n")[0]}`)
} finally {
  server.stop()
}
if (failures.length) {
  console.error(
    `엔진 셋 좁은 폭 검사 실패 ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `엔진 셋 좁은 폭 검사 통과 — ${names.join(" · ")} × ${layoutPaths().length}개 경로 × ${W}px(${measured}번) 가로 넘침 0`
)
