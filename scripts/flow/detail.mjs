// 동작 시험 — U03 상품 상세(W1 단위 5 — 장바구니 · 견적함 담기 화면 명령 흐름 포함). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1. 손님: 가격 · 사는 칸 없음 · 가격 안내 / 자바스크립트 없이도 설명 · 정보 표 · 바로가기(브라우저 점검 14)
// 2. 한빛: 수량 처음 MOQ · + 하면 합계 = 묶음 가격 × 수량 · 장바구니 담기 → 머리글 장바구니 수 = API · 견적 요청에 담기 → 견적함 수 = API
// 3. 재고 없음(ml-0310): 장바구니만 막히고 견적은 열림(Q8) · 판매 중지(tp-0299): 알림 + 둘 다 막힘 · 반품 불가(gl-0801): 표시
// 4. 다온: 견적 단추 대신 안내 한 줄(A18) · 열리지 않은 상품(cs-0401)은 안내 화면 + 문의 링크 · 없는 상품은 404
// 5. 거절: 화면을 연 뒤 재고가 0이 되면 담기 → 사유(계약 문구)
// 6. 두 번 누르기 → 한 번만 · 끊김 → 「다시 시도」 → 같은 Idempotency-Key · 한 번만(브라우저 점검 6 · 11)
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "U03 상품 상세(담기 명령 흐름)"

async function open(browser, base, user, opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
    ...opts,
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
  const main = (page) => page.locator("main")

  await section("1. 손님", async () => {
    const { ctx, page } = await open(browser, base, null, {
      javaScriptEnabled: false,
    })
    await openPage(page, `${base}/products/bx-0101`, { waitUntil: "load" })
    const buy = await main(page).locator("[data-slot=detail-buy]").count()
    const price = await main(page).locator("[data-slot=price]").count()
    const notice = await main(page).locator("[data-slot=price-notice]").count()
    const spec = await main(page).locator("#detail-spec").count()
    const jumps = await main(page)
      .getByRole("navigation", {
        name: ko.appProductsIdPage.sangpumJeongboBarogagi,
      })
      .getByRole("link")
      .count()
    if (buy || price || !notice || !spec || jumps !== 4)
      failures.push(
        `손님(자바스크립트 없이): 사는 칸 ${buy} · 가격 ${price} · 안내 ${notice} · 정보 표 ${spec} · 바로가기 ${jumps}(기대 0 · 0 · ≥1 · 1 · 4)`
      )
    await ctx.close()
  })

  const { ctx, page } = await open(browser, base, "acc-hanbit")
  const count = async (href) =>
    (await page.locator(`header a[href="${href}"]`).innerText()).replace(
      /\s+/g,
      " "
    )
  const api = async (path) => (await ctx.request.get(base + path)).json()
  const waitCount = (href, label, n) =>
    page
      .locator(`header a[href="${href}"]`)
      .filter({ hasText: `${label} ${n}개` })
      .waitFor({ timeout: 8000 })
      .catch(() => {})

  await section("2. 한빛 담기", async () => {
    await openPage(page, `${base}/products/bx-0101`, { waitUntil: "load" })
    const input = page.locator("[data-slot=detail-buy] input")
    const first = await input.inputValue()
    await press(
      page.getByRole("button", {
        name: ko.componentsProductDetailBuy.suryangNeulrigi,
      })
    )
    const total = won(
      await page.locator("[data-slot=detail-total]").innerText()
    )
    if (first !== "2" || total !== 21600 * 3)
      failures.push(
        `수량 · 합계: 처음 ${first} · 3묶음 합계 ${total}(기대 2 · ${21600 * 3})`
      )

    await press(page.locator("[data-slot=detail-cart]"))
    await page
      .getByText("장바구니에 담았습니다")
      .first()
      .waitFor({ timeout: 8000 })
    const cart = await api("/api/cart")
    await waitCount("/cart", ko.common.jangbaguni, cart.lines.length)
    const line = cart.lines.find((l) => l.product.id === "bx-0101")
    if (!(await count("/cart")).includes(`장바구니 ${cart.lines.length}개`))
      failures.push(
        `장바구니 담기 뒤 머리글: 「${await count("/cart")}」(기대 ${cart.lines.length}개)`
      )

    await press(page.locator("[data-slot=detail-quote]"))
    await page
      .getByText("견적함에 담았습니다")
      .first()
      .waitFor({ timeout: 8000 })
    const basket = await api("/api/quote-basket")
    await waitCount(
      "/quote-basket",
      ko.common.gyeonjeokham,
      basket.lines.length
    )
    const q = basket.lines.find((l) => l.product.id === "bx-0101")
    if (
      !q ||
      q.quantity !== 3 ||
      !(await count("/quote-basket")).includes(
        `견적함 ${basket.lines.length}개`
      )
    )
      failures.push(
        `견적함 담기: 줄 ${JSON.stringify(q)} · 머리글 「${await count("/quote-basket")}」`
      )
    if (!line) failures.push("장바구니에 bx-0101 줄이 없다")
  })

  await section("3. 재고 없음 · 판매 중지 · 반품 불가", async () => {
    await openPage(page, `${base}/products/ml-0310`, { waitUntil: "load" })
    const cartOff = await page.locator("[data-slot=detail-cart]").isDisabled()
    const quoteOn = await page.locator("[data-slot=detail-quote]").isEnabled()
    await openPage(page, `${base}/products/tp-0299`, { waitUntil: "load" })
    const ended = await main(page)
      .getByText(ko.appProductsIdPage.hyeonjaePanmaehajiAnneun)
      .count()
    const bothOff =
      (await page.locator("[data-slot=detail-cart]").isDisabled()) &&
      (await page.locator("[data-slot=detail-quote]").isDisabled())
    await openPage(page, `${base}/products/gl-0801`, { waitUntil: "load" })
    const mark = await main(page).locator("[data-mark=non-returnable]").count()
    if (!cartOff || !quoteOn || !ended || !bothOff || !mark)
      failures.push(
        `재고 없음 장바구니 막힘 ${cartOff} · 견적 열림 ${quoteOn} / 판매 중지 알림 ${ended} · 둘 다 막힘 ${bothOff} / 반품 불가 표시 ${mark}`
      )
  })

  await section("5. 거절 — 연 뒤 재고 0", async () => {
    await openPage(page, `${base}/products/bx-0103`, { waitUntil: "load" })
    await ctx.request.post(`${base}/api/review/staff/products`, {
      data: { productId: "bx-0103", stock: 0 },
    })
    await press(page.locator("[data-slot=detail-cart]"))
    const alert = page
      .locator("[data-slot=detail-buy]")
      .getByText(ko.common.jaegogaMojarapnida)
    await alert.waitFor({ timeout: 8000 })
  })

  await section("6. 두 번 누르기 · 끊김 → 같은 키", async () => {
    const before =
      (await api("/api/cart")).lines.find((l) => l.product.id === "bx-0210")
        ?.quantity ?? 0
    await openPage(page, `${base}/products/bx-0210`, { waitUntil: "load" })
    await page.locator("[data-slot=detail-cart]").dblclick()
    await page
      .getByText("장바구니에 담았습니다")
      .first()
      .waitFor({ timeout: 8000 })
    const once =
      (await api("/api/cart")).lines.find((l) => l.product.id === "bx-0210")
        ?.quantity ?? 0
    if (once !== before + 5)
      failures.push(`두 번 누르기: bx-0210 ${before} → ${once}(+5 한 번만)`)

    await openPage(page, `${base}/products/bx-0210`, { waitUntil: "load" })
    const keys = []
    let first = true
    let firstStatus = 0
    await page.route("**/api/cart/lines", async (route) => {
      keys.push(route.request().headers()["idempotency-key"])
      if (!first) return route.continue()
      first = false
      firstStatus = (await route.fetch()).status()
      await route.abort("connectionreset")
    })
    await press(page.locator("[data-slot=detail-cart]"))
    const retry = page.getByRole("button", { name: ko.common.dasiSido })
    await retry.waitFor({ timeout: 8000 })
    await press(retry)
    await page
      .getByText("장바구니에 담았습니다")
      .first()
      .waitFor({ timeout: 8000 })
    await page.unroute("**/api/cart/lines")
    const after =
      (await api("/api/cart")).lines.find((l) => l.product.id === "bx-0210")
        ?.quantity ?? 0
    if (
      firstStatus !== 200 ||
      keys.length !== 2 ||
      keys[0] !== keys[1] ||
      after !== once + 5
    )
      failures.push(
        `끊김 → 다시 시도: 첫 응답 ${firstStatus} · 키 ${keys.join(" / ")} · bx-0210 ${once} → ${after}(+5 한 번만 · 같은 키)`
      )
  })
  await ctx.close()

  await section("4. 다온", async () => {
    const { ctx: c2, page: p2 } = await open(browser, base, "acc-dawon")
    await openPage(p2, `${base}/products/bx-0101`, { waitUntil: "load" })
    const quote = await p2.locator("[data-slot=detail-quote]").count()
    const note = await p2.locator("[data-slot=quote-not-allowed]").count()
    const res = await openPage(p2, `${base}/products/cs-0401`, {
      waitUntil: "load",
    })
    const closed = await main(p2)
      .getByText("이 거래처에 공개되지 않은 상품입니다")
      .count()
    const ask = await main(p2)
      .locator('a[href^="/my/inquiries/new?productId=cs-0401"]')
      .count()
    const missing = await openPage(p2, `${base}/products/nope`, {
      waitUntil: "load",
    })
    if (
      quote ||
      note !== 1 ||
      res?.status() !== 200 ||
      !closed ||
      !ask ||
      missing?.status() !== 404
    )
      failures.push(
        `다온: 견적 단추 ${quote} · 안내 ${note} / 열리지 않은 상품 ${res?.status()} · 안내 ${closed} · 문의 ${ask} / 없는 상품 ${missing?.status()}(기대 0 · 1 · 200 · 1 · 1 · 404)`
      )
    await c2.close()
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "손님(자바스크립트 없이) · 수량 합계 · 장바구니 · 견적함 담기 · 재고 없음 · 판매 중지 · 반품 불가 · 다온 · 거절 · 두 번 · 같은 키"
}
