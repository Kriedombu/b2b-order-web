// 동작 시험 — U04 장바구니(W1 단위 6 — 수량 바꾸기 · 빼기 · 견적 요청으로 명령 흐름). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 한빛의 목 장바구니(줄 알림 넷 — 그대로 · 가격 바뀜 · 재고 모자람 · 주문 불가)에서:
// 1. 줄 알림 · 합계 = API(GET /api/cart) · 가격 바뀜 줄에 담을 때 → 지금 가격 · 「주문서로」 막힘 + 「주문할 수 없는 줄 빼기」
// 2. 「주문할 수 없는 줄 빼기」 → 두 줄만 남고 「주문서로」가 /checkout 링크 · 머리글 장바구니 수 = API
// 3. 수량 + → API 수량 · 줄 합계 · 합계가 따라온다 / 재고를 1로 → + → 사유가 그 줄 밑에 · 수량은 서버 값 그대로
// 4. 끊김 → 「다시 시도」 → 같은 Idempotency-Key · 수량은 한 단위만(브라우저 점검 11)
// 5. 「견적 요청으로」 → 견적함에 복사 · 장바구니는 그대로(사용자 결정 2026-10-24)
// 6. 다온: 빈 장바구니 · 담은 뒤 견적 단추 대신 안내 / 손님: 로그인 안내 / 승인 대기: 가입 상태 안내
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "U04 장바구니(명령 흐름)"

async function open(browser, base, user) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (user && !(await logIn(ctx, base, user)))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  return { ctx, page: await ctx.newPage() }
}
const won = (s) => Number(s.replace(/[^\d]/g, ""))
const BOX3 = "『택배 박스 3호』 수량 늘리기"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const { ctx, page } = await open(browser, base, "acc-hanbit")
  const api = async () => (await ctx.request.get(`${base}/api/cart`)).json()
  const qtyOf = async (id) =>
    (await api()).lines.find((l) => l.product.id === id)?.quantity
  const total = async () =>
    won(await page.locator("[data-slot=cart-total]").innerText())
  const waitQty = async (id, n) => {
    for (let i = 0; i < 40 && (await qtyOf(id)) !== n; i++)
      await page.waitForTimeout(100)
  }

  await section("1. 줄 알림 · 합계", async () => {
    await openPage(page, `${base}/cart`, { waitUntil: "load" })
    const a = await api()
    const n = (
      await page
        .locator("[data-line]")
        .evaluateAll((ls) =>
          ls.map((l) => `${l.dataset.line}:${l.dataset.notice}`)
        )
    ).join(",")
    const changed = await page
      .locator('[data-line="cs-0402"] [data-slot=line-notice]')
      .innerText()
    const blockedBtn = await page.locator("[data-slot=remove-blocked]").count()
    const asLink = await page.locator("a[data-slot=to-checkout]").count()
    if (
      n !==
        "bx-0103:none,cs-0402:price_changed,ml-0310:stock_short,tp-0299:unavailable" ||
      (await total()) !== a.totals.total ||
      !changed.includes("19,800원") ||
      !changed.includes("19,425원") ||
      !blockedBtn ||
      asLink
    )
      failures.push(
        `처음: ${n} · 합계 ${await total()}(API ${a.totals.total}) · 가격 바뀜 「${changed}」 · 빼기 단추 ${blockedBtn} · 주문서로 링크 ${asLink}(막혀야 0)`
      )
  })

  await section("2. 주문할 수 없는 줄 빼기", async () => {
    await press(page.locator("[data-slot=remove-blocked]"))
    await page
      .locator('[data-line="tp-0299"]')
      .waitFor({ state: "detached", timeout: 8000 })
    const a = await api()
    await page
      .locator('header a[href="/cart"]')
      .filter({ hasText: `장바구니 ${a.lines.length}개` })
      .waitFor({ timeout: 8000 })
      .catch(() => {})
    const href = await page
      .locator("a[data-slot=to-checkout]")
      .getAttribute("href")
    const header = await page.locator('header a[href="/cart"]').innerText()
    if (
      a.lines.length !== 2 ||
      href !== "/checkout" ||
      !header.includes(`장바구니 ${a.lines.length}개`)
    )
      failures.push(
        `빼기 뒤: API 줄 ${a.lines.length}(기대 2) · 주문서로 ${href} · 머리글 「${header.trim()}」`
      )
  })

  await section("3. 수량 바꾸기 · 거절", async () => {
    await press(page.getByRole("button", { name: BOX3 }))
    await waitQty("bx-0103", 5)
    await page.waitForTimeout(300)
    const a = await api()
    const line = a.lines.find((l) => l.product.id === "bx-0103")
    const lineTotal = won(
      await page
        .locator('[data-line="bx-0103"] [data-slot=line-total]')
        .innerText()
    )
    if (
      line?.quantity !== 5 ||
      lineTotal !== line.lineTotal ||
      (await total()) !== a.totals.total
    )
      failures.push(
        `수량 +: API ${line?.quantity}(기대 5) · 줄 합계 ${lineTotal}/${line?.lineTotal} · 합계 ${await total()}/${a.totals.total}`
      )

    await ctx.request.post(`${base}/api/review/staff/products`, {
      data: { productId: "bx-0103", stock: 1 },
    })
    await press(page.getByRole("button", { name: BOX3 }))
    const err = page.locator('[data-line="bx-0103"] [data-slot=line-error]')
    await err.waitFor({ timeout: 8000 })
    const text = await err.innerText()
    const after = await qtyOf("bx-0103")
    if (!text.includes(ko.componentsProductsFilterPanel.jaego) || after !== 5)
      failures.push(`재고 거절: 「${text}」 · 수량 ${after}(5 그대로)`)
    await ctx.request.post(`${base}/api/review/staff/products`, {
      data: { productId: "bx-0103", stock: 260 },
    })
  })

  await section("4. 끊김 → 같은 키", async () => {
    await page.reload({ waitUntil: "load" })
    const before = await qtyOf("bx-0103")
    const keys = []
    let first = true
    let firstStatus = 0
    await page.route("**/api/cart/lines/bx-0103/quantity", async (route) => {
      keys.push(route.request().headers()["idempotency-key"])
      if (!first) return route.continue()
      first = false
      firstStatus = (await route.fetch()).status()
      await route.abort("connectionreset")
    })
    await press(page.getByRole("button", { name: BOX3 }))
    const retry = page
      .locator('[data-line="bx-0103"]')
      .getByRole("button", { name: ko.common.dasiSido })
    await retry.waitFor({ timeout: 8000 })
    await press(retry)
    await retry.waitFor({ state: "detached", timeout: 8000 })
    await page.unroute("**/api/cart/lines/bx-0103/quantity")
    const after = await qtyOf("bx-0103")
    if (
      firstStatus !== 200 ||
      keys.length !== 2 ||
      keys[0] !== keys[1] ||
      after !== before + 1
    )
      failures.push(
        `끊김 → 다시 시도: 첫 응답 ${firstStatus} · 키 ${keys.join(" / ")} · 수량 ${before} → ${after}(+1 한 번만 · 같은 키)`
      )
  })

  await section("5. 견적 요청으로", async () => {
    const cartBefore = await api()
    await press(page.locator("[data-slot=to-quote]"))
    await page
      .getByText("견적함에 담았습니다")
      .first()
      .waitFor({ timeout: 8000 })
    const basket = await (
      await ctx.request.get(`${base}/api/quote-basket`)
    ).json()
    // 복사라면 시간이 지나도 장바구니가 그대로다 — 뒤늦은 빼기까지 잡게 잠시 기다린 뒤 새로고침한 화면 · API로 본다
    await page.waitForTimeout(2500)
    await page.reload({ waitUntil: "load" })
    const shown = await page.locator("[data-line]").count()
    const cartAfter = await api()
    const copied = cartBefore.lines.every((l) =>
      basket.lines.some((b) => b.product.id === l.product.id)
    )
    if (
      !copied ||
      cartAfter.lines.length !== cartBefore.lines.length ||
      shown !== cartBefore.lines.length
    )
      failures.push(
        `견적 요청으로: 견적함에 복사 ${copied} · 장바구니 줄 ${cartBefore.lines.length} → API ${cartAfter.lines.length} · 화면 ${shown}(그대로)`
      )
  })
  await ctx.close()

  await section("6. 다온 · 손님 · 승인 대기", async () => {
    const seen = []
    for (const [user, sel] of [
      ["acc-dawon", "main >> text=장바구니가 비었습니다"],
      // 로그인 뒤 장바구니로 돌아온다(검수 2-3)
      [null, 'main a[href="/login?next=%2Fcart"]'],
      ["acc-saebom", 'main a[href="/my/status"]'],
    ]) {
      const { ctx: c, page: p } = await open(browser, base, user)
      await openPage(p, `${base}/cart`, { waitUntil: "load" })
      seen.push(await p.locator(sel).count())
      await c.close()
    }
    // 다온은 빈 장바구니라 견적 안내 자리가 없다 — 담고 다시 본다
    const { ctx: c, page: p } = await open(browser, base, "acc-dawon")
    await c.request.post(`${base}/api/cart/lines`, {
      data: { lines: [{ productId: "bx-0101", quantity: 2 }] },
    })
    await openPage(p, `${base}/cart`, { waitUntil: "load" })
    const note = await p.locator("[data-slot=quote-not-allowed]").count()
    const btn = await p.locator("[data-slot=to-quote]").count()
    await c.close()
    if (seen.some((n) => n < 1) || note !== 1 || btn)
      failures.push(
        `다온 빈 장바구니 · 손님 로그인 · 승인 대기 상태: ${seen.join(" · ")}(각 ≥1) · 다온 견적 안내 ${note} · 단추 ${btn}`
      )
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "줄 알림 넷 · 합계 · 주문할 수 없는 줄 빼기 · 수량 · 거절 · 같은 키 · 견적 요청으로(복사) · 다온 · 손님 · 승인 대기"
}
