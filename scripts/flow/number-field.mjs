// 동작 시험 — 수량 칸 세로 가운데(W2 3회차 지적). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// HeroUI 입력 칸의 여백 + 글자 줄(40px)이 칸 높이(36px)를 넘어 숫자 · −+ 아이콘이 3px 아래로 처졌다(app/globals.css 「수량 칸」)
// 수량 칸이 있는 화면 넷 × 360 · 1280 — 입력 칸 · 단추가 칸 안에 들고, 입력 칸 · 아이콘의 세로 가운데가 칸의 가운데와 1px 안
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"

export const name = "수량 칸 세로 가운데(W2 고치기)"

const PATHS = ["/products", "/products/bx-0101", "/cart", "/quote-basket"]

export async function run({ browser, base }) {
  const off = []
  for (const width of [360, 1280]) {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "ko-KR",
    })
    if (!(await logIn(ctx, base, "acc-hanbit")))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    const page = await ctx.newPage()
    for (const path of PATHS) {
      await openPage(page, base + path, { waitUntil: "load" })
      const m = await page
        .locator("[data-slot=number-field-group]")
        .first()
        .evaluate((g) => {
          const box = (e) => e.getBoundingClientRect()
          const mid = (r) => r.top + r.height / 2
          const gr = box(g)
          const border = parseFloat(getComputedStyle(g).borderTopWidth)
          const inner = { top: gr.top + border, bottom: gr.bottom - border }
          const parts = [
            ["입력", g.querySelector("input")],
            ["줄이기", g.querySelector("[slot=decrement]")],
            ["늘리기", g.querySelector("[slot=increment]")],
            ["아이콘", g.querySelector("svg")],
          ]
          return parts.map(([label, e]) => {
            const r = box(e)
            return {
              label,
              shift: Math.round((mid(r) - mid(gr)) * 10) / 10,
              out: r.top < inner.top - 0.5 || r.bottom > inner.bottom + 0.5,
            }
          })
        })
      for (const p of m)
        if (Math.abs(p.shift) > 1 || p.out)
          off.push(
            `${path} ${width}px ${p.label} ${p.shift}px${p.out ? " · 칸 밖" : ""}`
          )
    }
    await ctx.close()
  }
  if (off.length) throw new Error(`수량 칸: ${off.slice(0, 6).join(" · ")}`)
  return "수량 칸 세로 가운데(4화면 × 360 · 1280 — 입력 · 단추 · 아이콘)"
}
