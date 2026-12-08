// 동작 시험 — W8 개선 묶음 X-2 주문서 결제 수단(④ · 단골-22). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// ④ 무통장을 선택하면 입금 계좌(계약 1.9.0 Settings.depositAccount — 은행 · 번호 · 예금주)가 주문 전에 보이고 「계좌는 주문 뒤에 보입니다」 글은 없다 ·
//    카드를 선택하면 계좌 칸은 숨는다
// 단골-22 등급에 없는 결제 수단(다온 C 등급 — 카드)은 이유 뒤에 「등급은 담당자에게 문의」 링크(/my/inquiries/new) — 눌러 문의 쓰기로 간다
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"

export const name = "W8 개선 X-2 주문서 결제 수단"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (user) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }
  // 장바구니를 주문할 수 있는 한 줄로
  const oneLine = async (ctx) => {
    const cart = await (await ctx.request.get(`${base}/api/cart`)).json()
    for (const l of cart.lines)
      await ctx.request.post(`${base}/api/cart/lines/${l.product.id}/remove`)
    await ctx.request.post(`${base}/api/cart/lines`, {
      data: { lines: [{ productId: "bx-0101", quantity: 2 }] },
    })
  }

  await section("④ 무통장 입금 계좌 미리 보임", async () => {
    const { ctx, page } = await open("acc-hanbit")
    await oneLine(ctx)
    const acc = (await (await ctx.request.get(`${base}/api/settings`)).json())
      .depositAccount
    await openPage(page, `${base}/checkout`, { waitUntil: "load" })
    await page
      .locator("[data-slot=place-order]:not([disabled])")
      .waitFor({ timeout: 8000 })
    const box = page.locator("[data-slot=deposit-preview]")
    const shown = await box.isVisible().catch(() => false)
    const text = shown ? (await box.innerText()).replace(/\s+/g, " ") : ""
    if (
      !shown ||
      !text.includes(acc.bank) ||
      !text.includes(acc.number) ||
      !text.includes(acc.holder)
    )
      failures.push(
        `무통장 선택 — 입금 계좌 칸 ${shown} 「${text}」(기대 ${acc.bank} ${acc.number} ${acc.holder})`
      )
    const pay = (await page.locator("[data-pay=transfer]").innerText()).replace(
      /\s+/g,
      " "
    )
    if (pay.includes("계좌는 주문 뒤"))
      failures.push(`무통장 설명에 「계좌는 주문 뒤」가 남음`)
    await press(page.locator("[data-pay=card]"))
    await page.waitForTimeout(300)
    if (await box.isVisible().catch(() => false))
      failures.push("카드를 선택해도 입금 계좌 칸이 보임")
    await press(page.locator("[data-pay=transfer]"))
    await box.waitFor({ state: "visible", timeout: 4000 }).catch(() => {
      failures.push("무통장을 다시 선택해도 입금 계좌 칸이 안 보임")
    })
    await ctx.close()
  })

  await section("단골-22 카드 막힘 — 등급 문의 링크", async () => {
    const { ctx, page } = await open("acc-dawon")
    await oneLine(ctx)
    await openPage(page, `${base}/checkout`, { waitUntil: "load" })
    const link = page.locator(
      "[data-slot=pay-grade-help] a[href='/my/inquiries/new']"
    )
    if (!(await link.count())) {
      failures.push("카드 막힘 이유 옆에 /my/inquiries/new 링크 없음")
    } else {
      const t = (await link.first().innerText()).trim()
      if (!t.includes("등급은 담당자에게 문의"))
        failures.push(`링크 글 「${t}」(기대 「등급은 담당자에게 문의」)`)
      await press(link.first())
      const went = await page
        .waitForURL((u) => u.pathname === "/my/inquiries/new", {
          timeout: 8000,
        })
        .then(() => true)
        .catch(() => false)
      if (!went) failures.push("링크를 눌러도 문의 쓰기로 안 감")
    }
    await ctx.close()
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "주문서 — 무통장 입금 계좌 미리 보임 · 카드 막힘 등급 문의 링크"
}
