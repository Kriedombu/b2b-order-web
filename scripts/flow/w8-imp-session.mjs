// 동작 시험 — W8 개선 묶음 Y · 로그인 길(N02 · N07). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 세션이 끊긴 채(다른 탭에서 로그아웃 — 여기서는 쿠키를 지움) 담기 · 주문 제출을 하면 401 — 전에는 알림에 로그인으로 가는 길이 없었다
// → 알림 안에 「로그인」 링크(돌아올 주소 = 지금 화면) · 링크 → 로그인 → 그 화면으로
// 세 곳: 상세 사는 칸(장바구니 담기) · 목록 담기 막대(장바구니에 담기) · 주문서(주문하기)
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"

export const name = "W8 개선 Y · 세션 끊김 → 로그인 길"

const PW = "test1234"
const STUCK = ["tp-0299", "ml-0310"]

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async () => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    if (!(await logIn(ctx, base, "acc-hanbit")))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }
  // 알림 안 로그인 링크 — 없으면 null
  const toastLogin = async (page) => {
    const link = page
      .locator(".toast-region .toast")
      .locator('a[href^="/login"]')
      .first()
    return link
      .waitFor({ timeout: 8000 })
      .then(() => link.getAttribute("href"))
      .catch(() => null)
  }

  await section("N02 상세 담기 → 로그인 → 같은 상세", async () => {
    const { ctx, page } = await open()
    await openPage(page, `${base}/products/bx-0101`, { waitUntil: "load" })
    await page
      .locator("[data-slot=detail-cart]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await ctx.clearCookies()
    await press(page.locator("[data-slot=detail-cart]"))
    const href = await toastLogin(page)
    const want = `/login?next=${encodeURIComponent("/products/bx-0101")}`
    if (href !== want) {
      failures.push(`상세: 알림 로그인 링크 ${href}(기대 ${want})`)
      return ctx.close()
    }
    await press(
      page.locator(".toast-region .toast").locator(`a[href="${want}"]`)
    )
    await page.waitForURL(/\/login\?/, { timeout: 8000 })
    await page
      .locator("[data-slot=login-submit]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await page.locator("input[name=email]").fill("hanbit@example.com")
    await page.locator("input[name=password]").fill(PW)
    await press(page.locator("[data-slot=login-submit]"))
    const back = await page
      .waitForURL((u) => u.pathname === "/products/bx-0101", { timeout: 8000 })
      .then(() => true)
      .catch(() => false)
    await ctx.close()
    if (!back) failures.push("상세: 로그인 뒤 상세로 돌아오지 않음")
  })

  await section("N02 목록 담기 막대", async () => {
    const { ctx, page } = await open()
    await openPage(page, `${base}/products?category=box`, { waitUntil: "load" })
    await press(
      page.getByRole("button", { name: "『택배 박스 1호』 수량 늘리기" })
    )
    await page.locator("[data-slot=cart-bar]").waitFor({ timeout: 8000 })
    await ctx.clearCookies()
    await press(page.locator("[data-slot=cart-submit]"))
    const href = await toastLogin(page)
    const want = `/login?next=${encodeURIComponent("/products?category=box")}`
    await ctx.close()
    if (href !== want)
      failures.push(`목록 막대: 알림 로그인 링크 ${href}(기대 ${want})`)
  })

  await section("N07 주문서 제출", async () => {
    const { ctx, page } = await open()
    for (const id of STUCK)
      await ctx.request.post(`${base}/api/cart/lines/${id}/remove`)
    await openPage(page, `${base}/checkout`, { waitUntil: "load" })
    await page
      .locator("[data-slot=place-order]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await press(page.locator("[data-slot=agree]"))
    await ctx.clearCookies()
    await press(page.locator("[data-slot=place-order]"))
    const href = await toastLogin(page)
    const want = `/login?next=${encodeURIComponent("/checkout")}`
    await ctx.close()
    if (href !== want)
      failures.push(`주문서: 알림 로그인 링크 ${href}(기대 ${want})`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "세션 끊김 — 상세 · 목록 막대 · 주문서 알림에 로그인 링크(돌아올 주소)"
}
