// 동작 시험 — U11 주문 내역 · U12 주문 상세 · U13 취소 · 반품 요청(W1 단위 10 — 명령 흐름). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 한빛의 목 주문(or-01~15 — 상태 아홉 · 결제 여섯)에서:
// 1. 내역: 첫 쪽 = API · 상태 링크(출고) = API · 기간 폼(자바스크립트 없이 보내지는 GET) = API
// 2. 상세(or-06 출고 · 무통장): 확정 단가 = 주문 줄(공급가를 바꿔도 그대로 — A7) · 송장 + 택배사 조회 링크(새 창 — A15) · 반품 기한 · 단추는 actions대로 · 인쇄에서 단추가 빠진다
// 3. 반품 요청 창(U13): 빈 사유 · 환불 계좌 없음 → 칸 사유 · 주문 그대로 → 채우면 반품 요청 · 상태 · 요청 칸
// 4. 취소 요청(or-04 결제 완료 · 무통장) 중 끊김 → 「다시 시도」 → 같은 Idempotency-Key · 한 번만(브라우저 점검 11)
// 5. 바로 취소(or-01 입금 대기): 되돌릴 수 없는 확인 창 → 취소 · 재고가 돌아온다(A27)
// 5-1. 낡은 상세(B15 · G60-a): 입금 대기로 연 주문이 그사이 출고되면 「주문 취소」 → 안내에 없는 「취소 요청」을 부르지 않고 새로고침을 말한다 · 다시 읽은 화면엔 취소 단추 없음 · 출고 상태
// 6. 반품 불가(or-14) · 기한 지남(or-07): 반품 단추 없음 + 안내
// 7. 재주문(내역 줄): 알림 + 장바구니 링크 · 머리글 장바구니 수 = API
// 8. 남의 주문(다온이 or-01) 404 · 손님 로그인 안내
import { AGREED } from "../lib/agreements.mjs"
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "U11 주문 내역 · U12 주문 상세 · U13 취소 · 반품 요청"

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
  const { ctx, page } = await open(browser, base, "acc-hanbit")
  const get = async (path) => (await ctx.request.get(base + path)).json()
  const post = (path, data) => ctx.request.post(base + path, { data })
  const tableRows = () => page.locator("table tbody tr").count()

  await section("1. 내역 · 상태 · 기간", async () => {
    await openPage(page, `${base}/my/orders`, { waitUntil: "load" })
    const api = await get("/api/orders?size=10")
    const shown = await tableRows()
    await press(
      page
        .getByRole("navigation", { name: ko.appMyOrdersPage.jumunSangtae })
        .getByRole("link", {
          name: ko.componentsHomeHomeSections.chulgoWanryo,
          exact: true,
        })
    )
    await page.waitForURL(/status=shipped/, { timeout: 8000 })
    const shipped = await tableRows()
    const apiShipped = (await get("/api/orders?status=shipped&size=48")).total
    // 기간: 오늘(한국 날짜)만
    const today = new Date(Date.now() + 9 * 3_600_000)
      .toISOString()
      .slice(0, 10)
    const { ctx: c, page: p } = await open(browser, base, "acc-hanbit", {
      javaScriptEnabled: false,
    })
    await openPage(p, `${base}/my/orders`, { waitUntil: "load" })
    await p.locator("input[name=from]").fill(today)
    await p.locator("input[name=to]").fill(today)
    await press(
      p.getByRole("button", { name: ko.appMyOrdersPage.giganJeokyong })
    )
    await p.waitForURL(/from=/, { timeout: 8000 })
    const url = p.url()
    const periodRows = await p.locator("table tbody tr").count()
    await c.close()
    const apiPeriod = (
      await get(`/api/orders?from=${today}&to=${today}&size=48`)
    ).total
    if (
      shown !== api.items.length ||
      shipped !== apiShipped ||
      !url.includes(`to=${today}`) ||
      periodRows !== Math.min(apiPeriod, 10)
    )
      failures.push(
        `내역: 첫 쪽 ${shown}(API ${api.items.length}) · 출고 ${shipped}(API ${apiShipped}) · 기간 주소 ${url.split("?")[1]} · 기간 줄 ${periodRows}(API ${apiPeriod})`
      )
  })

  await section("2. 상세 — 확정 단가 · 송장 · 단추 · 인쇄", async () => {
    const o = await get("/api/orders/or-06")
    await post("/api/review/staff/prices", {
      productId: o.lines[0].productId,
      accountId: "acc-hanbit",
      contractPrice: o.lines[0].packPrice + 3000,
    })
    await openPage(page, `${base}/my/orders/or-06`, { waitUntil: "load" })
    const prices = await page
      .locator("table [data-slot=fixed-price]")
      .evaluateAll((ps) =>
        ps.map((p) => Number(p.textContent.replace(/[^\d]/g, "")))
      )
    const link = page.locator("[data-slot=tracking] a")
    const href = await link.getAttribute("href")
    const target = await link.getAttribute("target")
    const note = await page.locator("[data-slot=return-note]").innerText()
    const buttons = await page
      .locator("[data-slot=order-actions] [data-command]")
      .evaluateAll((bs) => bs.map((b) => b.dataset.command).sort())
    await page.emulateMedia({ media: "print" })
    const actionsInPrint = await page
      .locator("[data-slot=order-actions]")
      .isVisible()
    await page.emulateMedia({ media: "screen" })
    if (
      JSON.stringify(prices) !==
        JSON.stringify(o.lines.map((l) => l.packPrice)) ||
      href !== o.shipment.trackingUrl ||
      target !== "_blank" ||
      !note.includes(ko.appMyOrdersIdPage.kkajiSincheonghalSu) ||
      JSON.stringify(buttons) !==
        JSON.stringify(["reorder", "request-return"]) ||
      actionsInPrint
    )
      failures.push(
        `상세: 단가 ${prices}(주문 ${o.lines.map((l) => l.packPrice)}) · 조회 ${href}/${target} · 반품 안내 「${note}」 · 단추 ${buttons} · 인쇄에 단추 ${actionsInPrint}`
      )
  })

  await section("3. 반품 요청 창", async () => {
    await press(page.locator("[data-command=request-return]"))
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    await press(dialog.locator("[data-command=claim-confirm]"))
    const errs = await dialog.locator(".text-danger-soft-foreground").count()
    const still = (await get("/api/orders/or-06")).status
    await dialog.locator("textarea[name=reason]").fill("박스 규격이 맞지 않음")
    // 은행은 설정 목록에서 선택(계약 1.10.0 · 결정 ⑭ — components/kit/bank-field.tsx)
    await press(dialog.getByRole("button", { name: /은행\*?$/ }))
    await press(page.getByRole("option", { name: "국민은행", exact: true }))
    await dialog.locator("input[name=holder]").fill("한빛물산")
    await dialog.locator("input[name=number]").fill("123-456-789012")
    await press(dialog.locator("[data-command=claim-confirm]"))
    await dialog.waitFor({ state: "detached", timeout: 8000 })
    await page
      .locator("[data-command=result][data-result=success]")
      .waitFor({ timeout: 8000 })
    await page.locator("[data-slot=claim]").waitFor({ timeout: 8000 })
    const after = await get("/api/orders/or-06")
    const chip = await page
      .locator("[data-mark=status-return_requested]")
      .count()
    if (
      errs < 4 ||
      still !== "shipped" ||
      after.status !== "return_requested" ||
      // 거래처 응답은 가린 번호 — 끝 4자리만(계약 1.8.0 RefundAccount · B09)
      after.claim?.refundAccount?.number !== "***-***-**9012" ||
      after.claim?.refundAccount?.masked !== true ||
      !chip
    )
      failures.push(
        `반품 요청: 빈 칸 사유 ${errs}(≥4) · 보내기 전 ${still} · 뒤 ${after.status} · 환불 계좌 ${after.claim?.refundAccount?.number} · 상태 표시 ${chip}`
      )
  })

  await section("4. 취소 요청 끊김 → 같은 키", async () => {
    await openPage(page, `${base}/my/orders/or-04`, { waitUntil: "load" })
    const keys = []
    let first = true
    let firstStatus = 0
    const route = "**/api/orders/or-04/cancel-request"
    await page.route(route, async (r) => {
      keys.push(r.request().headers()["idempotency-key"])
      if (!first) return r.continue()
      first = false
      firstStatus = (await r.fetch()).status()
      await r.abort("connectionreset")
    })
    await press(page.locator("[data-command=request-cancel]"))
    const dialog = page.getByRole("alertdialog")
    await dialog.locator("textarea[name=reason]").fill("발주 착오")
    // 은행은 설정 목록에서 선택(계약 1.10.0 · 결정 ⑭ — components/kit/bank-field.tsx)
    await press(dialog.getByRole("button", { name: /은행\*?$/ }))
    await press(page.getByRole("option", { name: "국민은행", exact: true }))
    await dialog.locator("input[name=holder]").fill("한빛물산")
    await dialog.locator("input[name=number]").fill("123-456-789012")
    await press(dialog.locator("[data-command=claim-confirm]"))
    await dialog
      .getByRole("button", { name: ko.common.dasiSido })
      .waitFor({ timeout: 8000 })
    await press(dialog.locator("[data-command=claim-confirm]"))
    await dialog.waitFor({ state: "detached", timeout: 8000 })
    await page.unroute(route)
    const after = await get("/api/orders/or-04")
    if (
      firstStatus !== 200 ||
      keys.length !== 2 ||
      keys[0] !== keys[1] ||
      after.status !== "cancel_requested" ||
      after.history.filter((h) => h.status === "cancel_requested").length !== 1
    )
      failures.push(
        `취소 요청 끊김: 첫 응답 ${firstStatus} · 키 ${keys.join(" / ")} · 상태 ${after.status} · 이력 ${after.history.map((h) => h.status)}`
      )
  })

  await section("5. 바로 취소", async () => {
    const o = await get("/api/orders/or-01")
    const pid = o.lines[0].productId
    const stockOf = async () => (await get(`/api/products/${pid}`)).stock
    await openPage(page, `${base}/my/orders/or-01`, { waitUntil: "load" })
    await press(page.locator("[data-command=irreversible]"))
    const dialog = page.getByRole("alertdialog")
    const text = await dialog.innerText()
    await press(dialog.locator("[data-command=irreversible-confirm]"))
    await page
      .locator("[data-command=result][data-result=success]")
      .waitFor({ timeout: 8000 })
    await page.locator("[data-mark=status-canceled]").waitFor({ timeout: 8000 })
    const after = await get("/api/orders/or-01")
    const cancelLeft = await page.locator("[data-command=irreversible]").count()
    if (
      !text.includes("되돌릴 수 없습니다") ||
      after.status !== "canceled" ||
      after.payment.status !== "canceled" ||
      cancelLeft ||
      !(await stockOf())
    )
      failures.push(
        `바로 취소: 확인 창 「${text.replace(/\s+/g, " ").slice(0, 60)}」 · ${after.status}/${after.payment.status} · 취소 단추 남음 ${cancelLeft}`
      )
  })

  await section("5-1. 낡은 상세에서 바로 취소", async () => {
    // 한빛 목 장바구니에는 주문할 수 없는 줄이 있다 — 비우고 한 줄만
    for (const l of (await get("/api/cart")).lines)
      await post(`/api/cart/lines/${l.product.id}/remove`)
    await post("/api/cart/lines", {
      lines: [{ productId: "bx-0101", quantity: 2 }],
    })
    const cart = await get("/api/cart")
    const placed = await post("/api/orders", {
      source: { kind: "cart" },
      agreements: AGREED, // 계약 1.10.0 R07 — 주문 약관 동의 필수
      shipping: {
        receiver: "김하나",
        phone: "010-0000-0001",
        zip: "10010",
        address: "경기도 김포시 견본로 12",
        detail: null,
      },
      payMethod: "transfer",
      expectedTotal: cart.totals.total,
      expectedLines: cart.lines.map((l) => ({
        productId: l.product.id,
        quantity: l.quantity,
        packPrice: l.product.price?.packPrice ?? 0,
      })),
    })
    if (placed.status() !== 201) throw new Error(`시험 주문 ${placed.status()}`)
    const id = (await placed.json()).id
    await openPage(page, `${base}/my/orders/${id}`, { waitUntil: "load" })
    // 그사이 담당자가 입금 확인 → 출고 준비 → 출고
    await post(`/api/review/staff/orders/${id}/confirm-transfer`)
    await post(`/api/review/staff/orders/${id}/advance`, { to: "preparing" })
    await post(`/api/review/staff/orders/${id}/advance`, {
      to: "shipped",
      shipment: { carrier: "CJ대한통운", trackingNo: "123456789012" },
    })
    await press(page.locator("[data-command=irreversible]"))
    await press(
      page
        .getByRole("alertdialog")
        .locator("[data-command=irreversible-confirm]")
    )
    const result = page.locator("[data-command=result][data-result=error]")
    await result.waitFor({ timeout: 8000 })
    const text = await result.innerText()
    await page.locator("[data-mark=status-shipped]").waitFor({ timeout: 8000 })
    const cancelLeft = await page.locator("[data-command=irreversible]").count()
    const now = await get(`/api/orders/${id}`)
    if (
      text.includes(ko.appMyOrdersIdPage.chwisoYocheong) ||
      !text.includes(ko.componentsCheckoutTossPayWindow.saerogochim) ||
      cancelLeft ||
      now.status !== "shipped" ||
      now.actions.includes("cancel")
    )
      failures.push(
        `낡은 상세 바로 취소: 「${text.replace(/\s+/g, " ")}」(「취소 요청」 없이 · 새로고침) · 취소 단추 남음 ${cancelLeft} · ${now.status} · ${now.actions}`
      )
  })

  await section("6. 반품 불가 · 기한 지남", async () => {
    await openPage(page, `${base}/my/orders/or-14`, { waitUntil: "load" })
    const blocked = await page.locator("[data-slot=return-note]").innerText()
    const btn14 = await page.locator("[data-command=request-return]").count()
    const mark = await page.locator("table [data-mark=non-returnable]").count()
    await openPage(page, `${base}/my/orders/or-07`, { waitUntil: "load" })
    const over = await page.locator("[data-slot=return-note]").innerText()
    const btn07 = await page.locator("[data-command=request-return]").count()
    if (
      !blocked.includes("반품할 수 없는") ||
      btn14 ||
      !mark ||
      !over.includes("기한이 지났습니다") ||
      btn07
    )
      failures.push(
        `반품 불가 「${blocked}」 · 단추 ${btn14} · 표시 ${mark} / 기한 지남 「${over}」 · 단추 ${btn07}`
      )
  })

  await section("7. 재주문", async () => {
    await openPage(page, `${base}/my/orders?status=shipped`, {
      waitUntil: "load",
    })
    await press(
      page
        .locator("table")
        .getByRole("button", { name: ko.common.jumun2 })
        .first()
    )
    const result = page.locator("[data-command=result]")
    await result.waitFor({ timeout: 8000 })
    const link = await result.locator('a[href="/cart"]').count()
    const cart = await get("/api/cart")
    await page
      .locator('header a[href="/cart"]')
      .filter({ hasText: `장바구니 ${cart.lines.length}개` })
      .waitFor({ timeout: 8000 })
      .catch(() => {})
    const header = await page.locator('header a[href="/cart"]').innerText()
    if (!link || !header.includes(`장바구니 ${cart.lines.length}개`))
      failures.push(
        `재주문: 장바구니 링크 ${link} · 머리글 「${header.trim()}」(API ${cart.lines.length}줄)`
      )
  })
  await ctx.close()

  await section("8. 남의 주문 · 손님", async () => {
    const { ctx: c, page: p } = await open(browser, base, "acc-dawon")
    const r = await openPage(p, `${base}/my/orders/or-01`, {
      waitUntil: "load",
    })
    await c.close()
    const { ctx: g, page: q } = await open(browser, base, null)
    await openPage(q, `${base}/my/orders`, { waitUntil: "load" })
    const login = await q.locator('main a[href^="/login"]').count()
    await g.close()
    if (r?.status() !== 404 || !login)
      failures.push(
        `다온이 한빛 주문 ${r?.status()}(404) · 손님 로그인 안내 ${login}`
      )
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "내역 · 상태 · 기간(자바스크립트 없이) · 확정 단가 · 송장 · 단추 · 인쇄 · 반품 요청 창 · 취소 요청 끊김 같은 키 · 바로 취소 · 반품 불가 · 기한 지남 · 재주문 · 남의 주문 404 · 손님"
}
