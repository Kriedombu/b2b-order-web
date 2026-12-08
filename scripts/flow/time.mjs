// 동작 시험 — 시간 규칙(W1 단위 11) — 검토 막대의 목 시계로 화면에서 본다. check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1. 시간대가 다른 브라우저(로스앤젤레스)에서도 시각 · 기한이 한국 시간 그대로(A40 · 브라우저 점검 10) · 하이드레이션 경고 없음
// 2. 시계 +7일(검토 막대) — 단추 한 번에 기한 작업까지(W2 판정 1회차 9번): 카드 결제 대기(or-03) · 입금 대기(or-01)가 자동 취소 ·
//    다시 결제 · 바로 취소 단추가 사라진다 · 견적(qt-02 — 5일 남음)은 「유효기한 지남」 · 전환 없음 · 출고(or-06 — 반품 5일 남음)는 반품 단추 없음
//    (기한이 지났는데 작업 전인 틈의 카드 결제 막힘은 API 판정 표가 본다 · 재고 되돌림도)
// 3. 시계 되돌리기 → 실제 시각
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "시간 규칙(목 시계 + 기한 작업 · 한국 시간)"

// 화면 날짜 꼴(components/order/format.ts — 연도까지 · W8 개선 다-15): 「2026년 11월 7일 (토)」
const KST_PARTS = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  weekday: "short",
})
const KST = {
  format(d) {
    const p = Object.fromEntries(
      KST_PARTS.formatToParts(d).map((x) => [x.type, x.value])
    )
    return `${p.year}년 ${p.month}월 ${p.day}일 (${p.weekday})`
  },
}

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

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }

  await section("1. 다른 시간대 브라우저", async () => {
    const { ctx: c, page: p } = await open(browser, base, "acc-hanbit", {
      timezoneId: "America/Los_Angeles",
    })
    const errors = []
    // 아직 없는 화면(단위 12~15)을 미리 불러오다 나는 404는 세지 않는다 — 시각 차이로 나는 하이드레이션 경고 · 화면 오류만
    p.on(
      "console",
      (m) =>
        m.type() === "error" &&
        !m.text().startsWith("Failed to load resource") &&
        errors.push(m.text())
    )
    p.on("pageerror", (e) => errors.push(e.message))
    await openPage(p, `${base}/orders/or-01/complete`, { waitUntil: "load" })
    await p.waitForTimeout(500)
    const o = await (await c.request.get(`${base}/api/orders/or-01`)).json()
    const deadline = await p.locator("[data-slot=deposit-deadline]").innerText()
    const expected = `${KST.format(new Date(Date.parse(o.payment.deadline) - 1))} 24:00`
    const clock = await p.locator("[data-slot=clock-now]").innerText()
    const today = KST.format(new Date())
    await c.close()
    if (
      !deadline.includes(expected) ||
      !clock.startsWith(today) ||
      errors.length
    )
      failures.push(
        `시간대: 입금 기한 「${deadline}」(기대 ${expected}) · 검토 막대 시계 「${clock}」(${today}로 시작) · 브라우저 오류 ${errors.length}(${errors[0]?.slice(0, 80) ?? ""})`
      )
  })

  const { ctx, page } = await open(browser, base, "acc-hanbit")
  const get = async (path) => (await ctx.request.get(base + path)).json()
  const tools = page.locator("[data-slot=clock-tools]")

  await section("2. 시계 +7일 → 기한 작업도", async () => {
    await openPage(page, `${base}/orders/or-03/complete`, { waitUntil: "load" })
    const payBefore = await page.locator("[data-slot=pay-card]").count()
    await press(tools.getByRole("button", { name: "+7일" }))
    await tools.getByText("(+7일)").waitFor({ timeout: 8000 })
    // 단추 한 번에 시계를 옮기고 기한 작업까지 — 알림에 자동 취소 건수 · 화면이 「자동 취소」로
    const note = await tools
      .getByText(/7일 옮김 · 자동 취소 \d+건/)
      .innerText({ timeout: 8000 })
    const title = page.locator("[data-slot=done-title]")
    await title
      .filter({ hasText: ko.componentsOrderFormat.jadongChwiso })
      .waitFor({ timeout: 8000 })
    const pay = await page.locator("[data-slot=pay-card]").count()
    const card = await get("/api/orders/or-03")
    const transfer = await get("/api/orders/or-01")
    await openPage(page, `${base}/my/orders/or-01`, { waitUntil: "load" })
    const chip = await page.locator("[data-mark=status-auto_canceled]").count()
    const cancelBtn = await page.locator("[data-command=irreversible]").count()
    await openPage(page, `${base}/my/quotes`, { waitUntil: "load" })
    const qt02 = await page
      .locator("table tbody tr", {
        hasText: (await get("/api/quotes/qt-02")).number,
      })
      .locator("[data-mark]")
      .last()
      .getAttribute("data-mark")
    await openPage(page, `${base}/my/quotes/qt-02`, { waitUntil: "load" })
    const convert = await page.locator("[data-slot=convert]").count()
    await openPage(page, `${base}/my/orders/or-06`, { waitUntil: "load" })
    const returnBtn = await page
      .locator("[data-command=request-return]")
      .count()
    if (
      !payBefore ||
      pay ||
      card.status !== "auto_canceled" ||
      transfer.status !== "auto_canceled" ||
      transfer.payment.status !== "canceled" ||
      !chip ||
      cancelBtn ||
      qt02 !== "status-expired" ||
      convert ||
      returnBtn
    )
      failures.push(
        `+7일: 알림 「${note}」 · 결제 단추 ${payBefore} → ${pay} · 카드 주문 ${card.status} · 무통장 주문 ${transfer.status}/${transfer.payment.status} · 상세 표시 ${chip} · 바로 취소 단추 ${cancelBtn} · qt-02 ${qt02} · 전환 ${convert} · 반품 단추 ${returnBtn}`
      )
  })

  await section("3. 시계 되돌리기", async () => {
    await press(tools.getByRole("button", { name: "시계 되돌리기" }))
    await tools
      .getByText("(+7일)")
      .waitFor({ state: "detached", timeout: 8000 })
    const clock = await page.locator("[data-slot=clock-now]").innerText()
    if (!clock.startsWith(KST.format(new Date())))
      failures.push(`되돌린 시계 「${clock}」`)
  })
  await ctx.close()

  if (failures.length) throw new Error(failures.join(" / "))
  return "다른 시간대도 한국 시간 · 시계 +7일 한 번에 자동 취소(카드 · 무통장) · 견적 기한 지남 · 반품 기한 지남 · 시계 되돌리기"
}
