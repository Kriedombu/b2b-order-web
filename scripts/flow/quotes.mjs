// 동작 시험 — U08 견적함 · 견적 요청 · U09 견적 내역(W1 단위 8 — 수량 바꾸기 · 요청 명령 흐름). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 한빛(A 등급 — 견적 권한)의 목 견적함은 두 줄(스트레치 필름 기계용 4묶음 · 에어캡 안전 봉투 2묶음 — 재고 없음)이다:
// 1. 줄 · 재고 없음 안내(Q8) · 머리글 견적함 수 = API · 「빼기」 → 그 줄이 빠지고 머리글 수가 따라온다
// 2. 수량 + → API(단위 2) / 최소 수량을 올린 뒤 + → 사유가 그 줄 밑에 · 수량 그대로 / 끊김 → 「다시 시도」 → 같은 키
// 2-2. 수량 칸 Enter(사용자 2026-10-29): 값을 바꾸고 Enter → 그 수량으로 저장 · 그대로 Enter → 아무 일 없음 — 둘 다 견적 요청 0건 · 주소 그대로 · 칸 = API
// 3. 메모 + 두 번 누르기 → 견적 하나 · 견적 내역(?new=)으로 · 알림 · 「새 요청」 줄이 맨 위 · 견적함 빔 · 머리글 수 없음 · 메모 저장
// 4. 요청 중 끊김 → 「다시 시도」 → 같은 Idempotency-Key · 견적 하나(브라우저 점검 6 · 11)
// 5. 견적 내역: 상태 거르기(링크) = API · 상태 넷이 보인다
// 6. 화면이 붙기 전에 적은 메모가 남는다(브라우저 점검 14)
// 7. 다온(C 등급): 견적함 대신 안내 · 견적 내역 빈 상태 / 손님 · 승인 대기 안내
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "U08 견적함 · U09 견적 내역(명령 흐름)"

async function open(browser, base, user) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (user && !(await logIn(ctx, base, user)))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  return { ctx, page: await ctx.newPage() }
}
const FILM = "『스트레치 필름 기계용』 수량 늘리기"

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
  const qtyOf = async (id) =>
    (await get("/api/quote-basket")).lines.find((l) => l.product.id === id)
      ?.quantity
  const quoteCount = async () => (await get("/api/quotes?size=48")).total
  const waitQty = async (id, n) => {
    for (let i = 0; i < 40 && (await qtyOf(id)) !== n; i++)
      await page.waitForTimeout(100)
  }
  const openBasket = async () => {
    await openPage(page, `${base}/quote-basket`, { waitUntil: "load" })
    await page
      .locator("[data-slot=request-quote]:not([disabled])")
      .waitFor({ timeout: 8000 })
  }

  await section("1. 줄 · 재고 없음 · 머리글 수", async () => {
    await openBasket()
    const api = await get("/api/quote-basket")
    const shown = await page
      .locator("[data-line]")
      .evaluateAll((ls) => ls.map((l) => l.dataset.line).join(","))
    // 계약 1.12.0: 재고 없음은 줄 알림 stock_short(견적은 요청할 수 있음 — Q8)
    const out = await page
      .locator('[data-line="ml-0310"][data-notice="stock_short"]')
      .getByText(ko.componentsQuotesBasketView.noticeStockShort)
      .count()
    const header = await page
      .locator('header a[href="/quote-basket"]')
      .innerText()
    if (
      shown !== api.lines.map((l) => l.product.id).join(",") ||
      !out ||
      !header.includes(`견적함 ${api.lines.length}개`)
    )
      failures.push(
        `처음: 줄 ${shown} · 재고 없음 안내 ${out} · 머리글 「${header.trim()}」(API ${api.lines.length}줄)`
      )
  })

  await section("1-2. 빼기", async () => {
    await press(page.getByRole("button", { name: "『에어캡 안전 봉투』 삭제" }))
    await page
      .locator('[data-line="ml-0310"]')
      .waitFor({ state: "detached", timeout: 8000 })
    const api = await get("/api/quote-basket")
    await page
      .locator('header a[href="/quote-basket"]')
      .filter({ hasText: `견적함 ${api.lines.length}개` })
      .waitFor({ timeout: 8000 })
      .catch(() => {})
    const header = await page
      .locator('header a[href="/quote-basket"]')
      .innerText()
    if (
      api.lines.some((l) => l.product.id === "ml-0310") ||
      !header.includes(`견적함 ${api.lines.length}개`)
    )
      failures.push(
        `빼기: API ${api.lines.map((l) => l.product.id)} · 머리글 「${header.trim()}」`
      )
  })

  await section("2. 수량 · 거절 · 같은 키", async () => {
    await press(page.getByRole("button", { name: FILM }))
    await waitQty("fm-0502", 6)
    if ((await qtyOf("fm-0502")) !== 6)
      failures.push(`수량 +: API ${await qtyOf("fm-0502")}(기대 6 — 단위 2)`)

    await post("/api/review/staff/products", { productId: "fm-0502", moq: 20 })
    await press(page.getByRole("button", { name: FILM }))
    const err = page.locator('[data-line="fm-0502"] [data-slot=line-error]')
    await err.waitFor({ timeout: 8000 })
    const text = await err.innerText()
    if (!text.includes(ko.common.suryang) || (await qtyOf("fm-0502")) !== 6)
      failures.push(
        `수량 거절: 「${text.replace(/\s+/g, " ")}」 · 수량 ${await qtyOf("fm-0502")}(6 그대로)`
      )
    await post("/api/review/staff/products", { productId: "fm-0502", moq: 4 })

    await openBasket()
    const before = await qtyOf("fm-0502")
    const keys = []
    let first = true
    let firstStatus = 0
    const route = "**/api/quote-basket/lines/fm-0502/quantity"
    await page.route(route, async (r) => {
      keys.push(r.request().headers()["idempotency-key"])
      if (!first) return r.continue()
      first = false
      firstStatus = (await r.fetch()).status()
      await r.abort("connectionreset")
    })
    await press(page.getByRole("button", { name: FILM }))
    const retry = page
      .locator('[data-line="fm-0502"]')
      .getByRole("button", { name: ko.common.dasiSido })
    await retry.waitFor({ timeout: 8000 })
    await press(retry)
    await retry.waitFor({ state: "detached", timeout: 8000 })
    await page.unroute(route)
    const after = await qtyOf("fm-0502")
    if (
      firstStatus !== 200 ||
      keys.length !== 2 ||
      keys[0] !== keys[1] ||
      after !== before + 2
    )
      failures.push(
        `수량 끊김 → 다시 시도: 첫 응답 ${firstStatus} · 키 ${keys.join(" / ")} · 수량 ${before} → ${after}(+2 한 번만)`
      )
  })

  await section("2-2. 수량 칸 Enter — 견적 요청 안 나감", async () => {
    await openBasket()
    const quotesBefore = await quoteCount()
    const sent = []
    const onRequest = (r) => {
      if (r.method() === "POST" && new URL(r.url()).pathname === "/api/quotes")
        sent.push(r.url())
    }
    page.on("request", onRequest)
    try {
      const input = page.locator('[data-line="fm-0502"] input')
      const want = (await qtyOf("fm-0502")) + 2
      await input.fill(String(want))
      await input.press("Enter")
      await waitQty("fm-0502", want)
      await page.waitForTimeout(800)
      await input.press("Enter") // 그대로 Enter
      await page.waitForTimeout(800)
      const api = await qtyOf("fm-0502")
      const shown = Number(
        await input.inputValue({ timeout: 2000 }).catch(() => NaN) // 요청이 나가 쪽을 떠났으면 칸이 없다
      )
      if (
        sent.length ||
        !page.url().endsWith("/quote-basket") ||
        (await quoteCount()) !== quotesBefore ||
        api !== want ||
        shown !== want
      )
        failures.push(
          `수량 칸 Enter: 견적 요청 ${sent.length}건(기대 0) · 주소 ${new URL(page.url()).pathname} · 견적 ${quotesBefore} → ${await quoteCount()} · API ${api} · 칸 ${shown}(기대 ${want})`
        )
    } finally {
      page.off("request", onRequest)
    }
  })

  await section("3. 요청 — 두 번 누르기 · 견적 내역으로", async () => {
    const before = await quoteCount()
    await openBasket()
    await page.locator("textarea[name=memo]").fill("희망 납기 11월 둘째 주")
    await page.locator("[data-slot=request-quote]").dblclick()
    await page.waitForURL(/\/my\/quotes\?new=/, { timeout: 8000 })
    const id = new URL(page.url()).searchParams.get("new")
    await page
      .locator('header a[href="/quote-basket"]')
      .filter({ hasNotText: /\d+개/ })
      .waitFor({ timeout: 8000 })
      .catch(() => {})
    const count = await quoteCount()
    const quote = await get(`/api/quotes/${id}`)
    const sent = await page.locator("[data-slot=quote-sent]").count()
    // 줄 목록(좁은 폭)은 감춰져 있다 — 보이는 표의 첫 줄
    const firstRow = await page.locator("table tbody tr").first().innerText()
    const marked = await page.locator("table [data-mark=new]").count()
    const basket = (await get("/api/quote-basket")).lines.length
    const header = await page
      .locator('header a[href="/quote-basket"]')
      .innerText()
    if (
      count !== before + 1 ||
      quote.status !== "requested" ||
      quote.memo !== "희망 납기 11월 둘째 주" ||
      !sent ||
      !firstRow.includes(quote.number) ||
      marked !== 1 ||
      basket !== 0 ||
      /\d+개/.test(header)
    )
      failures.push(
        `요청: 견적 ${before} → ${count}(+1) · 상태 ${quote.status} · 메모 「${quote.memo}」 · 알림 ${sent} · 첫 줄 「${firstRow.replace(/\s+/g, " ").slice(0, 40)}」 · 새 표시 ${marked} · 견적함 ${basket}줄 · 머리글 「${header.trim()}」`
      )
  })

  await section("4. 요청 끊김 → 같은 키", async () => {
    await post("/api/quote-basket/lines", {
      lines: [{ productId: "bx-0101", quantity: 2 }],
    })
    const before = await quoteCount()
    await openBasket()
    const keys = []
    let first = true
    let firstStatus = 0
    await page.route("**/api/quotes", async (r) => {
      if (r.request().method() !== "POST") return r.continue()
      keys.push(r.request().headers()["idempotency-key"])
      if (!first) return r.continue()
      first = false
      firstStatus = (await r.fetch()).status()
      await r.abort("connectionreset")
    })
    await press(page.locator("[data-slot=request-quote]"))
    const retry = page.getByRole("button", { name: ko.common.dasiSido })
    await retry.waitFor({ timeout: 8000 })
    await press(retry)
    await page
      .waitForURL(/\/my\/quotes\?new=/, { timeout: 8000 })
      .catch(() => {}) // 옮기지 못해도 아래 키 · 견적 수로 판정한다
    await page.unroute("**/api/quotes")
    const after = await quoteCount()
    if (
      firstStatus !== 201 ||
      keys.length !== 2 ||
      keys[0] !== keys[1] ||
      after !== before + 1
    )
      failures.push(
        `요청 끊김 → 다시 시도: 첫 응답 ${firstStatus} · 키 ${keys.join(" / ")} · 견적 ${before} → ${after}(+1 · 같은 키)`
      )
  })

  await section("5. 견적 내역 — 상태 거르기 · 상태 여섯", async () => {
    await openPage(page, `${base}/my/quotes`, { waitUntil: "load" })
    const marks = await page
      .locator("table [data-mark^=status-]")
      .evaluateAll((ms) => [...new Set(ms.map((m) => m.dataset.mark))].sort())
    await press(
      page
        .getByRole("navigation", { name: ko.appMyQuotesPage.gyeonjeokSangtae })
        .getByRole("link", {
          name: ko.componentsOrderFormat.gyeonjeokseoBalhaeng,
        })
    )
    await page.waitForURL(/status=offered/, { timeout: 8000 })
    const rows = await page.locator("table tbody tr").count()
    const api = (await get("/api/quotes?status=offered&size=48")).total
    const current = await page
      .locator('nav[aria-label="견적 상태"] [aria-current=true]')
      .innerText()
    // 계약 1.10.0 — 견적 거절 · 요청 취소(목 데이터 qt-06 · qt-08)까지 여섯
    const all = [
      "status-converted",
      "status-expired",
      "status-offered",
      "status-rejected",
      "status-requested",
      "status-withdrawn",
    ]
    if (
      JSON.stringify(marks) !== JSON.stringify(all) ||
      rows !== api ||
      current.trim() !== ko.componentsOrderFormat.gyeonjeokseoBalhaeng
    )
      failures.push(
        `내역: 상태 ${marks.join(",")} · 「견적서 발행」 줄 ${rows}(API ${api}) · 고른 칸 「${current.trim()}」`
      )
  })
  await ctx.close()

  await section("6. 화면이 붙기 전에 적은 메모", async () => {
    const { ctx: c, page: p } = await open(browser, base, "acc-hanbit")
    // 앞 구역의 요청으로 견적함이 비었다 — 메모 칸이 보이게 한 줄 담는다
    await c.request.post(`${base}/api/quote-basket/lines`, {
      data: { lines: [{ productId: "bx-0101", quantity: 2 }] },
    })
    let release
    const gate = new Promise((r) => (release = r))
    // 스크립트 조각만 막는다(CSS는 그리기를 막는다) · DOMContentLoaded도 늦다 — 응답이 오면 칸이 그려지기를 기다린다
    await p.route(/\/_next\/static\/chunks\/.*\.js/, async (route) => {
      await gate
      await route.continue()
    })
    // openPage가 아니라 goto — openPage는 하이드레이션을 기다리는데 여기선 조각을 막아 두었다. Next 인라인 스크립트(__next_f)가 돈 뒤에 재면
    // 30초를 기다리다 실패했다(백엔드 판 파이어폭스 네 번에 한 번 — W7 게이트 · 돌기 전에 재면 「자바스크립트 없는 쪽」으로 지나감)
    await p.goto(`${base}/quote-basket`, { waitUntil: "commit" })
    const memo = p.locator("textarea[name=memo]")
    await memo.waitFor({ timeout: 8000 })
    await memo.fill("미리 적은 메모")
    const early = await p.locator("[data-slot=request-quote]").isDisabled()
    release()
    await p
      .locator("[data-slot=request-quote]:not([disabled])")
      .waitFor({ timeout: 15000 })
    await p.waitForTimeout(500)
    const kept = await memo.inputValue()
    await c.close()
    if (kept !== "미리 적은 메모" || !early)
      failures.push(
        `붙기 전에 적은 메모: 「${kept}」(그대로 남아야) · 붙기 전 요청 단추 막힘 ${early}`
      )
  })

  await section("7. 다온 · 손님 · 승인 대기", async () => {
    const seen = []
    for (const [user, path, sel] of [
      [
        "acc-dawon",
        "/quote-basket",
        "main >> text=이 등급은 견적 요청을 이용할 수 없습니다",
      ],
      ["acc-dawon", "/my/quotes", "main >> text=아직 요청한 견적이 없습니다"],
      [null, "/quote-basket", 'main a[href^="/login"]'],
      ["acc-saebom", "/my/quotes", 'main a[href="/my/status"]'],
    ]) {
      const { ctx: c, page: p } = await open(browser, base, user)
      await openPage(p, base + path, { waitUntil: "load" })
      seen.push(await p.locator(sel).count())
      await c.close()
    }
    if (seen.some((n) => n < 1))
      failures.push(
        `다온 견적함 안내 · 다온 빈 내역 · 손님 로그인 · 승인 대기 상태: ${seen.join(" · ")}(각 ≥1)`
      )
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "줄 · 재고 없음 · 머리글 수 · 수량 · 거절 · 같은 키 · 요청 두 번 · 견적 내역(새 요청) · 요청 끊김 같은 키 · 상태 거르기 · 붙기 전 메모 · 다온 · 손님 · 승인 대기"
}
