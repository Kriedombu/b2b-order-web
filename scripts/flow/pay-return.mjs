// 동작 시험 — 토스 결제창에서 돌아오는 쪽(W5 · W2 판정 T3 · 2026-10-25). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 결제창 자체(토스 페이지)는 누르지 않는다 — 돌아오는 주소를 토스 문서의 질의 그대로 만들어 연다(guides/v2/payment-window/integration.md)
// 1. 실패(사용자 취소 PAY_PROCESS_CANCELED) → 주문 완료로 · 주문은 결제 대기 · 다시 결제 단추(A39)
// 2. 성공인데 금액이 주문과 다름 → 승인하지 않고 안내 · 주문 그대로
// 3. 성공(질의가 주문과 같음) → 주문 완료 「결제가 끝났어요」 — 목 모드만(백엔드 모드는 가짜 paymentKey로 토스 승인을 부르게 된다 · 진짜 키는 사람이 토스 테스트 창으로)
// 4. 이미 결제된 주문의 돌아오는 쪽을 다시 열면 → 주문 완료로(두 번 승인하지 않는다)
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"

export const name = "토스 결제창에서 돌아오는 쪽(성공 · 실패)"

const ORDER = "or-03" // 한빛 카드 결제 대기(목 데이터)

export async function run({ browser, base }) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (!(await logIn(ctx, base, "acc-hanbit")))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  const get = async () =>
    (await ctx.request.get(`${base}/api/orders/${ORDER}`)).json()
  const failures = []
  const before = await get()
  if (!before.actions?.includes("pay_card"))
    throw new Error(`${ORDER}가 카드 결제 대기가 아니다(${before.status})`)

  // 1. 사용자 취소
  await openPage(
    page,
    `${base}/checkout/pay/${ORDER}/fail?code=PAY_PROCESS_CANCELED&message=${encodeURIComponent("사용자가 결제를 취소하였습니다")}`
  )
  await page.waitForURL(/\/complete$/, { timeout: 8000 })
  const canceled = await get()
  const payBtn = await page.locator("[data-slot=pay-card]").count()
  if (
    canceled.status !== "awaiting_payment" ||
    !canceled.actions.includes("pay_card") ||
    !payBtn
  )
    failures.push(
      `취소: ${canceled.status}/${canceled.payment.status} · 다시 결제 단추 ${payBtn}`
    )

  // 2. 금액이 다름
  const o = await get()
  await openPage(
    page,
    `${base}/checkout/pay/${ORDER}/success?orderId=${o.number}&paymentKey=tgen_x&amount=${o.totals.total + 1}`
  )
  const warn = await page
    .locator("[data-slot=pay-mismatch]")
    .innerText({ timeout: 8000 })
  const same = await get()
  if (!warn.includes("결제 정보가 이 주문과 달라") || same.status !== o.status)
    failures.push(`금액 다름: 「${warn}」 · ${same.status}`)

  // 3 · 4. 성공 — 목 모드만
  let note = "취소 · 금액 다름"
  if (!process.env.API_BACKEND_URL) {
    await openPage(
      page,
      `${base}/checkout/pay/${ORDER}/success?orderId=${o.number}&paymentKey=tgen_x&amount=${o.totals.total}`
    )
    await page.waitForURL(/\/complete$/, { timeout: 8000 })
    const title = await page.locator("[data-slot=done-title]").innerText()
    const paid = await get()
    if (paid.payment.status !== "paid" || !title.includes("결제가 끝났습니다"))
      failures.push(
        `성공: ${paid.status}/${paid.payment.status} · 「${title}」`
      )
    await openPage(page, `${base}/checkout/pay/${ORDER}/success?orderId=x`)
    await page.waitForURL(/\/complete$/, { timeout: 8000 })
    note += " · 성공 → 결제 완료 · 다시 열면 주문 완료로"
  } else note += "(성공은 목 모드만 — 백엔드 모드는 사람이 토스 테스트 창으로)"
  await ctx.close()
  if (failures.length) throw new Error(failures.join(" / "))
  return note
}
