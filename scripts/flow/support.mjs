// 동작 시험 — 고객 지원(W1 단위 14): U23 공지 · U24 FAQ · U25 문의. check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1. 공지(손님): 첫 쪽 = API(고정 먼저) · 2쪽 · 공지 하나의 본문 = API
// 2. FAQ(자바스크립트 없이): 분류 링크로 거른 질문 = 목록에서 그 분류 · 질문을 누르면 답이 보인다(details)
// 3. 문의(한빛): 상품 상세 「이 상품 문의하기」 → 붙인 상품 이름 · 내용 비우면 사유 · 문의 안 생김 → 적고 두 번 누르기 → 문의 하나 ·
//    그 문의로(?new=1 알림 · 상품 링크) · 내 문의 첫 줄이 「답변 대기」 · 상품 상세 · 주문 상세의 문의는 단추 모양(W2 3회차 — 글자 링크는 눌러지는 줄 몰랐다)
// 4. 승인 대기(새봄)도 문의를 남긴다(A23) · 답변 완료(iq-02)는 답과 「답변을 고쳤어요」(v0.7 answerEditedAt)를 보인다 · 남의 문의(다온이 iq-01) 404 · 손님은 로그인 안내(돌아올 주소)
// 5. 끊김 → 「다시 시도」 → 같은 Idempotency-Key · 문의 하나(브라우저 점검 11)
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "고객 지원(공지 · FAQ · 문의)"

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

  await section("1. 공지", async () => {
    const { ctx, page } = await open(browser, base, null)
    const api = await (
      await ctx.request.get(`${base}/api/notices?size=10`)
    ).json()
    await openPage(page, `${base}/notices`, { waitUntil: "load" })
    const hrefs = await page
      .locator("[data-slot=notices] a")
      .evaluateAll((as) => as.map((a) => a.getAttribute("href")))
    const pinned = await page
      .locator("[data-slot=notices] [data-mark=pinned]")
      .count()
    await openPage(page, `${base}/notices?page=2`, { waitUntil: "load" })
    const second = await page.locator("[data-slot=notices] li").count()
    const n = api.items[0]
    await openPage(page, `${base}/notices/${n.id}`, { waitUntil: "load" })
    const body = await page.locator("[data-slot=notice-body]").innerText()
    await ctx.close()
    if (
      JSON.stringify(hrefs) !==
        JSON.stringify(api.items.map((x) => `/notices/${x.id}`)) ||
      pinned !== api.items.filter((x) => x.pinned).length ||
      second !== api.total - 10 ||
      body.trim() !== n.body.trim()
    )
      failures.push(
        `공지: 첫 쪽 ${hrefs.length}(API ${api.items.length}) · 중요 ${pinned} · 2쪽 ${second}(${api.total - 10}) · 본문 같음 ${body.trim() === n.body.trim()}`
      )
  })

  await section("2. FAQ(자바스크립트 없이)", async () => {
    const { ctx, page } = await open(browser, base, null, {
      javaScriptEnabled: false,
    })
    const all = await (await ctx.request.get(`${base}/api/faqs`)).json()
    const cat = all[all.length - 1].category
    await openPage(page, `${base}/faq`, { waitUntil: "load" })
    await press(
      page
        .getByRole("navigation", { name: ko.appFaqPage.jilmunKategori })
        .getByRole("link", { name: cat })
    )
    await page.waitForURL(/category=/, { timeout: 8000 })
    const rows = await page.locator("[data-slot=faqs] li").count()
    const first = all.find((f) => f.category === cat)
    const answer = page.locator("[data-slot=faqs] details").first().locator("p")
    const before = await answer.isVisible()
    await press(page.locator("[data-slot=faqs] summary").first())
    const after = await answer.isVisible()
    const text = await answer.innerText()
    await ctx.close()
    if (
      rows !== all.filter((f) => f.category === cat).length ||
      before ||
      !after ||
      text !== first.answer
    )
      failures.push(
        `FAQ: 「${cat}」 ${rows}(API ${all.filter((f) => f.category === cat).length}) · 열기 전 ${before} · 연 뒤 ${after}`
      )
  })

  await section("3. 문의(한빛)", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit")
    const count = async () =>
      (await (await ctx.request.get(`${base}/api/inquiries?size=48`)).json())
        .total
    const before = await count()
    const isButton = async (slot) =>
      /\bbutton\b/.test(
        (await page.locator(`[data-slot=${slot}]`).getAttribute("class")) ?? ""
      )
    await openPage(page, `${base}/my/orders/or-06`, { waitUntil: "load" })
    const orderButton = await isButton("order-inquiry")
    await openPage(page, `${base}/products/bx-0101`, { waitUntil: "load" })
    const productButton = await isButton("product-inquiry")
    if (!orderButton || !productButton)
      failures.push(
        `문의 단추 모양: 주문 상세 ${orderButton} · 상품 상세 ${productButton}`
      )
    await page.locator("#detail-ask").scrollIntoViewIfNeeded()
    await press(
      page
        .getByRole("link", { name: ko.appProductsIdPage.iSangpumMunuihagi })
        .last()
    )
    await page.waitForURL(/\/my\/inquiries\/new\?productId=bx-0101/, {
      timeout: 8000,
    })
    const attached = await page.locator("[data-slot=attached]").innerText()
    await page
      .locator("[data-slot=inquiry-submit]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await press(page.locator("[data-slot=inquiry-submit]"))
    const bodyErr = await page
      .getByText(ko.componentsSupportInquiryForm.naeyongeul5jaIsang)
      .count()
    const still = await count()
    await page
      .locator("textarea[name=body]")
      .fill("200묶음 이상이면 단가 조정이 되나요?")
    await page.locator("[data-slot=inquiry-submit]").dblclick()
    await page.waitForURL(/\/my\/inquiries\/iq-\d+\?new=1$/, { timeout: 8000 })
    const sent = await page.locator("[data-slot=inquiry-sent]").count()
    const productLink = await page
      .locator('main a[href="/products/bx-0101"]')
      .count()
    await page.waitForTimeout(300)
    const after = await count()
    await openPage(page, `${base}/my/inquiries`, { waitUntil: "load" })
    const firstRow = await page.locator("table tbody tr").first().innerText()
    await ctx.close()
    if (
      !attached.includes("택배 박스 1호") ||
      !bodyErr ||
      still !== before ||
      after !== before + 1 ||
      !sent ||
      !productLink ||
      !firstRow.includes(ko.appMyInquiriesIdPage.dapbyeonDaegi)
    )
      failures.push(
        `문의: 붙인 상품 「${attached}」 · 빈 내용 사유 ${bodyErr} · 문의 ${before} → ${still} → ${after}(+1 한 번만) · 알림 ${sent} · 상품 링크 ${productLink} · 첫 줄 「${firstRow.replace(/\s+/g, " ").slice(0, 50)}」`
      )
  })

  await section("4. 승인 대기 · 답변 완료 · 남의 문의 · 손님", async () => {
    const { ctx, page } = await open(browser, base, "acc-saebom")
    await openPage(page, `${base}/my/inquiries/new`, { waitUntil: "load" })
    await page
      .locator("[data-slot=inquiry-submit]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await page.locator("input[name=subject]").fill("승인은 언제 되나요")
    await page
      .locator("textarea[name=body]")
      .fill("가입 신청한 지 이틀 되었습니다.")
    await press(page.locator("[data-slot=inquiry-submit]"))
    await page.waitForURL(/\?new=1$/, { timeout: 8000 })
    await ctx.close()
    const { ctx: h, page: hp } = await open(browser, base, "acc-hanbit")
    await openPage(hp, `${base}/my/inquiries/iq-02`, { waitUntil: "load" })
    const answer = await hp.locator("[data-slot=answer]").innerText()
    await h.close()
    const { ctx: d, page: dp } = await open(browser, base, "acc-dawon")
    const r = await openPage(dp, `${base}/my/inquiries/iq-01`, {
      waitUntil: "load",
    })
    await d.close()
    const { ctx: g, page: gp } = await open(browser, base, null)
    await openPage(gp, `${base}/my/inquiries`, { waitUntil: "load" })
    const login = await gp
      .locator('main a[href="/login?next=%2Fmy%2Finquiries"]')
      .count()
    await g.close()
    if (
      !answer.includes("내일 다시 확인") ||
      !answer.includes("답변 수정됨") ||
      r?.status() !== 404 ||
      !login
    )
      failures.push(
        `답변 「${answer.slice(0, 40)}」 · 다온이 한빛 문의 ${r?.status()} · 손님 로그인(돌아올 주소) ${login}`
      )
  })

  await section("5. 끊김 → 같은 키", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit")
    const count = async () =>
      (await (await ctx.request.get(`${base}/api/inquiries?size=48`)).json())
        .total
    await openPage(page, `${base}/my/inquiries/new`, { waitUntil: "load" })
    await page
      .locator("[data-slot=inquiry-submit]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await page.locator("input[name=subject]").fill("납기 문의")
    await page
      .locator("textarea[name=body]")
      .fill("다음 주 화요일까지 받을 수 있나요?")
    const before = await count()
    const keys = []
    let first = true
    let firstStatus = 0
    await page.route("**/api/inquiries", async (r) => {
      if (r.request().method() !== "POST") return r.continue()
      keys.push(r.request().headers()["idempotency-key"])
      if (!first) return r.continue()
      first = false
      firstStatus = (await r.fetch()).status()
      await r.abort("connectionreset")
    })
    await press(page.locator("[data-slot=inquiry-submit]"))
    await page
      .getByRole("button", { name: ko.common.dasiSido })
      .waitFor({ timeout: 8000 })
    await press(page.getByRole("button", { name: ko.common.dasiSido }))
    await page.waitForURL(/\?new=1$/, { timeout: 8000 }).catch(() => {}) // 옮기지 못해도 아래 키 · 문의 수로 판정한다
    await page.unroute("**/api/inquiries")
    const after = await count()
    await ctx.close()
    if (
      firstStatus !== 201 ||
      keys.length !== 2 ||
      keys[0] !== keys[1] ||
      after !== before + 1
    )
      failures.push(
        `끊김 → 다시 시도: 첫 응답 ${firstStatus} · 키 ${keys.join(" / ")} · 문의 ${before} → ${after}(+1 · 같은 키)`
      )
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "공지(첫 쪽 · 2쪽 · 본문) · FAQ(자바스크립트 없이 분류 · 펼침) · 문의(상품 붙임 · 빈 내용 · 두 번 · 새 문의) · 승인 대기 문의 · 답변 · 남의 문의 404 · 손님 · 끊김 같은 키"
}
