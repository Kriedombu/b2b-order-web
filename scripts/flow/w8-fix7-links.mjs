// 동작 시험 — 6차 결과 고침 #3 글 링크(6차 결과 고침 1절 3 · 2026-11-15). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// L1 글 링크 한 꼴: 화면 여럿(로그인 · 고객센터 · FAQ · 계정 정보 · 견적 상세 · 주문 목록 · 손님 상품 목록)의 글 링크(TextLink — data-slot=text-link)가
//    모두 14px · 굵기 600 · 밑줄 · 같은 색 — 화면마다 따로 쓰던 text-link 조합(약 20가지)이 다시 갈라지지 않았나(코드 쪽은 잔재 검사 4-2)
// L3 견적 · 주문 상세 품목 이름 → 상품 상세 링크(7차 #3) · 인쇄에서는 글
// L2 견적 상세 거절(qt-06): 「같은 품목으로 다시 요청」 단추 오른쪽 같은 줄에 「견적함으로 이동」(/quote-basket) — 1280 같은 줄 · 320 가로 넘침 없음(넘치면 다음 줄)
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "6차 결과 고침 #3 글 링크(TextLink 한 꼴 · 견적함으로 이동)"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (user, width = 1280) => {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "ko-KR",
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    if (user)
      await ctx.request.post(`${base}/api/me/reauth`, {
        data: { password: "test1234" },
      })
    return { ctx, page: await ctx.newPage() }
  }

  await section("L1 글 링크 한 꼴", async () => {
    const bad = []
    const looks = new Set()
    let total = 0
    for (const [user, paths] of [
      [null, ["/login", "/support", "/faq", "/products"]],
      ["acc-hanbit", ["/my/account", "/my/quotes/qt-06", "/my/orders"]],
    ]) {
      const s = await open(user)
      for (const path of paths) {
        await openPage(s.page, `${base}${path}`, { waitUntil: "load" })
        const got = await s.page
          .locator("[data-slot=text-link]")
          .evaluateAll((els) =>
            els.map((el) => {
              const cs = getComputedStyle(el)
              return {
                text: el.textContent.trim().slice(0, 20),
                size: cs.fontSize,
                weight: cs.fontWeight,
                line: cs.textDecorationLine,
                color: cs.color,
              }
            })
          )
        if (!got.length) bad.push(`${path} 글 링크 0개`)
        total += got.length
        for (const g of got) {
          looks.add(g.color)
          if (
            g.size !== "14px" ||
            g.weight !== "600" ||
            !/underline/.test(g.line)
          )
            bad.push(
              `${path} 「${g.text}」 ${g.size} · ${g.weight} · ${g.line}`
            )
        }
      }
      await s.ctx.close()
    }
    if (looks.size !== 1)
      bad.push(`색 ${looks.size}가지 ${[...looks].join(" / ")}`)
    if (bad.length) throw new Error(bad.slice(0, 8).join(" · "))
    return total
  })

  await section("L2 견적함으로 이동 — 단추 오른쪽 같은 줄", async () => {
    const bad = []
    for (const width of [1280, 320]) {
      const s = await open("acc-hanbit", width)
      await openPage(s.page, `${base}/my/quotes/qt-06`, { waitUntil: "load" })
      const row = s.page.locator("main [data-slot=quote-reject-actions]")
      const btn = row.locator("[data-slot=requote]")
      const link = row.locator("[data-slot=quote-basket-link]")
      await link.waitFor({ timeout: 8000 })
      const text = (await link.innerText()).trim()
      if (text !== ko.appMyQuotesIdPage.gyeonjeokhameuroIdong)
        bad.push(`${width} 글 「${text}」`)
      if ((await link.getAttribute("href")) !== "/quote-basket")
        bad.push(`${width} 주소 ${await link.getAttribute("href")}`)
      const b = await btn.boundingBox()
      const l = await link.boundingBox()
      const overflow = await s.page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth
      )
      await s.ctx.close()
      if (!b || !l) {
        bad.push(`${width} 단추 ${!!b} · 링크 ${!!l}`)
        continue
      }
      const sameRow =
        Math.abs(b.y + b.height / 2 - (l.y + l.height / 2)) <= 2 &&
        l.x >= b.x + b.width
      if (width === 1280 && !sameRow)
        bad.push(
          `1280 같은 줄 아님 — 단추 ${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}×${Math.round(b.height)} · 링크 ${Math.round(l.x)},${Math.round(l.y)}`
        )
      if (overflow) bad.push(`${width} 가로 넘침`)
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  // L3(7차 #3): 견적 상세 · 주문 상세 품목 이름 → /products/{productId}(API 줄의 productId) · 누르면 상세 · 인쇄에서는 글(둘레 글 색 · 밑줄 없음)
  await section("L3 품목 이름 → 상품 상세 · 인쇄", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    try {
      for (const [path, api] of [
        ["/my/quotes/qt-06", "/api/quotes/qt-06"],
        ["/my/orders/or-01", "/api/orders/or-01"],
      ]) {
        const want = (
          await (await s.ctx.request.get(`${base}${api}`)).json()
        ).lines.map((l) => `/products/${l.productId}`)
        await openPage(s.page, `${base}${path}`, { waitUntil: "load" })
        const links = s.page
          .locator("main [data-line-link]")
          .filter({ visible: true })
        const got = await links.evaluateAll((els) =>
          els.map((e) => e.getAttribute("href"))
        )
        if (got.join() !== want.join())
          bad.push(`${path} 링크 ${got.join()}(기대 ${want.join()})`)
        await s.page.emulateMedia({ media: "print" })
        const look = await links.first().evaluate((el) => {
          const cs = getComputedStyle(el)
          return {
            line: cs.textDecorationLine,
            same: cs.color === getComputedStyle(el.parentElement).color,
          }
        })
        await s.page.emulateMedia({ media: "screen" })
        if (look.line !== "none" || !look.same)
          bad.push(`${path} 인쇄 ${JSON.stringify(look)}`)
        await links.first().click()
        await s.page
          .waitForURL((u) => u.pathname === want[0], { timeout: 8000 })
          .catch(() =>
            bad.push(`${path} 눌러도 ${new URL(s.page.url()).pathname}`)
          )
      }
    } finally {
      await s.ctx.close()
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "글 링크 한 꼴(14px · 600 · 밑줄 · 한 색) · 견적함으로 이동(단추 오른쪽 같은 줄)"
}
