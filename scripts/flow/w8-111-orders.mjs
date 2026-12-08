// 동작 시험 — 계약 1.11.0 주문 목록의 견적(UW-23 · 변경안 1절 다 · OrderSummary.quoteId). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// O1 /my/orders(1280 · 360): 견적에서 온 주문(or-15 → qt-03)에만 「견적 주문」 링크(번호 없이 · 접근 이름에 주문번호) → 누르면 견적 상세 · 장바구니 주문에는 없음
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "계약 1.11.0 주문 목록 「견적 주문」 링크"

const tx = ko.appMyOrdersPage

export async function run({ browser, base }) {
  const failures = []
  for (const width of [1280, 360]) {
    const bad = []
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "ko-KR",
    })
    if (!(await logIn(ctx, base, "acc-hanbit")))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    const api = await (
      await ctx.request.get(`${base}/api/orders?size=10`)
    ).json()
    const page = await ctx.newPage()
    await openPage(page, `${base}/my/orders`, { waitUntil: "load" })
    const links = page.locator("main [data-slot=order-quote]")
    const want = api.items.filter((o) => o.quoteId)
    if (!want.length) bad.push("첫 쪽에 견적 주문이 없다(목 데이터 or-15)")
    const visible = []
    for (const l of await links.all()) if (await l.isVisible()) visible.push(l)
    if (visible.length !== want.length)
      bad.push(`보이는 링크 ${visible.length}(기대 ${want.length})`)
    for (const o of want) {
      const l = page.locator(
        `main [data-slot=order-quote][href="/my/quotes/${o.quoteId}"]`
      )
      let one = null
      for (const x of await l.all()) if (!one && (await x.isVisible())) one = x
      if (!one) {
        bad.push(`${o.number} 링크 없음`)
        continue
      }
      const name = await one.getAttribute("aria-label")
      if (name !== tx.gyeonjeokJumunLabel(o.number))
        bad.push(`접근 이름 「${name}」`)
      if ((await one.innerText()).trim() !== tx.gyeonjeokJumun)
        bad.push(`글 「${(await one.innerText()).trim()}」`)
    }
    const first = visible[0]
    if (width === 1280 && first) {
      const href = await first.getAttribute("href")
      await press(first)
      await page
        .waitForURL((u) => u.pathname === href, { timeout: 8000 })
        .catch(() => bad.push(`이동 안 됨 ${page.url()}`))
    }
    await ctx.close()
    if (bad.length) failures.push(`${width}px: ${bad.join(" · ")}`)
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return "O1 견적 주문 링크(1280 · 360)"
}
