// 동작 시험 — 계약 1.11.0 견적 화면(UW-23 · 계약 1.11.0 변경안 1절 가 · 나). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// R1 같은 품목으로 다시 요청(qt-06 거절): 안내 안 단추(접근 이름에 견적 번호) → 확인 창(품목 수 · 메모 칸에 지난 메모) → 메모 고쳐 보냄 →
//    새 견적 상세로 이동 · 성공 알림 · 머리 「이전 견적 Q…(견적 거절)」 → 옛 견적은 「다시 요청한 견적 Q…」 · 단추 없음
// R2 통째로 거절(qt-08 거둠 · 창을 연 뒤 품목 판매 중지 — 시험 약속 · 7차 #4부터 창이 미리 읽으므로 그사이 바뀐 경우): 보냄 → 창 닫힘 · 결과 자리에 「같은 품목으로 요청할 수 없습니다」 + 「견적함으로 이동」(/quote-basket) · 주소 그대로
// R3 단추가 보이는 곳: 거절 · 거둠 · 기한 지남(qt-04)만 — 견적서 발행(qt-02) · 요청됨(qt-01) · 전환(qt-03)에는 없음
// R4 견적서 기록(qt-07 — 2판): 최근 판부터 「2차 · 지금 견적서」 · 「1차」 + 「지난 견적서입니다. 이 단가로는 주문할 수 없습니다.」 · 합계(API offers 그대로) · 답 ·
//    펼치면 품목별 단가 / 한 판(qt-02)은 기록 구역 없음
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "계약 1.11.0 견적 화면(같은 품목으로 다시 요청 · 통째로 거절 · 견적서 기록)"

const tx = ko.componentsQuotesRequoteQuote
const px = ko.appMyQuotesIdPage
const won = (n) => `${n.toLocaleString("ko-KR")}원`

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
  const get = async (ctx, path) =>
    (await ctx.request.get(`${base}${path}`)).json()
  const staff = (ctx, path, data) =>
    ctx.request.post(`${base}/api/review/${path}`, { data })
  const main = (page) => page.locator("main")
  const requoteButton = (page) =>
    main(page).locator("[data-slot=quote-note] [data-slot=requote]")

  await section("R1 같은 품목으로 다시 요청", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    const q = await get(s.ctx, "/api/quotes/qt-06")
    await openPage(s.page, `${base}/my/quotes/qt-06`, { waitUntil: "load" })
    const btn = requoteButton(s.page)
    if (!(await btn.count())) throw new Error("거절 안내에 다시 요청 단추 없음")
    const label = await btn.getAttribute("aria-label")
    if (
      !label?.startsWith(tx.gateunPummokeuroDasi) ||
      !label.includes(q.number)
    )
      bad.push(`단추 이름 「${label}」`)
    await press(btn)
    const dialog = s.page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    const what = await dialog.locator("[data-slot=requote-what]").innerText()
    if (!what.includes(`품목 ${q.lines.length}개`))
      bad.push(`창 품목 수 「${what}」`)
    const memo = dialog.locator("textarea[name=memo]")
    if ((await memo.inputValue()) !== (q.memo ?? ""))
      bad.push(`메모 칸 「${await memo.inputValue()}」(기대 지난 메모)`)
    await memo.fill("같은 수량으로 다시 부탁드립니다.")
    // 7차 #4: 창이 줄마다 지금 상태를 읽은 뒤에야 「바로 요청」이 열린다
    const go = dialog.locator("[data-slot=requote-confirm]:not([disabled])")
    await go.waitFor({ timeout: 8000 })
    if ((await go.innerText()).trim() !== tx.baroYocheong)
      bad.push(`확인 단추 「${await go.innerText()}」(기대 바로 요청)`)
    await press(go)
    await s.page.waitForURL(
      (u) =>
        /\/my\/quotes\/qt-\d+$/.test(u.pathname) &&
        !u.pathname.endsWith("/qt-06"),
      { timeout: 10_000 }
    )
    const toast = s.page.locator(".toast-region .toast", {
      hasText: tx.gyeonjeokYocheongeulBonaetseupnida,
    })
    if (!(await toast.count()))
      await toast
        .first()
        .waitFor({ timeout: 3000 })
        .catch(() => {})
    if (!(await toast.count())) bad.push("성공 알림 없음")
    const newId = new URL(s.page.url()).pathname.split("/").pop()
    const nq = await get(s.ctx, `/api/quotes/${newId}`)
    if (nq.memo !== "같은 수량으로 다시 부탁드립니다.")
      bad.push(`새 견적 메모 「${nq.memo}」`)
    const prev = main(s.page).locator("[data-slot=quote-previous]")
    await prev.waitFor({ timeout: 8000 }).catch(() => {})
    if (!(await prev.count())) bad.push("새 견적에 이전 견적 링크 없음")
    else {
      if ((await prev.getAttribute("href")) !== "/my/quotes/qt-06")
        bad.push(`이전 견적 링크 ${await prev.getAttribute("href")}`)
      const line = await prev.locator("xpath=..").innerText()
      if (
        !line.includes(px.ijeonGyeonjeok.trim()) ||
        !line.includes(q.number) ||
        !line.includes(ko.componentsOrderFormat.gyeonjeokGeojeol)
      )
        bad.push(`이전 견적 줄 「${line}」`)
    }
    if (await requoteButton(s.page).count())
      bad.push("새 견적(요청됨)에 다시 요청 단추가 보임")
    await openPage(s.page, `${base}/my/quotes/qt-06`, { waitUntil: "load" })
    const next = main(s.page).locator("[data-slot=quote-next]")
    if (!(await next.count())) bad.push("옛 견적에 다시 요청한 견적 링크 없음")
    else if ((await next.getAttribute("href")) !== `/my/quotes/${newId}`)
      bad.push(`다시 요청한 견적 링크 ${await next.getAttribute("href")}`)
    if (await requoteButton(s.page).count())
      bad.push("이미 다시 요청한 견적에 단추가 남음")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("R2 통째로 거절", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/my/quotes/qt-08`, { waitUntil: "load" })
    try {
      const btn = requoteButton(s.page)
      if (!(await btn.count()))
        throw new Error("거둔 견적 안내에 다시 요청 단추 없음")
      await press(btn)
      const dialog = s.page.getByRole("alertdialog")
      await dialog.waitFor({ timeout: 8000 })
      // 7차 #4: 창은 열 때 지금 상태를 읽는다 — 그 뒤에 판매 중지(그사이 바뀜)면 서버가 통째로 거절(이 절이 보는 길)
      const go = dialog.locator("[data-slot=requote-confirm]:not([disabled])")
      await go.waitFor({ timeout: 8000 })
      const off = await staff(s.ctx, "staff/products", {
        productId: "lb-0640",
        discontinued: true,
      })
      if (off.status() !== 204)
        throw new Error(`판매 중지 시험 약속 ${off.status()}`)
      await press(go)
      await dialog.waitFor({ state: "detached", timeout: 10_000 })
      const slot = main(s.page).locator("[data-slot=command-result-slot]")
      await slot
        .filter({ hasText: "같은 품목으로 요청할 수 없습니다" })
        .first()
        .waitFor({ timeout: 8000 })
        .catch(() => {})
      const text = (await slot.count()) ? await slot.first().innerText() : ""
      if (!text.includes("같은 품목으로 요청할 수 없습니다"))
        bad.push(`결과 자리 「${text}」`)
      const link = main(s.page).locator("[data-slot=requote-basket]")
      if (
        !(await link.count()) ||
        (await link.getAttribute("href")) !== "/quote-basket" ||
        (await link.innerText()).trim() !==
          ko.componentsQuotesRequoteQuote.gyeonjeokhameuroIdong
      )
        bad.push("「견적함으로 이동」 링크 없음")
      if (!s.page.url().endsWith("/my/quotes/qt-08"))
        bad.push(`주소가 바뀜 ${s.page.url()}`)
    } finally {
      await staff(s.ctx, "staff/products", {
        productId: "lb-0640",
        discontinued: false,
      })
    }
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("R3 단추가 보이는 곳", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    for (const [id, want] of [
      ["qt-04", true],
      ["qt-02", false],
      ["qt-01", false],
      ["qt-03", false],
    ]) {
      await openPage(s.page, `${base}/my/quotes/${id}`, { waitUntil: "load" })
      const has =
        (await main(s.page).locator("[data-slot=requote]").count()) > 0
      if (has !== want) bad.push(`${id} 단추 ${has}(기대 ${want})`)
    }
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("R4 견적서 기록", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    const q = await get(s.ctx, "/api/quotes/qt-07")
    await openPage(s.page, `${base}/my/quotes/qt-07`, { waitUntil: "load" })
    const history = main(s.page).locator("[data-slot=offer-history]")
    if (!(await history.count())) throw new Error("견적서 기록 구역 없음")
    const offers = history.locator("[data-slot=offer]")
    if ((await offers.count()) !== q.offers.length)
      bad.push(`판 ${await offers.count()}(기대 ${q.offers.length})`)
    const nos = await offers.evaluateAll((els) =>
      els.map((e) => e.getAttribute("data-offer-no"))
    )
    if (nos.join(",") !== q.offers.map((o) => String(o.no)).join(","))
      bad.push(`판 차례 ${nos}`)
    const first = offers.nth(0)
    const second = offers.nth(1)
    if (!(await first.innerText()).includes(px.jigeumGyeonjeokseo))
      bad.push("첫 판에 「지금 견적서」 없음")
    if (await first.locator("[data-slot=offer-past]").count())
      bad.push("지금 판에 지난 견적서 글")
    const past = second.locator("[data-slot=offer-past]")
    if (
      !(await past.count()) ||
      (await past.innerText()).trim() !== px.jinanGyeonjeokseoImnida
    )
      bad.push("지난 판 글 없음")
    for (const [i, o] of q.offers.entries()) {
      const t = await offers
        .nth(i)
        .locator("[data-slot=offer-total]")
        .innerText()
      if (t.trim() !== won(o.total)) bad.push(`${o.no}차 합계 「${t}」`)
    }
    if (!(await first.innerText()).includes(q.offers[0].reply))
      bad.push("지금 판 답 없음")
    if (!(await second.innerText()).includes(px.dapEopeum))
      bad.push("앞 판 「답 없음」 없음")
    const summary = second.locator("summary")
    const cell = second.locator("tbody td").first()
    if (await cell.isVisible()) bad.push("품목별 단가가 처음부터 펼쳐짐")
    await press(summary)
    await cell.waitFor({ state: "visible", timeout: 5000 }).catch(() => {})
    const price = q.offers[1].lines[0].quotedPackPrice
    if (
      !(await cell.isVisible()) ||
      (await cell.innerText()).trim() !== won(price)
    )
      bad.push(
        `펼친 단가 「${(await cell.innerText()).trim()}」(기대 ${won(price)})`
      )
    await openPage(s.page, `${base}/my/quotes/qt-02`, { waitUntil: "load" })
    if (await main(s.page).locator("[data-slot=offer-history]").count())
      bad.push("한 판(qt-02)에도 기록 구역이 보임")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "R1 다시 요청 · R2 통째로 거절 · R3 단추 자리 · R4 견적서 기록"
}
