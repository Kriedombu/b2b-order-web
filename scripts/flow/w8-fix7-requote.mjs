// 동작 시험 — 7차 결과 고침 #4 · #5 다시 요청 창(7차 결과 고침 1절 · components/quotes/requote-quote.tsx). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// M1 판매 중지 품목이 든 거둔 견적(qt-08 · lb-0640): 창을 열면 그 줄 「판매 중지 — 제거해 주십시오」 · 확인 단추 「견적함에 담기」 막힘 · 「품목 제거」 → 줄 0 · 그대로 막힘
// M2 최소 수량이 바뀐 기한 지난 견적(qt-04 · lb-0601 20묶음 · 최소 30으로): 줄 「수량 기준이 바뀌었습니다(최소 30묶음 · 1묶음 단위)」 · 막힘 →
//    수량 칸에 30 → 「견적함에 담기」 열림 → 누르면 견적함으로 · 견적함 API에 lb-0601 30묶음(바로 요청이 아니라 — 이전 견적은 그대로 다시 요청할 수 있음)
// M3 그대로면(qt-04 · 기준 되돌림) 「바로 요청」 · 수량만 바꾸면 「견적함에 담기」
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "7차 결과 고침 #4 · #5 다시 요청 창(줄마다 상태 · 수량 · 품목 제거 · 바로 요청 / 견적함에 담기)"

const tx = ko.componentsQuotesRequoteQuote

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
  const staff = (data) =>
    ctx.request.post(`${base}/api/review/staff/products`, { data })
  const openDialog = async (id) => {
    await openPage(page, `${base}/my/quotes/${id}`, { waitUntil: "load" })
    await press(page.locator("main [data-slot=quote-note] [data-slot=requote]"))
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    // 읽기가 끝날 때까지(확인하는 중 글이 사라짐)
    await dialog
      .locator("[data-slot=requote-line-state]", {
        hasText: tx.hwakinhaneunJung,
      })
      .waitFor({ state: "detached", timeout: 8000 })
      .catch(() => {})
    return dialog
  }
  const confirm = (d) => d.locator("[data-slot=requote-confirm]")
  try {
    await section("M1 판매 중지 줄", async () => {
      await staff({ productId: "lb-0640", discontinued: true })
      try {
        const d = await openDialog("qt-08")
        const line = d.locator('[data-requote-line="lb-0640"]')
        const state = (
          await line.locator("[data-slot=requote-line-state]").innerText()
        ).trim()
        const label = (await confirm(d).innerText()).trim()
        const disabled = await confirm(d).isDisabled()
        await press(
          line.getByRole("button", {
            name: tx.pummokJegeo(
              await line.locator("span").first().innerText()
            ),
          })
        )
        const left = await d.locator("[data-requote-line]").count()
        const after = await confirm(d).isDisabled()
        if (
          state !== tx.panmaeJungji ||
          label !== tx.gyeonjeokhameDamgi ||
          !disabled ||
          left !== 0 ||
          !after
        )
          throw new Error(
            JSON.stringify({ state, label, disabled, left, after })
          )
      } finally {
        await staff({ productId: "lb-0640", discontinued: false })
      }
    })

    await section("M2 수량 기준 → 수정 → 견적함에 담기", async () => {
      await staff({ productId: "lb-0601", moq: 30, step: 1 })
      try {
        const d = await openDialog("qt-04")
        const line = d.locator('[data-requote-line="lb-0601"]')
        const state = (
          await line.locator("[data-slot=requote-line-state]").innerText()
        ).trim()
        const before = await confirm(d).isDisabled()
        const input = line.locator("input")
        await input.fill("30")
        await input.press("Tab")
        await d
          .locator("[data-slot=requote-confirm]:not([disabled])")
          .waitFor({ timeout: 5000 })
        const label = (await confirm(d).innerText()).trim()
        await press(confirm(d))
        await page.waitForURL((u) => u.pathname === "/quote-basket", {
          timeout: 10000,
        })
        const basket = await (
          await ctx.request.get(`${base}/api/quote-basket`)
        ).json()
        const got = basket.lines.find(
          (l) => l.product.id === "lb-0601"
        )?.quantity
        if (
          state !== tx.suryangGijun(30, 1) ||
          !before ||
          label !== tx.gyeonjeokhameDamgi ||
          got !== 30
        )
          throw new Error(JSON.stringify({ state, before, label, got }))
      } finally {
        await staff({ productId: "lb-0601", moq: 1, step: 1 })
        await ctx.request.post(`${base}/api/quote-basket/lines/lb-0601/remove`)
      }
    })

    await section(
      "M3 그대로면 바로 요청 · 수량을 바꾸면 견적함에 담기",
      async () => {
        const d = await openDialog("qt-04")
        await d
          .locator("[data-slot=requote-confirm]:not([disabled])")
          .waitFor({ timeout: 8000 })
        const first = (await confirm(d).innerText()).trim()
        const input = d.locator('[data-requote-line="lb-0601"] input')
        await input.fill("21")
        await input.press("Tab")
        await page.waitForTimeout(200)
        const changed = (await confirm(d).innerText()).trim()
        const memoHidden = !(await d.locator("textarea[name=memo]").isVisible())
        if (
          first !== tx.baroYocheong ||
          changed !== tx.gyeonjeokhameDamgi ||
          !memoHidden
        )
          throw new Error(JSON.stringify({ first, changed, memoHidden }))
      }
    )
  } finally {
    await ctx.close()
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return "판매 중지 줄 · 수량 기준 수정 → 견적함에 담기 · 그대로면 바로 요청"
}
