// 동작 시험 — 브라우저 점검 9 · 3(W3 검토 — 게이트에 없던 두 항목). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1. 오래 열어 둔 화면 — 세션이 끝난 뒤 누르기(점검 9): 한빛이 장바구니 · 견적함을 연 채 세션이 사라지면(쿠키 지움)
//    「빼기」가 그 줄 밑에 「로그인이 필요해요」를 보이고 줄은 그대로(W3 전에는 실패를 버려 아무 일도 없었다 — 검수 1-2)
// 2. 뒤로 왔을 때 스크롤(점검 3): 360 폭 상품 목록을 내린 채 상품을 열고 뒤로 → 보던 자리(W2 F7에 손으로 잰 것을 게이트로)
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "세션 끝난 뒤 누르기 · 뒤로 온 스크롤(브라우저 점검 9 · 3)"

async function open(browser, base, user, width = 1280) {
  const ctx = await browser.newContext({
    viewport: { width, height: 800 },
    locale: "ko-KR",
  })
  if (user && !(await logIn(ctx, base, user)))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  return { ctx, page: await ctx.newPage() }
}

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }

  for (const [label, path, api] of [
    [ko.common.jangbaguni, "/cart", "/api/cart"],
    [ko.common.gyeonjeokham, "/quote-basket", "/api/quote-basket"],
  ])
    await section(`1. 세션 끝 — ${label} 빼기`, async () => {
      const { ctx, page } = await open(browser, base, "acc-hanbit")
      try {
        const before = (await (await ctx.request.get(base + api)).json()).lines
        if (!before.length) throw new Error(`${label}이 비어 있다(목 데이터)`)
        await openPage(page, base + path, { waitUntil: "load" })
        await ctx.clearCookies()
        const name = before[0].product.name
        await press(page.getByRole("button", { name: `『${name}』 삭제` }))
        const err = page.locator("[data-slot=line-error]").first()
        await err.waitFor({ timeout: 5000 })
        const text = await err.innerText()
        const lines = await page
          .getByRole("button", { name: /』 삭제$/ })
          .count()
        if (!text.includes("로그인이 필요합니다") || lines !== before.length)
          throw new Error(
            `사유 「${text.replace(/\s+/g, " ")}」 · 줄 ${lines}/${before.length}`
          )
      } finally {
        await ctx.close()
      }
    })

  await section("2. 뒤로 온 스크롤(360)", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit", 360)
    try {
      await openPage(page, `${base}/products`, { waitUntil: "load" })
      const link = page.locator('main a[href^="/products/"]').nth(8)
      await link.scrollIntoViewIfNeeded()
      await page.waitForTimeout(300)
      const before = await page.evaluate(() => window.scrollY)
      if (before < 400) throw new Error(`내린 자리 ${before}px — 목록이 짧다`)
      const href = await link.getAttribute("href")
      await press(link)
      await page.waitForURL((u) => u.pathname === href)
      await page.goBack()
      await page.waitForURL((u) => u.pathname === "/products")
      await page.waitForTimeout(600)
      const after = await page.evaluate(() => window.scrollY)
      if (Math.abs(after - before) > 8)
        throw new Error(`뒤로 오자 스크롤 ${before} → ${after}px`)
    } finally {
      await ctx.close()
    }
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "세션 끝(장바구니 · 견적함 빼기 — 로그인 안내 · 줄 그대로) · 뒤로 온 스크롤(360)"
}
