// 동작 시험 — W8 개선 묶음 X-4 결제창 · 입금 안내(R40 · 11-① · R15). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 토스 결제창 자체(R39 · 단골-14 · R32)는 일반 빌드라 scripts/check-toss-window.mjs가 따로 본다(검토 모드는 목 결제 창)
// R40 결제창 주소를 무통장 주문으로 열면 「무통장 주문이라 카드 결제창이 없어요」 + 입금 안내 · 결제할 수 없는 그 밖의 주문은 상태에 맞는 사유 하나
// 11-① 무통장 입금 안내(주문 완료 · 주문 상세 · 결제창 주소)에 「입금자명에 주문번호(<번호>)를 입력해 주세요」
// R15 실패에서 돌아온 쪽: 사유(message)는 200자까지만 보낸다 · code가 없으면(토스가 보낸 주소가 아님) 결과를 보내지 않고 주문 완료로
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"

export const name = "W8 개선 X-4 결제창 · 입금 안내"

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
  const all = (await get("/api/orders?size=48")).items
  const detail = async (id) => get(`/api/orders/${id}`)
  const find = async (pred) => {
    for (const o of all) {
      const d = await detail(o.id)
      if (pred(d)) return d
    }
    return null
  }
  const text = async (sel) =>
    (await page.locator(sel).count())
      ? (await page.locator(sel).first().innerText()).replace(/\s+/g, " ")
      : ""

  const transfer = await find(
    (d) =>
      d.status === "awaiting_payment" &&
      d.payment.method === "transfer" &&
      d.payment.depositTo
  )

  await section("R40 무통장 주문의 결제창 주소", async () => {
    if (!transfer) throw new Error("무통장 입금 대기 주문이 없음")
    await openPage(page, `${base}/checkout/pay/${transfer.id}`, {
      waitUntil: "load",
    })
    const main = await text("main")
    if (!main.includes("무통장 주문이라 카드 결제창이 없습니다"))
      failures.push(`무통장 결제창 「${main.slice(0, 120)}」`)
    if (!(await page.locator("[data-slot=transfer-guide]").count()))
      failures.push("무통장 결제창에 입금 안내 칸 없음")
    if (main.includes("이미 결제됨 · 취소 · 기한 지남"))
      failures.push("사유를 셋 다 늘어놓음")
  })

  await section("R40 결제한 · 취소한 주문의 결제창 주소", async () => {
    for (const [pred, want] of [
      [(d) => d.status === "paid", "이미 결제한 주문입니다"],
      [(d) => d.status === "canceled", "취소된 주문입니다"],
    ]) {
      const o = await find(pred)
      if (!o) {
        failures.push(`${want} — 그런 주문이 없음`)
        continue
      }
      await openPage(page, `${base}/checkout/pay/${o.id}`, {
        waitUntil: "load",
      })
      const main = await text("main")
      if (!main.includes(want) || main.includes("이미 결제됨 · 취소"))
        failures.push(
          `${o.status} 결제창 「${main.slice(0, 120)}」(기대 「${want}」)`
        )
    }
  })

  await section("11-① 입금자명 안내 — 주문 완료 · 상세 · 결제창", async () => {
    if (!transfer) throw new Error("무통장 입금 대기 주문이 없음")
    const want = `입금자명에 주문번호(${transfer.number})를 입력해 주십시오`
    for (const p of [
      `/orders/${transfer.id}/complete`,
      `/my/orders/${transfer.id}`,
      `/checkout/pay/${transfer.id}`,
    ]) {
      await openPage(page, base + p, { waitUntil: "load" })
      const t = await text("[data-slot=transfer-guide]")
      if (!t.includes(want)) failures.push(`${p} 입금 안내에 「${want}」 없음`)
    }
  })

  const card = await find(
    (d) => d.payment.method === "card" && d.actions.includes("pay_card")
  )

  await section("R15 code 없는 실패 주소 — 결과를 보내지 않음", async () => {
    if (!card) throw new Error("카드 결제 대기 주문이 없음")
    const before = (await detail(card.id)).payment
    const sent = []
    const onReq = (r) => {
      if (r.method() === "POST" && /\/payments\/confirm/.test(r.url()))
        sent.push(r.url())
    }
    page.on("request", onReq)
    await openPage(page, `${base}/checkout/pay/${card.id}/fail`, {
      waitUntil: "load",
    })
    await page.waitForTimeout(1500)
    page.off("request", onReq)
    const after = (await detail(card.id)).payment
    if (sent.length) failures.push(`code 없이 결과를 보냄 ${sent.length}번`)
    if (after.failReason !== before.failReason)
      failures.push(`code 없이 사유가 바뀜 「${after.failReason}」`)
  })

  await section("R15 긴 실패 사유 — 200자까지", async () => {
    if (!card) throw new Error("카드 결제 대기 주문이 없음")
    const long = "가".repeat(260)
    await openPage(
      page,
      `${base}/checkout/pay/${card.id}/fail?code=REJECT_CARD_COMPANY&message=${encodeURIComponent(long)}`,
      { waitUntil: "load" }
    )
    await page
      .waitForURL((u) => /\/complete$/.test(u.pathname), { timeout: 10000 })
      .catch(() => {})
    const reason = (await detail(card.id)).payment.failReason ?? ""
    if (!reason || reason.length > 200)
      failures.push(`보낸 사유 ${reason.length}자(200자 이하)`)
  })

  await ctx.close()
  if (failures.length) throw new Error(failures.join(" / "))
  return "결제창 — 무통장 · 결제함 · 취소 사유 · 입금자명 안내 · 실패 사유 200자 · code 없는 실패 주소"
}
