// 동작 시험 — W8 6차 검토 고침(사용자 웹 · 2026-11-13 스테이징 6차 검토). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1-③ 장바구니(/cart) · 견적함(/quote-basket)에 들어서면 떠 있는 알림을 종류와 상관없이 모두 닫는다(components/kit/toaster.tsx — 경로 바뀜 기준):
//   a. 담기 알림(링크) + 로그아웃 실패 알림(링크 없음) 둘이 뜬 채 머리글 장바구니 아이콘 → /cart · 알림 0
//   b. 견적함 담기 알림이 뜬 채 머리글 견적함 아이콘 → /quote-basket · 알림 0
//   c. 다른 화면(머리글 로고 → 첫 화면)으로 가면 알림은 그대로 남는다(장바구니 · 견적함만)
//   d. 장바구니에 머무는 동안 새로 뜬 알림(「견적함에 담았습니다」)은 닫히지 않는다(경로가 바뀔 때만)
// 2 알림 둥글기 = 카드 둥글기 · 남은 시간 막대는 알림 모양으로 잘린다(app/globals.css 「알림 남은 시간 막대」)
//   시간 막대는 멈춰 둔다(알림 3초 — 기계가 바쁘면 이동 전에 저절로 닫혀 시험이 아무것도 재지 못한다)
// 주소창으로 들어오는 길은 쪽을 새로 불러 알림이 원래 없다 — 따로 재지 않는다
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W8 6차 검토 고침(사용자 웹)"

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
  const toasts = (page) => page.locator(".toast-region .toast")
  /** 뜬 알림의 시간 막대를 멈춘다 — 이동하는 동안 저절로 닫히지 않게 */
  const freeze = (page) =>
    page.evaluate(() => {
      for (const e of document.querySelectorAll(".toast-region .toast-timer"))
        e.style.animationPlayState = "paused"
    })
  /** n개가 될 때까지(닫히는 움직임 포함 1.5초) — 끝의 개수 */
  const settle = async (page, n, ms = 1500) => {
    const until = Date.now() + ms
    let c = await toasts(page).count()
    while (c !== n && Date.now() < until) {
      await page.waitForTimeout(100)
      c = await toasts(page).count()
    }
    return c
  }
  const header = (page, href) =>
    page.locator(`header a[href="${href}"]`).filter({ visible: true }).first()
  const addToCart = async (page) => {
    await openPage(page, `${base}/products/bx-0101`, { waitUntil: "load" })
    await page.mouse.move(5, 5)
    await press(page.locator("[data-slot=detail-cart]"))
    await toasts(page)
      .filter({ hasText: "장바구니에 담았습니다" })
      .waitFor({ timeout: 8000 })
    await freeze(page)
  }

  await section("1-③ a 장바구니 아이콘 — 두 종류 모두 닫힘", async () => {
    const { ctx, page } = await open()
    try {
      await page.route("**/api/auth/logout", (r) => r.abort("connectionreset"))
      await addToCart(page)
      await press(
        page.locator("header [data-slot=account-trigger]").filter({
          visible: true,
        })
      )
      await press(
        page.getByRole("menuitem", {
          name: ko.componentsAccountSettingsForms.rogeuaut,
        })
      )
      await toasts(page)
        .filter({
          hasText: ko.componentsAccountSettingsForms.rogeuauthaji,
        })
        .waitFor({ timeout: 8000 })
      await freeze(page)
      const before = await toasts(page).count()
      if (before < 2) throw new Error(`이동 전 알림 ${before}개(기대 2)`)
      await press(header(page, "/cart"))
      await page.waitForURL((u) => u.pathname === "/cart", { timeout: 8000 })
      const after = await settle(page, 0)
      if (after)
        throw new Error(`/cart에 들어선 뒤 알림 ${after}개 남음(기대 0)`)
    } finally {
      await ctx.close()
    }
  })

  await section("1-③ b 견적함 아이콘", async () => {
    const { ctx, page } = await open()
    try {
      await openPage(page, `${base}/products/bx-0101`, { waitUntil: "load" })
      await page.mouse.move(5, 5)
      await press(page.locator("[data-slot=detail-quote]"))
      await toasts(page)
        .filter({ hasText: "견적함에 담았습니다" })
        .waitFor({ timeout: 8000 })
      await freeze(page)
      await press(header(page, "/quote-basket"))
      await page.waitForURL((u) => u.pathname === "/quote-basket", {
        timeout: 8000,
      })
      const after = await settle(page, 0)
      if (after)
        throw new Error(
          `/quote-basket에 들어선 뒤 알림 ${after}개 남음(기대 0)`
        )
    } finally {
      await ctx.close()
    }
  })

  await section("1-③ c 다른 화면이면 그대로", async () => {
    const { ctx, page } = await open()
    try {
      await addToCart(page)
      await press(header(page, "/"))
      await page.waitForURL((u) => u.pathname === "/", { timeout: 8000 })
      await page.waitForTimeout(800)
      const left = await toasts(page).count()
      if (left !== 1)
        throw new Error(
          `첫 화면으로 간 뒤 알림 ${left}개(기대 1 — 장바구니 · 견적함만 닫는다)`
        )
    } finally {
      await ctx.close()
    }
  })

  await section("1-③ d 장바구니에서 새로 뜬 알림은 남음", async () => {
    const { ctx, page } = await open()
    try {
      await addToCart(page)
      await press(header(page, "/cart"))
      await page.waitForURL((u) => u.pathname === "/cart", { timeout: 8000 })
      if (await settle(page, 0))
        throw new Error("/cart에 들어선 뒤 담기 알림이 남음")
      await press(page.locator("[data-slot=to-quote]"))
      const t = toasts(page).filter({ hasText: "견적함에 담았습니다" })
      await t.waitFor({ timeout: 8000 })
      await freeze(page)
      await page.waitForTimeout(800)
      if (!(await t.count()))
        throw new Error(
          "장바구니에서 띄운 「견적함에 담았습니다」가 곧바로 닫힘"
        )
    } finally {
      await ctx.close()
    }
  })

  await section("2 알림 둥글기 · 막대", async () => {
    // 알림 둥글기 = 카드 둥글기(--card-radius) · 막대는 알림 모양으로 자르는 틀(overflow hidden · 같은 둥글기) 안 · 막대 양끝이 알림 상자 안
    const { ctx, page } = await open()
    try {
      await addToCart(page)
      const m = await toasts(page)
        .last()
        .evaluate((t) => {
          const card = getComputedStyle(document.documentElement)
            .getPropertyValue("--card-radius")
            .trim()
          const probe = document.createElement("div")
          probe.style.width = card
          document.body.appendChild(probe)
          const cardPx = getComputedStyle(probe).width
          probe.remove()
          const bar = t.querySelector("[data-slot=toast-timer]")
          const track = bar.parentElement
          const tr = t.getBoundingClientRect()
          const br = bar.getBoundingClientRect()
          return {
            radius: getComputedStyle(t).borderTopLeftRadius,
            cardPx,
            trackOverflow: getComputedStyle(track).overflow,
            trackRadius: getComputedStyle(track).borderTopLeftRadius,
            inside: br.left >= tr.left - 0.5 && br.right <= tr.right + 0.5,
          }
        })
      const bad = []
      if (m.radius !== m.cardPx)
        bad.push(`알림 둥글기 ${m.radius}(카드 ${m.cardPx})`)
      if (m.trackOverflow !== "hidden" || m.trackRadius !== m.radius)
        bad.push(`막대 틀 ${m.trackOverflow} · ${m.trackRadius}`)
      if (!m.inside) bad.push("막대가 알림 상자 밖")
      if (bad.length) throw new Error(bad.join(" · "))
    } finally {
      await ctx.close()
    }
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "6차 검토 — 1-③(a · b · c · d) · 2"
}
