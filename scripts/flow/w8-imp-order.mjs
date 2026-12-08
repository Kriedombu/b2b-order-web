// 동작 시험 — W8 개선 묶음 X-5 주문 상세 · 명령 · 장바구니(다-01 · 다-02 · 다-05 · ③ · ⑮ · 단골-20 · 단골-02 · 처음-18). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 다-01 바로 취소 확인에 결제 금액 · 다-02 반품 창에 「단순 변심 반품의 택배비는 거래처 부담 · 상품 대금은 전액 환불」 ·
// 다-05 출고된 주문에 취소 요청 → 409 NOT_REQUESTABLE 글에 「반품 요청」 · ③ 출고 전 주문 상세 배송 칸에 「배송지를 바꾸려면 출고 전에 취소 뒤 다시 주문해 주세요」 ·
// ⑮ 담당자가 처리한 취소 — 상태 칩 「취소」 하나 + 결제 상태(환불 대기 → 환불 완료)가 함께 ·
// 단골-20 · 단골-02 재주문 알림에 「전에 담아 둔 품목 N개도 함께 있어요」 · 「지난 주문보다 단가가 바뀐 품목 N개」(N은 시험이 장바구니 · 주문에서 따로 셈) ·
// 처음-18 장바구니 줄 삭제 → 「삭제했어요」 + 「되돌리기」 → 같은 수량으로 돌아옴
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W8 개선 X-5 주문 상세 · 명령 · 장바구니"

const wonText = (n) => `${n.toLocaleString("ko-KR")}원`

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
  const post = (p, data) =>
    ctx.request.post(base + p, {
      data,
      headers: { "idempotency-key": crypto.randomUUID() },
    })
  const find = async (pred) => {
    for (const o of (await get("/api/orders?size=48")).items) {
      const d = await get(`/api/orders/${o.id}`)
      if (pred(d)) return d
    }
    return null
  }
  const dialogText = async () => {
    const d = page.getByRole("alertdialog")
    await d.waitFor({ timeout: 8000 })
    return (await d.innerText()).replace(/\s+/g, " ")
  }

  await section("다-01 바로 취소 확인에 금액", async () => {
    const o = await find((d) => d.actions.includes("cancel"))
    if (!o) throw new Error("바로 취소할 수 있는 주문이 없음")
    await openPage(page, `${base}/my/orders/${o.id}`, { waitUntil: "load" })
    await press(page.locator("[data-command=irreversible]").first())
    const t = await dialogText()
    if (!t.includes(wonText(o.totals.total)))
      failures.push(
        `바로 취소 확인에 금액 ${wonText(o.totals.total)} 없음 「${t.slice(0, 100)}」`
      )
    await page.keyboard.press("Escape")
  })

  await section("다-02 반품 창 택배비 · 환불", async () => {
    const o = await find((d) => d.actions.includes("request_return"))
    if (!o) throw new Error("반품 요청할 수 있는 주문이 없음")
    await openPage(page, `${base}/my/orders/${o.id}`, { waitUntil: "load" })
    await press(page.locator("[data-command=request-return]"))
    const t = await dialogText()
    for (const w of [
      "단순 변심 반품의 택배비는 거래처 부담",
      "상품 대금은 전액 환불",
    ])
      if (!t.includes(w)) failures.push(`반품 창에 「${w}」 없음`)
    await page.keyboard.press("Escape")
  })

  await section("다-05 출고된 주문의 취소 요청 거절 글", async () => {
    const o = await find((d) => d.status === "shipped")
    if (!o) throw new Error("출고된 주문이 없음")
    const r = await post(`/api/orders/${o.id}/cancel-request`, {
      reason: "취소하고 싶어요",
      refundAccount:
        o.payment.method === "transfer"
          ? { bank: "국민은행", number: "123-456-7890", holder: "김하나" }
          : null,
    })
    const b = await r.json()
    if (r.status() !== 409 || b.code !== "NOT_REQUESTABLE")
      failures.push(
        `출고된 주문 취소 요청 ${r.status()} ${b.code}(기대 409 NOT_REQUESTABLE)`
      )
    else if (!String(b.detail).includes(ko.appMyOrdersIdPage.banpumYocheong))
      failures.push(`NOT_REQUESTABLE 글에 「반품 요청」 없음 「${b.detail}」`)
  })

  await section("③ 출고 전 배송지 안내", async () => {
    const o = await find((d) => d.status === "paid")
    if (!o) throw new Error("결제 완료 주문이 없음")
    await openPage(page, `${base}/my/orders/${o.id}`, { waitUntil: "load" })
    const t = (await page.locator("main").innerText()).replace(/\s+/g, " ")
    if (!t.includes("배송지를 바꾸려면 출고 전에 취소 뒤 다시 주문해 주십시오"))
      failures.push("출고 전 주문 상세에 배송지 바꾸기 안내 없음")
  })

  await section("⑮ 담당자 취소 — 상태 하나 + 결제 상태", async () => {
    const o = await find((d) => d.status === "cancel_requested")
    if (!o) throw new Error("취소 요청 주문이 없음")
    const r = await post(`/api/review/staff/orders/${o.id}/advance`, {
      to: "canceled",
    })
    if (r.status() !== 204) throw new Error(`담당자 취소 ${r.status()}`)
    const pay = (await get(`/api/orders/${o.id}`)).payment.status
    const label = {
      refund_pending: ko.componentsOrderFormat.hwanbulDaegi,
      canceled: ko.componentsOrderFormat.gyeoljeChwiso,
    }[pay]
    for (const [step, want] of [
      ["취소 직후", label],
      ["환불 뒤", ko.appMyOrdersIdPage.hwanbulWanryo],
    ]) {
      if (step === "환불 뒤") {
        if (pay !== "refund_pending") break
        const rr = await post(`/api/review/staff/orders/${o.id}/advance`, {
          to: "refunded",
        })
        if (rr.status() !== 204) throw new Error(`환불 완료 ${rr.status()}`)
      }
      await openPage(page, `${base}/my/orders/${o.id}`, { waitUntil: "load" })
      const chips = await page
        .locator("main [data-mark^=status-]")
        .allInnerTexts()
      const head = (
        await page.locator("main h1").locator("xpath=../..").innerText()
      ).replace(/\s+/g, " ")
      if (chips.length !== 1 || chips[0].trim() !== ko.common.chwiso)
        failures.push(
          `${step} 상태 칩 「${chips.join(" · ")}」(기대 「취소」 하나)`
        )
      if (!head.includes(want))
        failures.push(`${step} 머리에 결제 상태 「${want}」 없음 「${head}」`)
    }
  })

  await section("단골-20 · 단골-02 재주문 알림", async () => {
    const o = await find(
      (d) => d.actions.includes("reorder") && d.status === "shipped"
    )
    if (!o) throw new Error("재주문할 수 있는 출고 주문이 없음")
    const mine = new Set(o.lines.map((l) => l.productId))
    // 장바구니에 이 주문에 없는 품목 하나만 남김
    for (const l of (await get("/api/cart")).lines)
      await post(`/api/cart/lines/${l.product.id}/remove`)
    const other = ["tp-0301", "ml-0203", "fm-0501"].find((p) => !mine.has(p))
    const qty = (await get(`/api/products/${other}`)).moq ?? 1
    const add = await post("/api/cart/lines", {
      lines: [{ productId: other, quantity: qty }],
    })
    if (add.status() !== 200)
      throw new Error(`장바구니에 ${other} 담기 ${add.status()}`)
    // 이 주문 품목 하나의 단가를 바꿈
    const changed = o.lines[0]
    await post("/api/review/staff/prices", {
      productId: changed.productId,
      accountId: "acc-hanbit",
      contractPrice: changed.packPrice + 1230,
    })
    await openPage(page, `${base}/my/orders/${o.id}`, { waitUntil: "load" })
    await press(page.locator("[data-command=reorder]"))
    const slot = page.locator("[data-slot=command-result-slot]")
    await slot
      .getByText(/담았습니다|담지 못했습니다/)
      .first()
      .waitFor({ timeout: 8000 })
    const t = (await slot.innerText()).replace(/\s+/g, " ")
    const cart = (await get("/api/cart")).lines
    const prior = cart.filter((l) => !mine.has(l.product.id)).length
    const diff = o.lines.filter((l) => {
      const c = cart.find((x) => x.product.id === l.productId)
      return c && c.product.price && c.product.price.packPrice !== l.packPrice
    }).length
    if (!t.includes(`전에 담아 둔 품목 ${prior}개도 함께 있습니다`))
      failures.push(
        `재주문 알림에 「전에 담아 둔 품목 ${prior}개」 없음 「${t.slice(0, 160)}」`
      )
    if (!diff || !t.includes(`지난 주문보다 단가가 바뀐 품목 ${diff}개`))
      failures.push(
        `재주문 알림에 「단가가 바뀐 품목 ${diff}개」 없음 「${t.slice(0, 160)}」`
      )
  })

  await section("처음-18 장바구니 줄 삭제 · 되돌리기", async () => {
    const lines = (await get("/api/cart")).lines
    if (!lines.length)
      await post("/api/cart/lines", {
        lines: [{ productId: "bx-0101", quantity: 2 }],
      })
    const cart = (await get("/api/cart")).lines
    const target = cart[0]
    await openPage(page, `${base}/cart`, { waitUntil: "load" })
    const row = page.locator(`[data-line="${target.product.id}"]`)
    await press(row.getByRole("button", { name: /삭제$/ }))
    await row.waitFor({ state: "detached", timeout: 8000 })
    const notice = page.locator("[data-slot=cart-removed]")
    const nt = (await notice.count())
      ? (await notice.innerText()).replace(/\s+/g, " ")
      : ""
    if (!nt.includes("삭제했습니다"))
      failures.push(`삭제 알림 「${nt}」(기대 「삭제했습니다」)`)
    const undo = page.getByRole("button", {
      name: ko.componentsCartCartView.doedolrigi,
    })
    if (!(await undo.count())) {
      failures.push("「되돌리기」 단추 없음")
    } else {
      await press(undo)
      await row.waitFor({ timeout: 8000 }).catch(() => {})
      const back = (await get("/api/cart")).lines.find(
        (l) => l.product.id === target.product.id
      )
      if (!back || back.quantity !== target.quantity)
        failures.push(
          `되돌린 줄 ${back ? back.quantity : "없음"}(기대 ${target.quantity}묶음)`
        )
      if (!(await row.count())) failures.push("되돌린 줄이 화면에 없음")
    }
  })

  await ctx.close()
  if (failures.length) throw new Error(failures.join(" / "))
  return "주문 상세 · 명령 · 장바구니 — 취소 금액 · 반품 택배비 · 거절 글 · 배송지 안내 · 담당자 취소 · 재주문 알림 · 삭제 되돌리기"
}
