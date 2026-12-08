// 동작 시험 — U10 견적서 상세 → 주문 전환 · 인쇄용 보기(W1 단위 9). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 한빛의 목 견적: qt-01 요청됨 · qt-02 도착(5일 남음) · qt-03 전환됨 · qt-04 기한 지남 · qt-05 도착(10일 남음 · 품목 tp-0299 판매 중지)
// 1. 도착(qt-02): 견적 단가 = API · 지금 공급가 · 합계 = API · 「주문으로 전환」 · 인쇄 단추 / 인쇄 매체에서 사이트 틀 · 단추가 빠지고 품목은 남는다(A34)
// 2. 전환: 견적 뒤 공급가가 바뀌어도 → 주문서는 견적 단가 · 수량 그대로 · 제출 → 주문 줄 단가 = 견적 단가(A9) · 견적은 전환됨 · 장바구니 그대로
// 3. 전환 뒤: 상세에 「그 주문 보기」(/my/orders/<id>) · 전환 단추 없음 · 주문서 주소는 막힘
// 4. 판매 중지 품목(qt-05 — 계약 v0.6 notice · W2 판정 2회차 5번): 상세 품목 아래 「판매 중지된 상품이에요」 · 전환 단추 대신 이유 + 그 품목 문의 /
//    주문서(?quote=)는 품목 표시 + 막힘 이유 · 주문하기 꺼짐 / 문의는 단추 모양(W2 3회차 — 글자 링크는 눌러지는 줄 몰랐다) →
//    문의하기 제목 · 내용 처음 값에 견적 번호 · 품목 · 이유 → 보내면 그 제목으로 남는다
// 4b. 주문서를 연 뒤 유효기한이 지나면(시계) 제출 → 거절(QUOTE_EXPIRED) → 다시 읽은 화면이 「유효기한 지남」 + 견적서로 · 주문 안 생김
//    (qt-05의 판매 중지 품목을 시험 약속으로 다시 팔고 재고를 채운 뒤)
// 5. 요청됨(qt-01): 가격 칸 없음 · 안내 · 재고 모자란 품목(bx-0105 20/12)은 빨간 경고가 아니라 중립 안내 + 안내에 입고 일정 문의(W2 3회차 결정 A) / 기한 지남(qt-04): 안내 · 전환 없음 · 주문서 막힘
// 6. 남의 견적(다온이 qt-02) → 404
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "U10 견적서 상세 · 전환 · 인쇄"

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

  await section("1. 도착 · 인쇄용 보기", async () => {
    const q = await get("/api/quotes/qt-02")
    await openPage(page, `${base}/my/quotes/qt-02`, { waitUntil: "load" })
    const prices = await page
      .locator("table [data-slot=quoted-price]")
      .evaluateAll((ps) =>
        ps.map((p) => Number(p.textContent.replace(/[^\d]/g, "")))
      )
    const total = won(await page.locator("[data-slot=quote-total]").innerText())
    const convert = await page
      .locator("a[data-slot=convert]")
      .getAttribute("href")
    const print = await page.locator("[data-slot=print]").count()
    await page.emulateMedia({ media: "print" })
    const hidden = {
      header: await page.locator("body header").first().isVisible(),
      footer: await page.locator("body footer").first().isVisible(),
      convert: await page.locator("[data-slot=convert]").isVisible(),
      print: await page.locator("[data-slot=print]").isVisible(),
    }
    const tableShown = await page.locator("table").isVisible()
    await page.emulateMedia({ media: "screen" })
    if (
      JSON.stringify(prices) !==
        JSON.stringify(q.lines.map((l) => l.quotedPackPrice)) ||
      total !== q.totals.total ||
      convert !== "/checkout?quote=qt-02" ||
      !print ||
      Object.values(hidden).some(Boolean) ||
      !tableShown
    )
      failures.push(
        `도착: 단가 ${prices}(API ${q.lines.map((l) => l.quotedPackPrice)}) · 합계 ${total}/${q.totals.total} · 전환 ${convert} · 인쇄 단추 ${print} · 인쇄에 보이는 것 ${JSON.stringify(hidden)}(모두 false) · 품목 표 ${tableShown}`
      )
  })

  await section("2. 전환 — 견적 단가 고정(A9)", async () => {
    const q = await get("/api/quotes/qt-02")
    const first = q.lines[0]
    await post("/api/review/staff/prices", {
      productId: first.productId,
      accountId: "acc-hanbit",
      contractPrice: (first.quotedPackPrice ?? 0) + 5000,
    })
    const cartBefore = (await get("/api/cart")).lines.length
    const before = await orderCount()
    await press(page.locator("a[data-slot=convert]"))
    await page.waitForURL(/\/checkout\?quote=qt-02$/, { timeout: 8000 })
    await page
      .locator("[data-slot=place-order]:not([disabled])")
      .waitFor({ timeout: 8000 })
    const shown = won(
      await page.locator("[data-slot=checkout-total]").innerText()
    )
    const lead = await page.locator("[data-slot=checkout-lead]").count()
    await press(page.locator("[data-slot=agree]"))
    await press(page.locator("[data-slot=place-order]"))
    await page.waitForURL(/\/orders\/[^/]+\/complete$/, { timeout: 8000 })
    const id = page.url().split("/").at(-2)
    const order = await get(`/api/orders/${id}`)
    const after = await get("/api/quotes/qt-02")
    const cartAfter = (await get("/api/cart")).lines.length
    const samePrices = q.lines.every(
      (l) =>
        order.lines.find((o) => o.productId === l.productId)?.packPrice ===
          l.quotedPackPrice &&
        order.lines.find((o) => o.productId === l.productId)?.quantity ===
          l.quantity
    )
    if (
      shown !== q.totals.total ||
      !lead ||
      order.total !== q.totals.total ||
      order.priceSource !== "quote" ||
      order.quoteId !== "qt-02" ||
      !samePrices ||
      after.status !== "converted" ||
      after.orderId !== id ||
      cartAfter !== cartBefore ||
      (await orderCount()) !== before + 1
    )
      failures.push(
        `전환: 주문서 합계 ${shown}(견적 ${q.totals.total}) · 안내 ${lead} · 주문 ${order.total} · 근거 ${order.priceSource}/${order.quoteId} · 단가 · 수량 같음 ${samePrices} · 견적 ${after.status}/${after.orderId} · 장바구니 ${cartBefore} → ${cartAfter}`
      )
  })

  await section("3. 전환 뒤", async () => {
    const q = await get("/api/quotes/qt-02")
    await openPage(page, `${base}/my/quotes/qt-02`, { waitUntil: "load" })
    const link = await page
      .locator("[data-slot=quote-note] a")
      .getAttribute("href")
    const convert = await page.locator("[data-slot=convert]").count()
    await openPage(page, `${base}/checkout?quote=qt-02`, { waitUntil: "load" })
    const blocked = await page
      .getByText("이 견적은 주문으로 전환할 수 없습니다")
      .count()
    const form = await page.locator("[data-slot=place-order]").count()
    if (link !== `/my/orders/${q.orderId}` || convert || !blocked || form)
      failures.push(
        `전환 뒤: 주문 링크 ${link} · 전환 단추 ${convert} · 주문서 막힘 ${blocked} · 주문하기 ${form}(기대 /my/orders/${q.orderId} · 0 · ≥1 · 0)`
      )
  })

  await section("4. 판매 중지 품목 — 전환 막힘", async () => {
    await openPage(page, `${base}/my/quotes/qt-05`, { waitUntil: "load" })
    const notices = await page
      .locator("table [data-slot=quote-line-notice]")
      .evaluateAll((ns) =>
        ns.map((n) => `${n.dataset.notice}:${n.textContent.trim()}`)
      )
    const blockedNote = await page
      .locator("[data-slot=quote-blocked]")
      .isVisible()
    const convert = await page.locator("a[data-slot=convert]").count()
    const q = await get("/api/quotes/qt-05")
    const link = page.locator("[data-slot=quote-inquiry]")
    const inquiry = await link.getAttribute("href")
    const asButton = /\bbutton\b/.test((await link.getAttribute("class")) ?? "")
    await press(link)
    await page.waitForURL(/\/my\/inquiries\/new\?quoteId=qt-05/)
    const subject = await page.locator("[name=subject]").inputValue()
    const body = await page.locator("[name=body]").inputValue()
    await press(page.locator("[data-slot=inquiry-submit]"))
    await page.waitForURL(/\/my\/inquiries\/[^/?]+\?new=1/)
    const saved = await get(
      `/api/inquiries/${new URL(page.url()).pathname.split("/").pop()}`
    )
    await openPage(page, `${base}/checkout?quote=qt-05`, { waitUntil: "load" })
    const formBlocked = await page
      .locator("[data-slot=checkout-blocked]")
      .isVisible()
    const lineNote = await page
      .locator('[data-line="tp-0299"]')
      .getByText(ko.common.panmaeJungjidoen)
      .count()
    const enabled = await page
      .locator("[data-slot=place-order]:not([disabled])")
      .count()
    if (
      notices.join() !== "unavailable:판매 중지된 상품입니다" ||
      !blockedNote ||
      convert ||
      inquiry !== "/my/inquiries/new?quoteId=qt-05" ||
      !asButton ||
      subject !== `견적 ${q.number} — 주문할 수 없는 품목 1개` ||
      !body.includes(
        "- OPP 투명 테이프 48mm(구형)(TP-0299) 10묶음 — 판매 중지된 상품입니다"
      ) ||
      !body.includes("대체 상품 제안") ||
      saved.subject !== subject ||
      !formBlocked ||
      !lineNote ||
      enabled
    )
      failures.push(
        `판매 중지 품목: 상세 표시 ${notices} · 막힘 안내 ${blockedNote} · 전환 단추 ${convert} · 문의 ${inquiry} 단추 ${asButton} 「${subject}」 「${body.slice(0, 80)}」 저장 「${saved.subject}」 / 주문서 막힘 ${formBlocked} · 품목 표시 ${lineNote} · 켜진 주문하기 ${enabled}`
      )
  })

  await section("4b. 연 뒤 기한 지남 → 거절", async () => {
    await post("/api/review/staff/products", {
      productId: "tp-0299",
      discontinued: false,
      stock: 100,
    })
    await openPage(page, `${base}/checkout?quote=qt-05`, { waitUntil: "load" })
    await page
      .locator("[data-slot=place-order]:not([disabled])")
      .waitFor({ timeout: 8000 })
    const before = await orderCount()
    await post("/api/review/clock", { shiftDays: 11 })
    await press(page.locator("[data-slot=agree]"))
    await press(page.locator("[data-slot=place-order]"))
    // 거절 뒤 화면을 다시 읽으면 서버가 「바꿀 수 없어요 — 유효기한 지남」 화면을 그린다(사유 + 견적서로)
    const blocked = page.getByText(
      "이 견적은 주문으로 전환할 수 없습니다 — 기한 만료"
    )
    await blocked.waitFor({ timeout: 8000 })
    const text = await page.locator("main").innerText()
    const back = await page.locator('main a[href="/my/quotes/qt-05"]').count()
    await post("/api/review/clock", { at: null, shiftDays: null })
    if (!text.includes("기한") || !back || (await orderCount()) !== before)
      failures.push(
        `기한 지남: 「${text.replace(/\s+/g, " ")}」 · 견적서로 ${back} · 주문 ${before} → ${await orderCount()}(그대로)`
      )
  })

  await section("5. 요청됨 · 기한 지남", async () => {
    await openPage(page, `${base}/my/quotes/qt-01`, { waitUntil: "load" })
    const priceCols = await page.locator("[data-slot=quoted-price]").count()
    const waiting = await page
      .getByText(ko.appMyQuotesIdPage.damdangjaga)
      .count()
    const tones = await page
      .locator("table [data-slot=quote-line-notice]")
      .evaluateAll((ns) =>
        ns.map((n) => `${n.dataset.tone}:${n.textContent.trim()}`)
      )
    const shortNote = await page
      .locator("[data-slot=quote-note]")
      .getByText("입고 일정은 담당자에게 문의해 주십시오")
      .count()
    await openPage(page, `${base}/my/quotes/qt-04`, { waitUntil: "load" })
    const expired = await page
      .getByText(ko.appMyQuotesIdPage.yuhyogihaniJinan)
      .count()
    const convert = await page.locator("[data-slot=convert]").count()
    await openPage(page, `${base}/checkout?quote=qt-04`, { waitUntil: "load" })
    const blocked = await page
      .getByText("이 견적은 주문으로 전환할 수 없습니다")
      .count()
    if (
      priceCols ||
      !waiting ||
      tones.join() !== "info:현재 재고가 모자랍니다 — 담당자가 확인합니다" ||
      !shortNote ||
      !expired ||
      convert ||
      !blocked
    )
      failures.push(
        `요청됨 가격 칸 ${priceCols} · 안내 ${waiting} · 품목 표시 ${tones} · 입고 문의 안내 ${shortNote} / 기한 지남 안내 ${expired} · 전환 ${convert} · 주문서 막힘 ${blocked}`
      )
  })
  await ctx.close()

  await section("6. 남의 견적", async () => {
    const { ctx: c, page: p } = await open(browser, base, "acc-dawon")
    const r = await openPage(p, `${base}/my/quotes/qt-02`, {
      waitUntil: "load",
    })
    const r2 = await openPage(p, `${base}/checkout?quote=qt-02`, {
      waitUntil: "load",
    })
    await c.close()
    if (r?.status() !== 404 || r2?.status() !== 404)
      failures.push(
        `다온이 한빛 견적: 상세 ${r?.status()} · 주문서 ${r2?.status()}(둘 다 404)`
      )
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "도착 · 인쇄용 보기 · 전환(견적 단가 고정) · 전환 뒤 · 판매 중지 품목 전환 막힘(상세 · 주문서) · 연 뒤 기한 지남 거절 · 요청됨 · 기한 지남 · 남의 견적 404"
}
