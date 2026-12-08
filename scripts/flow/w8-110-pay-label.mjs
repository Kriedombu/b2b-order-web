// 동작 시험 — 판단 가(2026-11-10 계약 1.10.0 결정 16 · 웹 · 어드민 판단 여섯): 무통장 주문의 awaiting_payment는 「입금 대기」,
// 카드는 「결제 대기」(어드민과 같은 말 — docs/용어-점검.md ③의 「결제 대기 하나로」 결정을 바꿈). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// P1 주문 내역(1280 표 · 390 줄): or-01(무통장) 칩 「입금 대기」 · or-03(카드) 칩 「결제 대기」 · 상태 거르기 링크(?status=awaiting_payment)는 「입금 · 결제 대기」
// P2 주문 상세: or-01 칩 「입금 대기」 · or-03 칩 「결제 대기」 · 이력 첫 줄도 결제 수단에 따라(or-04 무통장 「입금 대기」 · or-05 카드 「결제 대기」)
// P3 마이페이지 최근 주문: or-01 줄 「입금 대기」 · or-03 줄 「결제 대기」
// P4 홈 내 거래 칸(data-deal=awaitingPayment): 「입금 · 결제 대기」(두 수단을 함께 센다)
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "판단 가 — 무통장 「입금 대기」 · 카드 「결제 대기」"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (user, opts = {}) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
      ...opts,
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }
  const main = (page) => page.locator("main")
  const numberOf = async (ctx, id) =>
    (await (await ctx.request.get(`${base}/api/orders/${id}`)).json()).number

  await section("P1 주문 내역", async () => {
    const bad = []
    for (const width of [1280, 390]) {
      const s = await open("acc-hanbit", {
        viewport: { width, height: 900 },
      })
      await openPage(s.page, `${base}/my/orders`, { waitUntil: "load" })
      for (const [id, want] of [
        ["or-01", ko.componentsOrderFormat.ipgeumDaegi],
        ["or-03", ko.componentsOrderFormat.gyeoljeDaegi],
      ]) {
        const number = await numberOf(s.ctx, id)
        const row = main(s.page)
          .locator("tr, li")
          .filter({ hasText: number })
          .first()
        const label = (
          await row.locator("[data-mark=status-awaiting_payment]").innerText()
        ).trim()
        if (label !== want)
          bad.push(`${width} ${id} 칩 「${label}」(기대 ${want})`)
      }
      const link = main(s.page).locator(
        'nav a[href*="status=awaiting_payment"]'
      )
      const text = (await link.first().innerText()).trim()
      if (text !== ko.componentsHomeHomeSections.ipgeumGyeoljeDaegi)
        bad.push(`${width} 거르기 링크 「${text}」`)
      await s.ctx.close()
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("P2 주문 상세", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    for (const [id, want] of [
      ["or-01", ko.componentsOrderFormat.ipgeumDaegi],
      ["or-03", ko.componentsOrderFormat.gyeoljeDaegi],
    ]) {
      await openPage(s.page, `${base}/my/orders/${id}`, { waitUntil: "load" })
      const label = (
        await main(s.page)
          .locator("[data-mark=status-awaiting_payment]")
          .first()
          .innerText()
      ).trim()
      if (label !== want) bad.push(`${id} 칩 「${label}」(기대 ${want})`)
    }
    for (const [id, want] of [
      ["or-04", ko.componentsOrderFormat.ipgeumDaegi],
      ["or-05", ko.componentsOrderFormat.gyeoljeDaegi],
    ]) {
      await openPage(s.page, `${base}/my/orders/${id}`, { waitUntil: "load" })
      const first = (
        await main(s.page).locator("[data-slot=history] li").first().innerText()
      ).trim()
      if (!first.endsWith(want))
        bad.push(`${id} 이력 첫 줄 「${first}」(기대 …${want})`)
    }
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("P3 마이페이지 최근 주문", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/my`, { waitUntil: "load" })
    for (const [id, want] of [
      ["or-01", ko.componentsOrderFormat.ipgeumDaegi],
      ["or-03", ko.componentsOrderFormat.gyeoljeDaegi],
    ]) {
      const link = main(s.page).locator(`a[href="/my/orders/${id}"]`)
      if (!(await link.count())) continue // 최근 주문 줄 수 밖
      const t = await link.first().innerText()
      if (!t.includes(want))
        bad.push(`${id} 줄 「${t.replace(/\s+/g, " ")}」(기대 ${want})`)
      if (
        want === ko.componentsOrderFormat.ipgeumDaegi &&
        t.includes(ko.componentsOrderFormat.gyeoljeDaegi)
      )
        bad.push(`${id} 줄에 「결제 대기」`)
    }
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("P4 홈 내 거래 칸", async () => {
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/`, { waitUntil: "load" })
    const t = (
      await main(s.page).locator("[data-deal=awaitingPayment]").innerText()
    ).replace(/\s+/g, " ")
    await s.ctx.close()
    if (!t.includes(ko.componentsHomeHomeSections.ipgeumGyeoljeDaegi))
      throw new Error(`칸 글 「${t}」`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "P1 주문 내역 · P2 상세 · 이력 · P3 마이페이지 · P4 홈"
}
