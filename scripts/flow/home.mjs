// 동작 시험 — U01 홈(W1 단위 3). check:flow가 scripts/flow/*.mjs를 모두 읽어 돌린다
// 1. 손님: 가격이 하나도 없고(A1) 가격 자리마다 로그인 안내 · 가입 · 로그인 링크
// 2. 승인 대기: 가격 없음 · 가입 상태 링크(/my/status — A2)
// 3. 거래처(한빛): 내 거래 수 넷이 API(GET /api/me/summary)와 같다 · 카드마다 가격
// 4. 거래처(다온): 분류 타일은 보이는 상품이 있는 분류만(0개 분류 숨김 — 사용자 결정 2026-10-24) — 수가 API와 같다
// 5. 상품 카드는 진짜 링크(<a href="/products/…"> — 새 탭 · 가운데 단추 · 브라우저 점검 4)
// 6. 자바스크립트 없이도 배너 · 분류 · 상품 카드가 그려진다(서버 화면 — 브라우저 점검 14)
// 7. ?state=aux-error: 내 거래 칸만 오류 글 · 상품 카드는 그대로(홈 전체 오류가 아니다)
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "U01 홈"

async function open(browser, base, user, opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
    ...opts,
  })
  if (user && !(await logIn(ctx, base, user)))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  return { ctx, page }
}

export async function run({ browser, base }) {
  const failures = []
  const main = (page) => page.locator("main")

  // 1. 손님
  {
    const { ctx, page } = await open(browser, base, null)
    await openPage(page, `${base}/`, { waitUntil: "load" })
    const prices = await main(page).locator("[data-slot=price]").count()
    const cards = await main(page).locator("[data-slot=product-card]").count()
    const notices = await main(page).locator("[data-slot=price-notice]").count()
    if (prices || !cards || notices !== cards)
      failures.push(
        `손님: 가격 ${prices} · 카드 ${cards} · 가격 안내 ${notices}(기대 0 · >0 · 카드 수)`
      )
    for (const href of ["/login", "/signup"])
      if (!(await main(page).locator(`a[href="${href}"]`).count()))
        failures.push(`손님: ${href} 링크가 없다`)
    await ctx.close()
  }

  // 2. 승인 대기
  {
    const { ctx, page } = await open(browser, base, "acc-saebom")
    await openPage(page, `${base}/`, { waitUntil: "load" })
    const prices = await main(page).locator("[data-slot=price]").count()
    const status = await main(page).locator('a[href="/my/status"]').count()
    if (prices || !status)
      failures.push(
        `승인 대기: 가격 ${prices} · 가입 상태 링크 ${status}(기대 0 · ≥1)`
      )
    await ctx.close()
  }

  // 3. 거래처(한빛) — 내 거래 수
  {
    const { ctx, page } = await open(browser, base, "acc-hanbit")
    await openPage(page, `${base}/`, { waitUntil: "load" })
    const api = await (await ctx.request.get(`${base}/api/me/summary`)).json()
    for (const key of [
      "quotesInProgress",
      "awaitingPayment",
      "shipping",
      "cartLines",
    ]) {
      const shown = (
        await main(page).locator(`[data-deal=${key}]`).innerText()
      ).match(/\d+/)?.[0]
      if (Number(shown) !== api[key])
        failures.push(`한빛 내 거래 ${key}: 화면 ${shown} · API ${api[key]}`)
    }
    const cards = await main(page).locator("[data-slot=product-card]").count()
    const prices = await main(page)
      .locator("[data-slot=product-card] [data-slot=price]")
      .count()
    if (!cards || prices !== cards)
      failures.push(`한빛: 카드 ${cards} · 가격 ${prices}(카드마다 가격)`)
    // 5. 카드는 진짜 링크
    const links = await main(page)
      .locator("[data-slot=product-card] [data-slot=product-link]")
      .evaluateAll((as) => as.map((a) => a.getAttribute("href")))
    if (
      !links.length ||
      links.some((h) => !/^\/products\/[\w-]+$/.test(h ?? ""))
    )
      failures.push(`상품 카드 링크: ${links.join(", ")}`)
    await ctx.close()
  }

  // 4. 거래처(다온) — 0개 분류 숨김
  {
    const { ctx, page } = await open(browser, base, "acc-dawon")
    await openPage(page, `${base}/`, { waitUntil: "load" })
    const api = await (await ctx.request.get(`${base}/api/categories`)).json()
    const want = api.filter((c) => c.count > 0).map((c) => c.id)
    const tiles = await main(page)
      .locator("[data-category]")
      .evaluateAll((as) => as.map((a) => a.getAttribute("data-category")))
    if (
      JSON.stringify(tiles) !== JSON.stringify(want) ||
      want.length === api.length
    )
      failures.push(
        `다온 분류 타일: ${tiles.join(",")}(기대 ${want.join(",")} — 0개 분류 숨김)`
      )
    await ctx.close()
  }

  // 6. 자바스크립트 없이
  {
    const { ctx, page } = await open(browser, base, null, {
      javaScriptEnabled: false,
    })
    await openPage(page, `${base}/`, { waitUntil: "load" })
    const banner = await main(page)
      .locator("section[aria-label=배너] a")
      .count()
    const tiles = await main(page).locator("[data-category]").count()
    const cards = await main(page).locator("[data-slot=product-card]").count()
    if (!banner || !tiles || !cards)
      failures.push(
        `자바스크립트 없이: 배너 ${banner} · 분류 ${tiles} · 카드 ${cards}`
      )
    await ctx.close()
  }

  // 7. 내 거래 칸만 오류
  {
    const { ctx, page } = await open(browser, base, "acc-hanbit")
    await openPage(page, `${base}/?state=aux-error`, { waitUntil: "load" })
    const error = await main(page).locator("[data-slot=deals-error]").count()
    const deals = await main(page).locator("[data-deal]").count()
    const cards = await main(page).locator("[data-slot=product-card]").count()
    const retry = await main(page)
      .getByRole("link", { name: ko.common.dasiSido })
      .count()
    if (error !== 1 || deals || !cards || retry)
      failures.push(
        `aux-error: 오류 글 ${error} · 수 칸 ${deals} · 카드 ${cards} · 다시 시도 ${retry}(기대 1 · 0 · >0 · 0)`
      )
    await ctx.close()
  }

  if (failures.length) throw new Error(failures.join(" / "))
  return "손님 · 승인 대기 · 거래처 둘 · 자바스크립트 없이 · 보조 칸 오류"
}
