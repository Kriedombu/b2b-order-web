// 동작 시험 — U06 주문서 · U07 결제 · 주문 완료(W1 단위 7 — 주문서 제출 · 카드 결제 명령 흐름). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 한빛(A 등급 — 무통장 · 카드)의 목 장바구니는 주문할 수 없는 줄이 둘(재고 모자람 · 판매 중지)이다:
// 1. 막힘: 「주문하기」가 막히고 안내 · 배송지 처음 값 = 지난 주문의 배송지(API) · 금액 = API
// 2. 칸 검사: 우편번호를 비우고 동의 없이 → 칸 사유 · 주문 안 생김 · 초점이 우편번호로
// 3. 가격 바뀜(A7): 연 뒤 공급가를 바꾸고 제출 → 막고 「○원 → ○원」 · 주문 안 생김 → 새 금액으로 다시 → 무통장 완료(계좌 · 금액 · 기한) · 머리글 장바구니 수 없음
// 4. 두 번 누르기 → 주문 하나 · 끊김 → 「다시 시도」 → 같은 Idempotency-Key · 주문 하나(브라우저 점검 6 · 11)
// 5. 카드: 결제 창 → 실패 → 완료 화면에 사유 + 다시 결제 → 결제 창 → 성공 → 결제 완료(A39)
// 6. 재고 거절(A27): 연 뒤 재고 0 → 사유 + 걸린 상품 + 장바구니 링크 · 주문 안 생김
// 6-1. 줄 바뀜(B03 · 계약 1.7.0 LINES_CHANGED): 연 뒤 다른 창에서 수량을 바꾸고 제출 → 막고 「주문 내용이 바뀌었어요」 + 바뀐 품목 이름 · 주문 안 생김 → 새 줄로 다시 → 완료
// 6-3. 서버 오류 글(D13 · 계약 1.7.0 ServerError): 500 problem+json INTERNAL → 서버 글 · problem이 아닌 502(HTML) → 같은 서버 오류 글(「연결이 끊겼어요」 아님) · 끊김 → 끊김 글 — 셋 모두 「다시 시도」 · 주문 안 생김
// 6-4. 견적 주문서 수량 규칙(계약 1.8.0 B05 · Q33 — 전에는 B15 견적 기준 거절 글): 연 뒤 MOQ가 올라가도 견적 수량 그대로 주문된다 → 주문 완료 · 줄 수량 = 견적 수량
// 6-2. 견적 단가 맞바꿈(B02): 견적 주문서를 연 뒤 담당자가 합계가 같게 단가 둘을 맞바꿔 다시 보냄 → 막고 「금액은 그대로 · 단가가 바뀐 품목」 두 이름 · 주문 안 생김
// 7. 화면이 붙기 전에 적은 글이 남는다(브라우저 점검 14)
// 8. 다온(C 등급): 카드 막힘 + 이유 · 손님 · 승인 대기 안내
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { clearField } from "../lib/postcode.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "U06 주문서 · U07 결제(명령 흐름)"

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
  const { ctx, page } = await open(browser, base, "acc-hanbit")
  const get = async (path) => (await ctx.request.get(base + path)).json()
  const post = (path, data) => ctx.request.post(base + path, { data })
  const orderCount = async () => (await get("/api/orders?size=48")).total
  const placeBtn = page.locator("[data-slot=place-order]")
  // 폼 초안(W8 개선 D22 — 적던 칸은 새로 열어도 남는다)을 지우고 연다 — 절마다 서버가 준 처음 값에서(2절이 비운 우편번호가 다음 절로 넘어가지 않게)
  const forgetDrafts = () =>
    page.url().startsWith(base)
      ? page.evaluate(() => {
          for (const k of Object.keys(localStorage))
            if (k.startsWith("b2b-draft:")) localStorage.removeItem(k)
        })
      : null
  const openCheckout = async () => {
    await forgetDrafts()
    await openPage(page, `${base}/checkout`, { waitUntil: "load" })
    await page.locator("[data-slot=place-order]:not([disabled])").waitFor({
      timeout: 8000,
    })
  }
  const agree = () => press(page.locator("[data-slot=agree]"))
  const fillCart = (lines) => post("/api/cart/lines", { lines })

  await section("1. 막힘 · 처음 값", async () => {
    await openPage(page, `${base}/checkout`, { waitUntil: "load" })
    const blocked = await page.locator("[data-slot=checkout-blocked]").count()
    const off = await placeBtn.isDisabled()
    const recent = (await get("/api/orders?size=1")).items[0]
    const last = (await get(`/api/orders/${recent.id}`)).shipping
    const receiver = await page.locator("input[name=receiver]").inputValue()
    const zip = await page.locator("input[name=zip]").inputValue()
    const cart = await get("/api/cart")
    const total = won(
      await page.locator("[data-slot=checkout-total]").innerText()
    )
    if (
      !blocked ||
      !off ||
      receiver !== last.receiver ||
      zip !== last.zip ||
      total !== cart.totals.total
    )
      failures.push(
        `막힘 안내 ${blocked} · 단추 막힘 ${off} · 받는 분 「${receiver}」/「${last.receiver}」 · 우편번호 ${zip}/${last.zip} · 금액 ${total}/${cart.totals.total}`
      )
  })

  for (const id of STUCK) await post(`/api/cart/lines/${id}/remove`)

  await section("2. 칸 검사", async () => {
    const before = await orderCount()
    await openCheckout()
    await clearField(page.locator("input[name=zip]")) // 읽기 전용(6차 고침 17)
    await press(placeBtn)
    const zipErr = await page
      .locator(
        "[data-slot=textfield]:has(input[name=zip]) [data-slot=field-error]"
      )
      .or(page.getByText("「우편번호 찾기」로 우편번호를 넣어 주십시오"))
      .count()
    const agreeErr = await page
      .getByText(ko.componentsCheckoutCheckoutForm.jumunNaeyongeulHwakinhago)
      .count()
    const focused = await page.evaluate(
      () => document.activeElement?.getAttribute("name") ?? ""
    )
    await page.waitForTimeout(300)
    const after = await orderCount()
    if (!zipErr || !agreeErr || focused !== "zip" || after !== before)
      failures.push(
        `칸 사유: 우편번호 ${zipErr} · 동의 ${agreeErr} · 초점 「${focused}」(zip) · 주문 ${before} → ${after}(그대로)`
      )
  })

  await section("3. 가격 바뀜 → 다시 확인 → 무통장 완료", async () => {
    const before = await orderCount()
    await openCheckout()
    const shown = won(
      await page.locator("[data-slot=checkout-total]").innerText()
    )
    await post("/api/review/staff/prices", {
      productId: "bx-0103",
      accountId: "acc-hanbit",
      contractPrice: 30000,
    })
    await agree()
    await press(placeBtn)
    const alert = page.locator("[data-slot=price-changed]")
    await alert.waitFor({ timeout: 8000 })
    const text = await alert.innerText()
    const cart = await get("/api/cart")
    const stopped = (await orderCount()) === before
    // 새 금액이 화면에 온 뒤 다시 누른다
    await page
      .locator("[data-slot=checkout-total]")
      .filter({ hasText: cart.totals.total.toLocaleString("ko-KR") })
      .waitFor({ timeout: 8000 })
    if (
      !text.includes(shown.toLocaleString("ko-KR")) ||
      !text.includes(cart.totals.total.toLocaleString("ko-KR")) ||
      !stopped
    )
      failures.push(
        `가격 바뀜: 「${text.replace(/\s+/g, " ")}」(${shown} → ${cart.totals.total}) · 주문 멈춤 ${stopped}`
      )
    await press(placeBtn)
    await page.waitForURL(/\/orders\/[^/]+\/complete$/, { timeout: 8000 })
    const id = page.url().split("/").at(-2)
    const order = await get(`/api/orders/${id}`)
    await page
      .locator('header a[href="/cart"]')
      .filter({ hasNotText: /\d+개/ })
      .waitFor({ timeout: 8000 })
      .catch(() => {})
    const header = await page.locator('header a[href="/cart"]').innerText()
    const amount = won(
      await page.locator("[data-slot=deposit-amount]").innerText()
    )
    const account = await page
      .locator("[data-slot=deposit-account]")
      .innerText()
    const deadline = await page
      .locator("[data-slot=deposit-deadline]")
      .innerText()
    const emptied = (await get("/api/cart")).lines.length
    if (
      order.total !== cart.totals.total ||
      amount !== order.total ||
      !account.includes(order.payment.depositTo.number) ||
      !deadline.includes("24:00") ||
      emptied !== 0 ||
      /\d+개/.test(header)
    )
      failures.push(
        `무통장 완료: 주문 금액 ${order.total}(${cart.totals.total}) · 화면 ${amount} · 계좌 「${account.replace(/\s+/g, " ")}」 · 기한 「${deadline}」 · 장바구니 ${emptied}줄 · 머리글 「${header.trim()}」`
      )
  })

  await section("4. 두 번 누르기 · 끊김 → 같은 키", async () => {
    await fillCart([{ productId: "bx-0101", quantity: 2 }])
    let before = await orderCount()
    await openCheckout()
    await agree()
    await placeBtn.dblclick()
    const moved = await page
      .waitForURL(/\/complete$/, { timeout: 8000 })
      .then(() => true)
      .catch(() => false)
    await page.waitForTimeout(300)
    const once = await orderCount()
    if (once !== before + 1 || !moved)
      failures.push(
        `두 번 누르기: 주문 ${before} → ${once}(+1 한 번만) · 주문 완료로 옮김 ${moved}`
      )

    await fillCart([{ productId: "bx-0101", quantity: 2 }])
    before = await orderCount()
    await openCheckout()
    await agree()
    const keys = []
    let first = true
    let firstStatus = 0
    await page.route("**/api/orders", async (route) => {
      if (route.request().method() !== "POST") return route.continue()
      keys.push(route.request().headers()["idempotency-key"])
      if (!first) return route.continue()
      first = false
      firstStatus = (await route.fetch()).status()
      await route.abort("connectionreset")
    })
    await press(placeBtn)
    const retry = page.getByRole("button", { name: ko.common.dasiSido })
    await retry.waitFor({ timeout: 8000 })
    await press(retry)
    await page.waitForURL(/\/complete$/, { timeout: 8000 }).catch(() => {}) // 옮기지 못해도 아래 키 · 주문 수로 판정한다
    await page.unroute("**/api/orders")
    const after = await orderCount()
    if (
      firstStatus !== 201 ||
      keys.length !== 2 ||
      keys[0] !== keys[1] ||
      after !== before + 1
    )
      failures.push(
        `끊김 → 다시 시도: 첫 응답 ${firstStatus} · 키 ${keys.join(" / ")} · 주문 ${before} → ${after}(+1 · 같은 키)`
      )
  })

  await section("5. 카드 — 실패 → 다시 결제 → 성공", async () => {
    await fillCart([{ productId: "bx-0101", quantity: 2 }])
    await openCheckout()
    await press(page.locator("[data-pay=card]"))
    await agree()
    await press(placeBtn)
    await page.waitForURL(/\/checkout\/pay\/[^/]+$/, { timeout: 8000 })
    const id = page.url().split("/").at(-1)
    await press(page.locator("[data-pay-result=fail]"))
    await page.waitForURL(/\/complete$/, { timeout: 8000 })
    const failed = await get(`/api/orders/${id}`)
    const reason = await page
      .locator("[data-slot=card-pending]")
      .getByText(ko.componentsOrdersPaymentBox.gyeoljegaDoejiAnatseupnida)
      .count()
    await press(page.locator("[data-slot=pay-card]"))
    await page.waitForURL(/\/checkout\/pay\/[^/]+$/, { timeout: 8000 })
    await press(page.locator("[data-pay-result=success]"))
    await page.waitForURL(/\/complete$/, { timeout: 8000 })
    const title = await page.locator("[data-slot=done-title]").innerText()
    const paid = await get(`/api/orders/${id}`)
    if (
      failed.status !== "awaiting_payment" ||
      failed.payment.status !== "failed" ||
      !reason ||
      paid.payment.status !== "paid" ||
      paid.status !== "paid" ||
      !title.includes("결제가 끝났습니다")
    )
      failures.push(
        `카드: 실패 뒤 ${failed.status}/${failed.payment.status} · 사유 ${reason} → 성공 뒤 ${paid.status}/${paid.payment.status} · 제목 「${title}」`
      )
  })

  await section("6. 재고 거절", async () => {
    await fillCart([{ productId: "bx-0210", quantity: 5 }])
    const before = await orderCount()
    await openCheckout()
    await post("/api/review/staff/products", { productId: "bx-0210", stock: 0 })
    await agree()
    await press(placeBtn)
    const alert = page.locator("[data-slot=order-rejected]")
    await alert.waitFor({ timeout: 8000 })
    const text = await alert.innerText()
    const link = await alert.locator('a[href="/cart"]').count()
    const after = await orderCount()
    if (
      !text.includes(ko.componentsProductsFilterPanel.jaego) ||
      !text.includes("박스") ||
      !link ||
      after !== before
    )
      failures.push(
        `재고 거절: 「${text.replace(/\s+/g, " ")}」 · 장바구니 링크 ${link} · 주문 ${before} → ${after}(그대로)`
      )
    await post("/api/review/staff/products", {
      productId: "bx-0210",
      stock: 500,
    })
  })

  await section("6-1. 줄 바뀜(다른 창에서 수량)", async () => {
    await fillCart([{ productId: "bx-0101", quantity: 2 }])
    const name = (await get("/api/cart")).lines.find(
      (l) => l.product.id === "bx-0101"
    ).product.name
    const before = await orderCount()
    await openCheckout()
    // 다른 창 — 같은 세션으로 수량을 바꾼다
    await post("/api/cart/lines/bx-0101/quantity", { quantity: 4 })
    await agree()
    await press(placeBtn)
    const alert = page.locator("[data-slot=lines-changed]")
    await alert.waitFor({ timeout: 8000 })
    const text = await alert.innerText()
    const stopped = (await orderCount()) === before
    const cart = await get("/api/cart")
    await page
      .locator("[data-slot=checkout-total]")
      .filter({ hasText: cart.totals.total.toLocaleString("ko-KR") })
      .waitFor({ timeout: 8000 })
    if (
      !text.includes("주문 내용이 바뀌었습니다") ||
      !text.includes(name) ||
      !stopped
    )
      failures.push(
        `줄 바뀜: 「${text.replace(/\s+/g, " ")}」(품목 「${name}」) · 주문 멈춤 ${stopped}`
      )
    await press(placeBtn)
    await page.waitForURL(/\/orders\/[^/]+\/complete$/, { timeout: 8000 })
    const id = page.url().split("/").at(-2)
    const order = await get(`/api/orders/${id}`)
    const line = order.lines.find((l) => l.productId === "bx-0101")
    // 7절은 장바구니에 줄이 있어야 주문서 칸이 그려진다 — 6절이 남긴 줄을 되돌린다
    await fillCart([{ productId: "bx-0210", quantity: 5 }])
    if (line?.quantity !== 4)
      failures.push(
        `줄 바뀜 뒤 다시 주문: bx-0101 ${line?.quantity}묶음(4여야)`
      )
  })

  await section("6-2. 견적 단가 맞바꿈(합계 같음)", async () => {
    const q = await get("/api/quotes/qt-02")
    const before = await orderCount()
    await openPage(page, `${base}/checkout?quote=qt-02`, { waitUntil: "load" })
    await page.locator("[data-slot=place-order]:not([disabled])").waitFor({
      timeout: 8000,
    })
    // 첫 줄 +둘째 수량 · 둘째 줄 -첫 수량 → 소계 그대로(B02)
    const [a, b] = q.lines
    await post("/api/review/staff/quotes/qt-02/offer", {
      lines: [
        {
          productId: a.productId,
          quotedPackPrice: a.quotedPackPrice + b.quantity,
        },
        {
          productId: b.productId,
          quotedPackPrice: b.quotedPackPrice - a.quantity,
        },
      ],
      validUntil: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    })
    const after = await get("/api/quotes/qt-02")
    await agree()
    await press(placeBtn)
    const alert = page.locator("[data-slot=price-changed]")
    await alert.waitFor({ timeout: 8000 })
    const text = await alert.innerText()
    const stopped = (await orderCount()) === before
    if (
      after.totals.total !== q.totals.total ||
      !text.includes("그대로") ||
      !text.includes(a.name) ||
      !text.includes(b.name) ||
      !stopped
    )
      failures.push(
        `견적 단가 맞바꿈: 합계 ${q.totals.total} → ${after.totals.total} · 「${text.replace(/\s+/g, " ")}」 · 주문 멈춤 ${stopped}`
      )
  })
  await section("6-4. 견적 뒤 MOQ가 올라도 견적 수량 그대로 주문", async () => {
    const q = await get("/api/quotes/qt-02")
    const [a] = q.lines
    const p = await get(`/api/products/${a.productId}`)
    await openPage(page, `${base}/checkout?quote=qt-02`, { waitUntil: "load" })
    await page.locator("[data-slot=place-order]:not([disabled])").waitFor({
      timeout: 8000,
    })
    // 견적 수량보다 큰 MOQ(주문 단위 배수)
    const moq = (Math.floor(a.quantity / p.step) + 1) * p.step
    await post("/api/review/staff/products", { productId: a.productId, moq })
    await agree()
    await press(placeBtn)
    const done = await page
      .waitForURL(/\/orders\/[^/]+\/complete$/, { timeout: 8000 })
      .then(() => true)
      .catch(() => false)
    const id = done ? page.url().split("/").at(-2) : null
    const line = id
      ? (await get(`/api/orders/${id}`)).lines.find(
          (l) => l.productId === a.productId
        )
      : null
    const shown = done
      ? ""
      : await page
          .locator("[data-slot=order-rejected]")
          .innerText()
          .catch(() => "")
    await post("/api/review/staff/products", {
      productId: a.productId,
      moq: p.moq,
    })
    if (!done || line?.quantity !== a.quantity)
      failures.push(
        `견적 뒤 MOQ ${moq}: 주문 완료 ${done} · 줄 수량 ${line?.quantity}(견적 ${a.quantity}) · 「${shown.replace(/\s+/g, " ")}」`
      )
  })

  await section("6-3. 서버 오류 · 끊김 글", async () => {
    // 장바구니는 6-1 끝에 되돌린 bx-0210 5묶음(주문 가능)
    const before = await orderCount()
    await openCheckout()
    await agree()
    const INTERNAL = {
      type: "/problems/internal",
      title: "일시적인 오류가 생겼습니다",
      status: 500,
      code: "INTERNAL",
      detail:
        "서버에서 요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주십시오.",
    }
    const cases = [
      [
        "500 problem+json INTERNAL",
        (route) =>
          route.fulfill({
            status: 500,
            contentType: "application/problem+json",
            body: JSON.stringify(INTERNAL),
          }),
        "일시적인 오류가 생겼습니다",
      ],
      [
        "502 HTML(앞단)",
        (route) =>
          route.fulfill({
            status: 502,
            contentType: "text/html",
            body: "<html><body>Bad Gateway</body></html>",
          }),
        "일시적인 오류가 생겼습니다",
      ],
      ["끊김", (route) => route.abort("connectionreset"), "연결이 끊겼습니다"],
    ]
    const alert = page.locator("[data-slot=order-rejected]")
    const retry = page.getByRole("button", { name: ko.common.dasiSido })
    for (const [label, answer, want] of cases) {
      await page.route("**/api/orders", (route) =>
        route.request().method() === "POST" ? answer(route) : route.continue()
      )
      await press((await retry.count()) ? retry : placeBtn)
      await alert
        .filter({ hasText: want })
        .waitFor({ timeout: 8000 })
        .catch(() => {})
      const text = await alert.innerText().catch(() => "")
      const again = await retry.count()
      await page.unroute("**/api/orders")
      if (
        !text.includes(want) ||
        !again ||
        (want !== "연결이 끊겼습니다" && text.includes("연결이 끊겼"))
      )
        failures.push(
          `서버 오류 글 ${label}: 「${text.replace(/\s+/g, " ")}」(「${want}」여야) · 다시 시도 ${again}`
        )
    }
    if ((await orderCount()) !== before)
      failures.push(
        `서버 오류 글: 주문이 생겼다(${before} → ${await orderCount()})`
      )
  })
  await ctx.close()

  await section("7. 화면이 붙기 전에 적은 글", async () => {
    const { ctx: c, page: p } = await open(browser, base, "acc-hanbit")
    for (const id of STUCK)
      await c.request.post(`${base}/api/cart/lines/${id}/remove`)
    let release
    const gate = new Promise((r) => (release = r))
    await p.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
      await gate
      await route.continue()
    })
    // 스크립트 조각만 막는다(CSS는 그리기를 막는다) · DOMContentLoaded도 늦다 — 응답이 오면 칸이 그려지기를 기다린다
    // openPage(하이드레이션 기다림 — scripts/lib/flow-ui.mjs)가 아니라 page.goto: 이 절은 JS 조각을 일부러 막고 하이드레이션 **전에** 칸에 쓴다.
    // openPage는 조각 자료(self.__next_f)가 생기면 하이드레이션을 기다리는데, 막힌 조각은 위 release()가 풀 때까지 안 와 30초 교착이 된다(W6 재검토 WR-03)
    await p.goto(`${base}/checkout`, { waitUntil: "commit" })
    const field = p.locator("input[name=receiver]")
    await field.waitFor({ timeout: 8000 })
    await field.fill("미리 적은 이름")
    const early = await p.locator("[data-slot=place-order]").isDisabled()
    release()
    await p.locator("[data-slot=place-order]:not([disabled])").waitFor({
      timeout: 15000,
    })
    await p.waitForTimeout(500)
    const kept = await field.inputValue()
    await c.close()
    if (kept !== "미리 적은 이름" || !early)
      failures.push(
        `붙기 전에 적은 받는 분: 「${kept}」(그대로 남아야) · 붙기 전 주문 단추 막힘 ${early}`
      )
  })

  await section("8. 다온 · 손님 · 승인 대기", async () => {
    const seen = []
    for (const [user, sel] of [
      [null, 'main a[href^="/login"]'],
      ["acc-saebom", 'main a[href="/my/status"]'],
    ]) {
      const { ctx: c, page: p } = await open(browser, base, user)
      await openPage(p, `${base}/checkout`, { waitUntil: "load" })
      seen.push(await p.locator(sel).count())
      await c.close()
    }
    const { ctx: c, page: p } = await open(browser, base, "acc-dawon")
    await c.request.post(`${base}/api/cart/lines`, {
      data: { lines: [{ productId: "bx-0101", quantity: 2 }] },
    })
    await openPage(p, `${base}/checkout`, { waitUntil: "load" })
    const cardOff = await p.locator("[data-pay=card] input").isDisabled()
    const why = await p.locator("[data-slot=pay-blocked]").innerText()
    const from = await p.locator("[data-slot=ship-from]").innerText()
    await c.close()
    if (
      seen.some((n) => n < 1) ||
      !cardOff ||
      !why.includes(ko.common.kadeu) ||
      !from.includes("지난 주문")
    )
      failures.push(
        `손님 로그인 · 승인 대기 상태: ${seen.join(" · ")}(각 ≥1) · 다온 카드 막힘 ${cardOff} · 이유 「${why}」 · 배송지 「${from}」`
      )
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "막힘 · 처음 값 · 칸 검사 · 가격 바뀜 → 다시 확인 · 무통장 완료 · 두 번 · 같은 키 · 카드 실패 → 다시 결제 → 성공 · 재고 거절 · 붙기 전 입력 · 다온 · 손님 · 승인 대기"
}
