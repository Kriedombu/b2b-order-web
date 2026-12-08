// 동작 시험 — 1.11.0 바 ③ 담기 막대 금액(계약 1.11.0 변경안 1절 — 계약 변경 없음 · 목록 응답 price.packPrice). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// P1 거래처(1280 · 360): 카드 둘에 수량 → 막대 줄마다 금액(묶음 공급가 × 묶음 수 — API 그대로) · 합계(부가세 별도) = 줄 금액 합 · 안내 「장바구니에서 현재 가격으로 다시 계산합니다.」
// P2 가격을 모르는 줄(1.11.0 전에 담아 둔 목록 — 저장값에 packPrice 없음)이 있으면 합계를 숨기고 안내만 · 그 상품이 목록에 다시 보이면 가격이 채워져 합계가 돌아온다
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "1.11.0 담기 막대 금액"

const PATH = "/products?category=box"
const tx = ko.componentsProductCartPicker
const won = (n) => `${n.toLocaleString("ko-KR")}원`
const plus = (page, name) =>
  page.getByRole("button", { name: `『${name}』 수량 늘리기` })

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
    const items = (
      await (
        await ctx.request.get(`${base}/api/products?category=box&size=12`)
      ).json()
    ).items.filter((p) => p.stock !== "out" && p.price)
    const [a, b] = items
    const page = await ctx.newPage()
    await openPage(page, base + PATH, { waitUntil: "load" })
    await page.evaluate(() => {
      for (const k of Object.keys(localStorage))
        if (k.startsWith("b2b-picks:")) localStorage.removeItem(k)
    })
    await page.reload({ waitUntil: "load" })
    await press(plus(page, a.name))
    await press(plus(page, b.name))
    await press(plus(page, b.name))
    const bar = page.locator("[data-slot=cart-bar-list]")
    await bar.waitFor({ timeout: 8000 })
    const want = [
      [a, a.moq],
      [b, b.moq + b.step],
    ]
    let sum = 0
    for (const [p, q] of want) {
      const amt = page.locator(`[data-pick="${p.id}"] [data-slot=pick-amount]`)
      const t = (await amt.count()) ? (await amt.innerText()).trim() : "없음"
      if (t !== won(p.price.packPrice * q))
        bad.push(`${p.id} 금액 「${t}」(기대 ${won(p.price.packPrice * q)})`)
      sum += p.price.packPrice * q
    }
    const total = page.locator("[data-slot=cart-bar-amount]")
    const tt = (await total.count()) ? (await total.innerText()).trim() : "없음"
    if (tt !== won(sum)) bad.push(`합계 「${tt}」(기대 ${won(sum)})`)
    const line = (
      await page.locator("[data-slot=cart-bar-total]").innerText()
    ).replace(/\s+/g, " ")
    if (
      !line.includes(tx.bugaseByeoldo) ||
      !line.includes(tx.jangbaguniesoHyeonjaeGagyeok)
    )
      bad.push(`합계 줄 「${line}」`)
    if (width === 1280) {
      // P2 — 저장값에서 가격을 지워 옛 목록을 흉내 → 합계 숨김 · 목록에 다시 보이면 가격이 채워짐
      await page.evaluate(() => {
        const k = Object.keys(localStorage).find((x) =>
          x.startsWith("b2b-picks:")
        )
        const rows = JSON.parse(localStorage.getItem(k))
        for (const r of rows) delete r[1].packPrice
        localStorage.setItem(k, JSON.stringify(rows))
      })
      await openPage(page, `${base}/products?category=tape`, {
        waitUntil: "load",
      })
      await page
        .locator("[data-slot=cart-bar-total]")
        .waitFor({ timeout: 8000 })
      if (await page.locator("[data-slot=cart-bar-amount]").count())
        bad.push("가격 모르는 줄이 있는데 합계가 보임")
      await openPage(page, base + PATH, { waitUntil: "load" })
      await page
        .locator("[data-slot=cart-bar-amount]")
        .waitFor({ timeout: 8000 })
        .catch(() => bad.push("목록에 다시 보인 뒤에도 합계가 없음"))
    }
    await ctx.close()
    if (bad.length) failures.push(`${width}: ${bad.join(" · ")}`)
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return "P1 줄 금액 · 합계 · 안내 · P2 옛 목록"
}
