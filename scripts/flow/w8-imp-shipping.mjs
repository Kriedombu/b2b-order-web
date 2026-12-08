// 동작 시험 — W8 개선 묶음 X-6 배송 현황 · 반품 불가(다-16 · 단골-04 · 단골-05 · 다-18). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 다-16 배송 현황 위 절에 출고 준비 주문(계약 status 값이 하나라 preparing · shipped 두 번 조회) ·
// 단골-04 반품 불가 품목이 든 출고 주문은 반품 기한 대신 「반품할 수 없는 주문」 ·
// 단골-05 반품 불가 상품(gl-0801)에 「반품 불가」 표시 — 목록 카드 · 장바구니 줄 · 주문서 줄 ·
// 다-18 FAQ 반품 답이 「출고일부터 7일」(「받은 날부터」 아님)
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"

export const name = "W8 개선 X-6 배송 현황 · 반품 불가"

const NR = "gl-0801"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (!(await logIn(ctx, base, "acc-hanbit")))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  const get = async (p) => (await ctx.request.get(base + p)).json()
  const post = (p, data) =>
    ctx.request.post(base + p, {
      data,
      headers: { "idempotency-key": crypto.randomUUID() },
    })

  await section("다-16 출고 준비 절 · 단골-04 반품 불가 주문", async () => {
    const preparing = (await get("/api/orders?status=preparing&size=48")).items
    const shipped = (await get("/api/orders?status=shipped&size=10")).items
    await openPage(page, `${base}/my/shipping`, { waitUntil: "load" })
    const prep = page.locator("[data-slot=preparing]")
    if (!preparing.length) failures.push("목에 출고 준비 주문이 없음")
    else if (!(await prep.count()))
      failures.push("배송 현황에 출고 준비 절 없음")
    else {
      const t = await prep.innerText()
      for (const o of preparing)
        if (!t.includes(o.number))
          failures.push(`출고 준비 절에 주문 ${o.number} 없음`)
      const order = await page.evaluate(() => {
        const a = document.querySelector("[data-slot=preparing]")
        const b = document.querySelector("[data-slot=shipments]")
        return a && b
          ? !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
          : null
      })
      if (order === false) failures.push("출고 준비 절이 출고 절 아래에 있음")
    }
    let found = false
    for (const o of shipped) {
      const d = await get(`/api/orders/${o.id}`)
      if (!d.lines.some((l) => !l.returnable)) continue
      found = true
      const row = page.locator(`[data-slot=shipments] [data-order="${o.id}"]`)
      const t = (await row.innerText()).replace(/\s+/g, " ")
      if (!t.includes("반품할 수 없는 주문") || t.includes("반품 신청"))
        failures.push(`반품 불가 주문 ${o.number} 줄 「${t.slice(0, 120)}」`)
    }
    if (!found) failures.push("목에 반품 불가 품목이 든 출고 주문이 없음")
  })

  await section("단골-05 목록 카드 · 장바구니 · 주문서 표시", async () => {
    const p = await get(`/api/products/${NR}`)
    if (p.returnable !== false) throw new Error(`${NR}이 반품 불가가 아님`)
    await openPage(page, `${base}/products?category=${p.categoryId}`, {
      waitUntil: "load",
    })
    const card = page
      .locator("[data-slot=product-card]")
      .filter({ has: page.locator(`a[href="/products/${NR}"]`) })
    if (!(await card.count())) failures.push(`목록에 ${NR} 카드 없음`)
    else if (
      !(await card.first().locator("[data-mark=non-returnable]").count())
    )
      failures.push("목록 카드에 반품 불가 표시 없음")
    for (const l of (await get("/api/cart")).lines)
      await post(`/api/cart/lines/${l.product.id}/remove`)
    const add = await post("/api/cart/lines", {
      lines: [{ productId: NR, quantity: Math.max(p.moq, p.step) }],
    })
    if (add.status() !== 200) throw new Error(`${NR} 담기 ${add.status()}`)
    for (const [path, sel] of [
      ["/cart", `[data-line="${NR}"]`],
      ["/checkout", `[data-slot=checkout-lines] [data-line="${NR}"]`],
    ]) {
      await openPage(page, base + path, { waitUntil: "load" })
      const row = page.locator(sel)
      if (!(await row.count())) failures.push(`${path}에 ${NR} 줄 없음`)
      else if (!(await row.locator("[data-mark=non-returnable]").count()))
        failures.push(`${path} 줄에 반품 불가 표시 없음`)
    }
  })

  await section("다-18 FAQ 반품 기한", async () => {
    const faqs = await get("/api/faqs")
    const items = Array.isArray(faqs) ? faqs : (faqs.items ?? [])
    const f = items.find((x) => /반품은 언제까지/.test(x.question))
    if (!f) throw new Error("반품 FAQ 없음")
    if (!f.answer.includes("출고일부터 7일") || f.answer.includes("받은 날"))
      failures.push(`반품 FAQ 「${f.answer}」(기대 「출고일부터 7일」)`)
  })

  await ctx.close()
  if (failures.length) throw new Error(failures.join(" / "))
  return "배송 현황 출고 준비 절 · 반품 불가 주문 · 반품 불가 표시 셋 · FAQ 반품 기한"
}
