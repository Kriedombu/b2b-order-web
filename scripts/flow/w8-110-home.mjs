// 동작 시험 — 판단 나(2026-11-10 계약 1.10.0 결정 16 · 웹 · 어드민 판단 여섯): 홈 내 거래 「배송 중」 칸 → 「출고 완료」
// (그 칸이 세는 것은 출고된 주문(shipped) — 주문 상태 이름과 같은 말 · docs/용어-점검.md ③의 「홈 칸은 그대로」를 바꿈). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// H1 1280 · 390: data-deal=shipping 칸 글이 「출고 완료」 · 「배송 중」 없음 · 수는 API(me/summary shipping)와 같음 · 링크는 배송 현황(/my/shipping) 그대로
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "판단 나 — 홈 「배송 중」 칸 → 「출고 완료」"

export async function run({ browser, base }) {
  const bad = []
  for (const width of [1280, 390]) {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "ko-KR",
    })
    if (!(await logIn(ctx, base, "acc-hanbit")))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    const page = await ctx.newPage()
    await openPage(page, `${base}/`, { waitUntil: "load" })
    const api = await (await ctx.request.get(`${base}/api/me/summary`)).json()
    const cell = page.locator("main [data-deal=shipping]")
    const t = (await cell.innerText()).replace(/\s+/g, " ")
    if (!t.includes(ko.componentsHomeHomeSections.chulgoWanryo))
      bad.push(`${width} 칸 글 「${t}」`)
    if (t.includes("배송 중")) bad.push(`${width} 「배송 중」이 남음`)
    if (Number(t.match(/\d+/)?.[0]) !== api.shipping)
      bad.push(`${width} 수 ${t} · API ${api.shipping}`)
    const href = await cell.evaluate((e) =>
      (e.closest("a") ?? e.querySelector("a"))?.getAttribute("href")
    )
    if (href !== "/my/shipping") bad.push(`${width} 링크 ${href}`)
    await ctx.close()
  }
  if (bad.length) throw new Error(bad.join(" · "))
  return "H1 1280 · 390"
}
