// 동작 시험 — 계약 1.12.0 견적함 줄 알림(UW-24 · 계약 1.12.0 변경안 2절 나 · 6차 고침 10). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 견적함에 bx-0101(최소 2 · 단위 1 · 재고 400)을 2묶음 담고 담당자 동작으로 상태를 바꿔 본다(끝에 되돌림):
// B1 재고 1 → 줄 「재고가 수량보다 적습니다 …」(data-notice stock_short) · 요청 단추는 열림(알림만)
// B2 최소 50 → 줄 「수량이 주문 기준(최소 50묶음 · 1묶음 단위)에 …」 · 「견적을 요청할 수 없는 품목이 1개 있습니다」 · 요청 단추 막힘(보내면 409 QTY_RULE)
// B3 판매 중지 → 줄 「판매가 중지되었거나 공개되지 않은 품목입니다 …」 · 「요청할 수 없는 품목 삭제」 → 그 줄이 빠지고 요청 단추 열림
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "계약 1.12.0 견적함 줄 알림(재고 · 수량 기준 · 판매 중지)"

const bx = ko.componentsQuotesBasketView
const ID = "bx-0101"

export async function run({ browser, base }) {
  const failures = []
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (!(await logIn(ctx, base, "acc-hanbit")))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  const staff = (data) =>
    ctx.request.post(`${base}/api/review/staff/products`, {
      data: { productId: ID, ...data },
    })
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const line = () => page.locator(`[data-line="${ID}"]`)
  const button = () => page.locator("[data-slot=request-quote]")
  const look = async () => {
    await openPage(page, `${base}/quote-basket`, { waitUntil: "load" })
    await line().waitFor({ timeout: 8000 })
    return {
      notice: await line().getAttribute("data-notice"),
      text: (
        (await line()
          .locator("[data-slot=line-notice]")
          .innerText()
          .catch(() => "")) ?? ""
      ).trim(),
      disabled: await button().isDisabled(),
      blocked: (
        (await page
          .locator("[data-slot=basket-blocked]")
          .innerText()
          .catch(() => "")) ?? ""
      ).replace(/\s+/g, " "),
    }
  }
  try {
    const add = await ctx.request.post(`${base}/api/quote-basket/lines`, {
      data: { lines: [{ productId: ID, quantity: 2 }] },
      headers: { "Idempotency-Key": `basket-notice-${Date.now()}` },
    })
    if (add.status() !== 200) throw new Error(`견적함 담기 ${add.status()}`)

    await section("B1 재고 부족 — 알림만", async () => {
      await staff({ stock: 1 })
      const r = await look()
      await staff({ stock: 400 })
      if (
        r.notice !== "stock_short" ||
        r.text !== bx.noticeStockShort ||
        r.disabled ||
        r.blocked
      )
        throw new Error(JSON.stringify(r))
    })

    await section("B2 수량 기준 — 요청 막음", async () => {
      await staff({ moq: 50, step: 1 })
      const r = await look()
      await staff({ moq: 2, step: 1 })
      if (
        r.notice !== "qty_rule" ||
        r.text !== bx.noticeQtyRule(50, 1) ||
        !r.disabled ||
        !r.blocked.includes(bx.blockedTitle(1))
      )
        throw new Error(JSON.stringify(r))
    })

    await section("B3 판매 중지 — 삭제 뒤 요청 열림", async () => {
      await staff({ discontinued: true })
      const r = await look()
      try {
        if (
          r.notice !== "unavailable" ||
          r.text !== bx.noticeUnavailable ||
          !r.disabled
        )
          throw new Error(JSON.stringify(r))
        await press(page.locator("[data-slot=remove-unavailable]"))
        await line().waitFor({ state: "detached", timeout: 8000 })
        await page
          .locator("[data-slot=request-quote]:not([disabled])")
          .waitFor({ timeout: 8000 })
      } finally {
        await staff({ discontinued: false })
      }
    })
  } finally {
    await ctx.request.post(`${base}/api/quote-basket/lines/${ID}/remove`)
    await ctx.close()
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return "재고 부족 알림만 · 수량 기준 요청 막음 · 판매 중지 삭제 뒤 요청"
}
