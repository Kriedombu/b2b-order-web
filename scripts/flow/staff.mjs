// 동작 시험 — 담당자 동작 검토 도구(W2 판정 1회차 F8). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 어드민 웹 없이 검토하는 사람이 새로 만든 견적 · 주문 · 가입을 끝까지 밀어 볼 수 있는가 — 화면의 「검토 도구 — 담당자 동작」 단추로:
// 1. 견적: 견적함 → 요청(요청됨) → 「견적서 보내기」 → 도착 · 견적 합계 · 품목이 모두 주문할 수 있으면 「주문으로 전환」, 아니면(재고 없는 품목도 요청된다 — Q8) 막힘 안내(계약 v0.6)
// 2. 주문: 무통장 주문 → 주문 완료에서 「입금 확인」 → 결제 완료 → 상세 「출고 준비」 → 「출고(송장 등록)」 → 송장 · 반품 요청 → 「반품 완료」 → 「환불 완료」
// 3. 가입: 승인 대기(새봄) → 가입 상태에서 「승인(A 등급)」 → 승인된 거래처
// 4. 바로잡기(v0.7 · CC-10): 무통장 입금 확인 → 되돌리기(시험 약속) → 주문 상세 이력의 그 줄에 「담당자가 되돌림」 · 결제 대기 칸이 다시 보임
import { AGREED } from "../lib/agreements.mjs"
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "담당자 동작(검토 도구)"

const SHIP = {
  receiver: "김하나",
  phone: "010-0000-0001",
  zip: "10010",
  address: "경기도 김포시 견본로 12",
  detail: null,
}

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
  const post = async (p, data) =>
    (await ctx.request.post(base + p, { data })).json()
  // 담당자 동작 단추 누르기 → 「했어요」(하이드레이션 기다림은 공용 press — scripts/lib/flow-ui.mjs)
  const act = async (label) => {
    await press(page.locator(`[data-staff^="${label}"]`))
    await page
      .locator("[data-slot=staff-actions]")
      .getByText(`했습니다`)
      .waitFor({ timeout: 8000 })
  }
  const mark = (m) =>
    page.locator(`[data-mark=${m}]`).first().waitFor({ timeout: 8000 })

  await section("1. 견적 — 요청 → 견적서 보내기 → 도착", async () => {
    const q = await post("/api/quotes", { memo: "검토 도구 시험" })
    await openPage(page, `${base}/my/quotes/${q.id}`, { waitUntil: "load" })
    await act("견적서 보내기")
    await mark("status-offered")
    const after = await get(`/api/quotes/${q.id}`)
    const stuck = after.lines.filter((l) => l.notice !== "none").length
    const convert = await page.locator("a[data-slot=convert]").count()
    const blocked = await page.locator("[data-slot=quote-blocked]").count()
    const total = await page.locator("[data-slot=quote-total]").count()
    if (
      after.status !== "offered" ||
      after.canConvert !== !stuck ||
      convert !== (stuck ? 0 : 1) ||
      blocked !== (stuck ? 1 : 0) ||
      !total
    )
      failures.push(
        `견적서 보내기: ${after.status} · 막힌 품목 ${stuck} · 전환 가능 ${after.canConvert} · 전환 단추 ${convert} · 막힘 안내 ${blocked} · 합계 ${total}`
      )
  })

  await section("2. 주문 — 입금 확인 → 출고 → 반품 → 환불", async () => {
    for (const id of ["tp-0299", "ml-0310"])
      await ctx.request.post(`${base}/api/cart/lines/${id}/remove`)
    const cart = await get("/api/cart")
    const o = await post("/api/orders", {
      source: { kind: "cart" },
      agreements: AGREED, // 계약 1.10.0 R07 — 주문 약관 동의 필수
      shipping: SHIP,
      payMethod: "transfer",
      expectedTotal: cart.totals.total,
      expectedLines: cart.lines.map((l) => ({
        productId: l.product.id,
        quantity: l.quantity,
        packPrice: l.product.price?.packPrice ?? 0,
      })),
    })
    await openPage(page, `${base}/orders/${o.id}/complete`, {
      waitUntil: "load",
    })
    await act("입금 확인")
    await page
      .locator("[data-slot=done-title]")
      .filter({ hasText: "결제가 끝났습니다" })
      .waitFor({ timeout: 8000 })
    await openPage(page, `${base}/my/orders/${o.id}`, { waitUntil: "load" })
    await act(ko.componentsOrderFormat.chulgoJunbi)
    await mark("status-preparing")
    await act("출고(송장 등록)")
    await mark("status-shipped")
    const tracking = await page.locator("[data-slot=tracking]").innerText()
    await post(`/api/orders/${o.id}/return-request`, {
      reason: "검토 도구 시험 반품",
      refundAccount: {
        bank: "국민은행",
        number: "111-222222-33333",
        holder: "한빛물산",
      },
    })
    await page.reload({ waitUntil: "load" })
    await act(ko.componentsOrderFormat.banpumWanryo)
    await mark("status-returned")
    await act(ko.appMyOrdersIdPage.hwanbulWanryo)
    await page.waitForTimeout(300)
    const after = await get(`/api/orders/${o.id}`)
    if (
      after.status !== "returned" ||
      after.payment.status !== "refunded" ||
      !/CJ대한통운 5\d+/.test(tracking)
    )
      failures.push(
        `주문: ${after.status}/${after.payment.status} · 송장 「${tracking.slice(0, 30)}」`
      )
  })
  await section("4. 바로잡기 — 입금 확인 되돌리기", async () => {
    const cart = await get("/api/cart")
    if (!cart.lines.length)
      await post("/api/cart/lines", {
        lines: [{ productId: "bx-0101", quantity: 10 }],
      })
    const now = await get("/api/cart")
    const total = now.totals.total
    const o = await post("/api/orders", {
      source: { kind: "cart" },
      agreements: AGREED, // 계약 1.10.0 R07 — 주문 약관 동의 필수
      shipping: SHIP,
      payMethod: "transfer",
      expectedTotal: total,
      expectedLines: now.lines.map((l) => ({
        productId: l.product.id,
        quantity: l.quantity,
        packPrice: l.product.price?.packPrice ?? 0,
      })),
    })
    await ctx.request.post(
      `${base}/api/review/staff/orders/${o.id}/confirm-transfer`
    )
    await ctx.request.post(`${base}/api/review/staff/orders/${o.id}/advance`, {
      data: { to: "awaiting_payment" },
    })
    await openPage(page, `${base}/my/orders/${o.id}`, { waitUntil: "load" })
    const marks = await page
      .locator("[data-slot=history] li[data-reverse]")
      .allInnerTexts()
    const lines = await page.locator("[data-slot=history] li").count()
    if (
      lines !== 3 ||
      marks.length !== 1 ||
      // 무통장 주문이라 「입금 대기」(판단 가 · 2026-11-13 — 전에는 「결제 대기」)
      !/입금 대기\s*\(담당자 정정\)/.test(marks[0])
    )
      failures.push(`바로잡기 이력: ${lines}줄 · 되돌림 ${marks.join(" | ")}`)
  })
  await ctx.close()

  await section("3. 가입 — 승인", async () => {
    const c = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    await logIn(c, base, "acc-saebom")
    const p = await c.newPage()
    await openPage(p, `${base}/my/status`, { waitUntil: "load" })
    await press(p.locator('[data-staff^="승인"]'))
    await p.locator("[data-slot=status-approved]").waitFor({ timeout: 8000 })
    const me = await (await c.request.get(`${base}/api/me`)).json()
    await c.close()
    if (me.status !== "approved" || me.grade !== "A 등급")
      failures.push(`가입 승인: ${me.status} · ${me.grade}`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "견적서 보내기 → 도착 · 입금 확인 → 출고 준비 → 출고(송장) → 반품 완료 → 환불 완료 · 가입 승인 · 입금 확인 되돌리기 이력"
}
