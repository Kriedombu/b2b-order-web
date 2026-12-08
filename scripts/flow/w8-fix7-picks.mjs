// 동작 시험 — 6차 결과 고침 #23 담기 막대(6차 결과 고침 1절 23 · 2026-11-15). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// P1 장바구니 담기 일부 거절: 셋 고르고 둘을 판매 중지 → 「장바구니에 담기」 → 거절 줄마다 「제거」(접근 이름 『이름』 품목 제거) · 하나를 빼면 그 줄만 빠지고 다른 거절 줄은 남음
// P2 견적함 담기: 둘 고르고 하나를 판매 중지 → 「견적함에 담기」(통째로 409 · 줄 정보 없음) → 걸린 줄이 표시(그 품목만 · 사유 판매 중지) + 「견적함은 한 품목이라도…」 안내 ·
//    그 줄 「제거」 → 다시 「견적함에 담기」 → 담김(견적함 API에 남은 품목)
// P3 담기 전 확인(7차 #2): 막대가 고른 상품을 다시 읽어 판매 중지 · 재고 없음 · 최소 수량 위반을 담기 전에 · 「제거」 · 재고 적음 안내
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"
import { REJECTIONS } from "../../lib/api/messages.ts"

export const name =
  "6차 결과 고침 #23 담기 막대(거절 줄마다 제거 · 견적함 걸린 줄)"

const tx = ko.componentsProductCartPicker

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const staff = (ctx, data) =>
    ctx.request.post(`${base}/api/review/staff/products`, { data })
  const open = async () => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    if (!(await logIn(ctx, base, "acc-hanbit")))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    const page = await ctx.newPage()
    return { ctx, page }
  }
  const pickable = async (page, n) => {
    const out = []
    const cards = page.locator("[data-slot=qty-picker]")
    for (let i = 0; out.length < n && i < (await cards.count()); i++) {
      const c = cards.nth(i)
      const input = c.locator("input")
      if (await input.isDisabled()) continue
      const label = await c.locator("label").first().innerText()
      const rule = (await c.innerText()).match(/최소 (\d+)묶음/)
      const id = await c.evaluate((el) =>
        el
          .closest("li")
          ?.querySelector('a[href^="/products/"]')
          ?.getAttribute("href")
          ?.split("/")
          .pop()
      )
      out.push({
        id,
        name: label.match(/『(.+)』/)[1],
        moq: Number(rule[1]),
        input,
      })
    }
    return out
  }
  const pick = async (page, p) => {
    await p.input.focus()
    await p.input.press("ControlOrMeta+a")
    await page.keyboard.type(String(p.moq))
    await page.keyboard.press("Tab")
  }

  await section("P1 장바구니 담기 — 거절 줄마다 제거", async () => {
    const bad = []
    const s = await open()
    const off = []
    try {
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const ps = await pickable(s.page, 3)
      for (const p of ps) await pick(s.page, p)
      for (const p of ps.slice(1)) {
        await staff(s.ctx, { productId: p.id, discontinued: true })
        off.push(p.id)
      }
      const bar = s.page.locator("[data-slot=cart-bar]")
      await press(bar.locator("[data-slot=cart-submit]"))
      const list = bar.locator("[data-slot=cart-rejected]")
      await list.waitFor({ timeout: 8000 })
      const rows = await list.locator("li").count()
      if (rows !== 2) bad.push(`거절 줄 ${rows}(기대 2)`)
      const drops = list.locator("[data-slot=cart-rejected-drop]")
      if ((await drops.count()) !== 2)
        bad.push(`줄 제거 단추 ${await drops.count()}(기대 2)`)
      const target = list.getByRole("button", {
        name: tx.pummokJegeo(ps[1].name),
      })
      if (!(await target.count()))
        bad.push(`『${ps[1].name}』 품목 제거 단추 없음`)
      else {
        await press(target)
        await s.page.waitForTimeout(300)
        const left = await list.locator("li").count()
        const still = await list
          .locator(`li[data-rejected="${ps[2].id}"]`)
          .count()
        const picked = await bar.locator(`[data-pick="${ps[1].id}"]`).count()
        if (left !== 1 || !still || picked)
          bad.push(
            `제거 뒤 거절 줄 ${left} · 남은 줄 ${still} · 담을 목록에 ${picked}`
          )
      }
    } finally {
      for (const id of off)
        await staff(s.ctx, { productId: id, discontinued: false })
      await s.ctx.close()
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("P2 견적함 담기 — 걸린 줄 표시 · 제거 뒤 담김", async () => {
    const bad = []
    const s = await open()
    const off = []
    try {
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const ps = await pickable(s.page, 2)
      for (const p of ps) await pick(s.page, p)
      await staff(s.ctx, { productId: ps[1].id, discontinued: true })
      off.push(ps[1].id)
      const bar = s.page.locator("[data-slot=cart-bar]")
      await press(bar.locator("[data-slot=quote-submit]"))
      const list = bar.locator("[data-slot=cart-rejected]")
      await list.waitFor({ timeout: 8000 })
      const ids = await list
        .locator("li")
        .evaluateAll((els) => els.map((e) => e.getAttribute("data-rejected")))
      const text = (await list.innerText()).replace(/\s+/g, " ")
      if (ids.join() !== ps[1].id)
        bad.push(`걸린 줄 ${ids.join()}(기대 ${ps[1].id})`)
      if (!text.includes(REJECTIONS.cart.DISCONTINUED.title))
        bad.push(`사유 「${text}」`)
      const note = await bar.locator("[data-slot=quote-rejected-note]").count()
      if (!note) bad.push("견적함 통째 거절 안내 없음")
      await press(
        list.getByRole("button", { name: tx.pummokJegeo(ps[1].name) })
      )
      await press(bar.locator("[data-slot=quote-submit]"))
      await bar.waitFor({ state: "detached", timeout: 8000 }).catch(() => {})
      const basket = await (
        await s.ctx.request.get(`${base}/api/quote-basket`)
      ).json()
      const got = basket.lines.map((l) => l.product.id)
      if (!got.includes(ps[0].id) || got.includes(ps[1].id))
        bad.push(`견적함 ${got.join(",")}(기대 ${ps[0].id} · ${ps[1].id} 없음)`)
    } finally {
      for (const id of off)
        await staff(s.ctx, { productId: id, discontinued: false })
      await s.ctx.close()
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  // P3(7차 #2): 담기 전 확인 — 넷 고른 뒤 담당자 동작으로 판매 중지 · 재고 0 · 최소 수량 올림 · 재고 적음 → 목록을 다시 열면(막대가 다시 읽음)
  //   「담기 전에 확인할 품목이 3개 있습니다」 · 줄마다 까닭 · 재고 적음 줄은 「재고 적음 — 담을 때 재고를 확인합니다」 · 「제거」 → 그 줄이 담을 목록에서 빠짐
  await section("P3 담기 전 확인", async () => {
    const bad = []
    const s = await open()
    const undo = []
    try {
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const ps = await pickable(s.page, 4)
      for (const p of ps) await pick(s.page, p)
      const [a, b, c, d] = ps
      await staff(s.ctx, { productId: a.id, discontinued: true })
      undo.push({ productId: a.id, discontinued: false })
      const orig = async (id) =>
        await (await s.ctx.request.get(`${base}/api/products/${id}`)).json()
      const bInfo = await orig(b.id)
      await staff(s.ctx, { productId: b.id, stock: 0 })
      const cInfo = await orig(c.id)
      await staff(s.ctx, { productId: c.id, moq: c.moq * 10, step: cInfo.step })
      undo.push({ productId: c.id, moq: c.moq, step: cInfo.step })
      await staff(s.ctx, { productId: d.id, stock: d.moq })
      const dLevel = (await orig(d.id)).stock
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const alert = s.page.locator("[data-slot=cart-precheck]")
      await alert.waitFor({ timeout: 8000 })
      const ids = await alert
        .locator("li")
        .evaluateAll((els) =>
          els.map((e) => e.getAttribute("data-precheck")).sort()
        )
      const text = (await alert.innerText()).replace(/\s+/g, " ")
      const want = [a.id, b.id, c.id].sort()
      if (ids.join() !== want.join())
        bad.push(`걸린 줄 ${ids.join()}(기대 ${want.join()})`)
      for (const t of [
        REJECTIONS.cart.DISCONTINUED.title,
        tx.jaegoEopseumGyeonjeokham,
        REJECTIONS.cart.QTY_BELOW_MOQ.title,
        tx.damgiJeonHwakin(3),
      ])
        if (!text.includes(t)) bad.push(`글 없음 「${t}」`)
      if (dLevel === "low") {
        const low = await s.page
          .locator(`[data-pick="${d.id}"] [data-slot=pick-low]`)
          .count()
        if (!low) bad.push("재고 적음 안내 없음")
      }
      await press(alert.getByRole("button", { name: tx.pummokJegeo(a.name) }))
      await s.page
        .locator(`[data-precheck="${a.id}"]`)
        .waitFor({ state: "detached", timeout: 5000 })
      if (await s.page.locator(`[data-pick="${a.id}"]`).count())
        bad.push("제거한 줄이 담을 목록에 남음")
      // 재고 · 수량은 되돌림(재고는 목 데이터 값)
      undo.push({ productId: b.id, stock: bInfo.stock === "out" ? 0 : 500 })
      undo.push({ productId: d.id, stock: 500 })
    } finally {
      for (const u of undo) await staff(s.ctx, u)
      await s.ctx.close()
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "거절 줄마다 제거 · 견적함 걸린 줄 표시 · 제거 뒤 담김"
}
