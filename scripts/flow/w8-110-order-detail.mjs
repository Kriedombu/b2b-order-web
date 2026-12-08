// 동작 시험 — 계약 1.10.0 주문 상세(6-① · 6-② · R16 · 단골-08 · ⑮ · 단골-15 · 마-11 · W10). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1. 「요청 거두기」(열린 취소 요청 — 확인 창) → 결제 완료로 · 지난 요청 결과 「거뒀어요」 · 이력 「요청 거둠」 · 다시 「취소 요청」 버튼
// 2. 지난 요청 결과 — 담당자 거절(검토 상태 ?state=claim-rejected — 어드민 연산이라 목에서 만들 수 없다): 「거절」 · 사유 · 이력 「요청 거절」
// 3. 환불 계좌 변경(무통장 환불 대기 or-12) — 확인 창 · 은행 선택 · 현재 비밀번호(다시 확인) → 새 계좌(가린 번호)
// 4. 환불 금액 · 일시 — 무통장 취소 → 환불 완료 뒤 결제 칸에 금액 · 일시 · 이력 「환불 완료」
// 5. 카드 영수증 — 새 카드 결제(목 결제 성공)면 「카드 영수증 보기」(새 창 · receiptUrl) · 옛 결제(or-07)는 없음
// 6. 이력 「송장 정보 수정」(검토 상태 ?state=shipment-updated) · 7. 송장번호 복사 버튼(조회 링크는 그대로)
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "1.10.0 주문 상세(요청 결과 · 거두기 · 환불 계좌 · 환불 · 영수증 · 이력 · 송장 복사)"

const REFUND = {
  bank: "국민은행",
  number: "111-222222-33333",
  holder: "한빛물산",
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
  const chromium = browser.browserType().name() === "chromium"
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (chromium)
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: base,
    })
  if (!(await logIn(ctx, base, "acc-hanbit")))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  const get = async (p) => (await ctx.request.get(base + p)).json()
  const post = (p, data) =>
    ctx.request.post(base + p, {
      data,
      headers: { "idempotency-key": crypto.randomUUID() },
    })
  const staff = (p, data) =>
    ctx.request.post(`${base}/api/review/${p}`, { data })
  const history = async () =>
    (await page.locator("[data-slot=history]").innerText()).replace(/\s+/g, " ")
  const won = (n) => `${n.toLocaleString("ko-KR")}원`

  await section("1 요청 거두기(or-10)", async () => {
    await openPage(page, `${base}/my/orders/or-10`, { waitUntil: "load" })
    const o = await get("/api/orders/or-10")
    const btn = page.getByRole("button", {
      name: `주문 ${o.number} 취소 요청 거두기`,
    })
    if (!(await btn.count())) {
      failures.push(
        "「요청 거두기」 버튼(접근 이름 「주문 ○ 취소 요청 거두기」) 없음"
      )
      return
    }
    await press(btn)
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    await press(
      dialog.getByRole("button", {
        name: ko.componentsOrdersOrderActions.yocheongGeodugi,
      })
    )
    await page
      .locator("[data-mark=status-paid]")
      .first()
      .waitFor({ timeout: 10000 })
    const last = page.locator("[data-slot=last-claim]")
    if (!(await last.count()) || !/거두었/.test(await last.innerText()))
      failures.push("지난 요청 결과에 「거두었습니다」 없음")
    if (!/요청 거둠/.test(await history()))
      failures.push("이력에 「요청 거둠」 없음")
    if (!(await page.locator("[data-command=request-cancel]").count()))
      failures.push("거둔 뒤 「취소 요청」 버튼이 없음")
  })

  await section("2 담당자 거절 결과(?state=claim-rejected)", async () => {
    await openPage(page, `${base}/my/orders/or-15?state=claim-rejected`, {
      waitUntil: "load",
    })
    const last = page.locator("[data-slot=last-claim]")
    const t = (await last.count()) ? await last.innerText() : ""
    if (!/거절/.test(t) || !/사유/.test(t))
      failures.push(`지난 요청 결과 「${t.slice(0, 60)}」(거절 · 사유)`)
    if (!/요청 거절/.test(await history()))
      failures.push("이력에 「요청 거절」 없음")
  })

  await section("3 환불 계좌 변경(or-12)", async () => {
    await openPage(page, `${base}/my/orders/or-12`, { waitUntil: "load" })
    const o = await get("/api/orders/or-12")
    const btn = page.getByRole("button", {
      name: `주문 ${o.number} 환불 계좌 변경`,
    })
    if (!(await btn.count())) {
      failures.push("「환불 계좌 변경」 버튼 없음")
      return
    }
    await press(btn)
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    await press(dialog.getByRole("button", { name: /은행\*?$/ }))
    await press(page.getByRole("option", { name: "신한은행", exact: true }))
    await dialog.locator("input[name=holder]").fill("한빛물산")
    await dialog.locator("input[name=number]").fill("333-444444-55555")
    // 비밀번호 없이 → 막힘
    await press(dialog.locator("[data-command=refund-account-confirm]"))
    await page.waitForTimeout(400)
    if (!(await dialog.isVisible())) failures.push("비밀번호 없이 창이 닫힘")
    await dialog.locator("input[name=password]").fill("test1234")
    await press(dialog.locator("[data-command=refund-account-confirm]"))
    await dialog.waitFor({ state: "hidden", timeout: 10000 })
    const claim = page.locator("[data-slot=claim]")
    await claim.getByText(/신한은행/).waitFor({ timeout: 8000 })
    const after = await get("/api/orders/or-12")
    if (after.claim?.refundAccount?.bank !== "신한은행")
      failures.push(`저장된 은행 ${after.claim?.refundAccount?.bank}`)
  })

  await section("4 환불 금액 · 일시(or-04)", async () => {
    await post("/api/orders/or-04/cancel-request", {
      reason: "환불 칸 시험",
      refundAccount: REFUND,
    })
    await staff("staff/orders/or-04/advance", { to: "canceled" })
    await staff("staff/orders/or-04/advance", { to: "refunded" })
    const o = await get("/api/orders/or-04")
    await openPage(page, `${base}/my/orders/or-04`, { waitUntil: "load" })
    const box = page.locator("[data-slot=refund-info]")
    const t = (await box.count()) ? await box.innerText() : ""
    if (!t.includes(won(o.payment.refundAmount ?? 0)) || !/환불 일시/.test(t))
      failures.push(
        `환불 칸 「${t.slice(0, 80)}」(금액 ${won(o.payment.refundAmount ?? 0)} · 환불 일시)`
      )
    if (!/환불 완료/.test(await history()))
      failures.push("이력에 「환불 완료」 없음")
  })

  await section("5 카드 영수증(or-03 새 결제 · or-07 옛 결제)", async () => {
    const o = await get("/api/orders/or-03")
    await post("/api/orders/or-03/payments/confirm", {
      result: "success",
      amount: o.total,
    })
    const paid = await get("/api/orders/or-03")
    await openPage(page, `${base}/my/orders/or-03`, { waitUntil: "load" })
    const link = page.locator("[data-slot=card-receipt]")
    // 백엔드 벌(API_BACKEND_URL)은 결제 키 없는 시험 결제라 영수증이 null일 수 있다 — 그때는 링크가 없어야 맞다
    if (paid.payment.receiptUrl === null && process.env.API_BACKEND_URL) {
      if (await link.count()) failures.push("영수증 주소가 없는데 링크가 있음")
    } else if (!(await link.count())) failures.push("카드 영수증 링크 없음")
    else {
      if ((await link.getAttribute("href")) !== paid.payment.receiptUrl)
        failures.push(`영수증 주소 ${await link.getAttribute("href")}`)
      if ((await link.getAttribute("target")) !== "_blank")
        failures.push("영수증이 새 창이 아님")
      if (!/새 창/.test(await link.innerText()))
        failures.push("영수증 링크에 「새 창」 안내 없음")
    }
    await openPage(page, `${base}/my/orders/or-07`, { waitUntil: "load" })
    if (await page.locator("[data-slot=card-receipt]").count())
      failures.push("옛 카드 결제(or-07)에 영수증 링크")
  })

  await section("6 · 7 송장(or-06)", async () => {
    await openPage(page, `${base}/my/orders/or-06?state=shipment-updated`, {
      waitUntil: "load",
    })
    if (!/송장 정보 수정/.test(await history()))
      failures.push("이력에 「송장 정보 수정」 없음")
    const o = await get("/api/orders/or-06")
    const no = o.shipment.trackingNo
    const copy = page.getByRole("button", { name: `송장번호 ${no} 복사` })
    if (!(await copy.count())) {
      failures.push("송장번호 복사 버튼 없음")
      return
    }
    if (!(await page.locator("[data-slot=tracking] a[target=_blank]").count()))
      failures.push("배송 조회 링크가 사라짐")
    await press(copy)
    // 결과는 알림(6차 고침 29 — 버튼 옆 글 대신)
    const said = page
      .locator(".toast-region .toast")
      .filter({ hasText: /복사/ })
    await said.first().waitFor({ timeout: 5000 })
    if (!/송장번호를 복사했습니다/.test(await said.first().innerText()))
      failures.push(`복사 안내 「${await said.first().innerText()}」`)
    if (chromium) {
      const clip = await page.evaluate(() => navigator.clipboard.readText())
      if (clip !== no) failures.push(`클립보드 「${clip}」(기대 ${no})`)
    }
  })

  await ctx.close()
  if (failures.length) throw new Error(failures.join(" / "))
  return "1.10.0 주문 상세 — 거두기 · 거절 결과 · 환불 계좌 · 환불 칸 · 영수증 · 이력 · 송장 복사"
}
