// 동작 시험 — 계약 1.11.0 라 검색 칸 고르기 · 입력할 때마다 걸러지는 검색(계약 1.11.0 변경안 1절 · 부록 라). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// S1 쪽 안 칸(머리글 검색 칸은 6차 #6에서 뺐다 — 머리글에 검색 폼 없음 · 넓은 · 좁은 폭): 드롭다운 「검색 칸」(전체 · 품명 · 품번 · 규격) → 품번 · bx0101 · Enter → /products?q=bx0101&field=sku · BX-0101 하나 ·
//    결과 화면에서 드롭다운이 「품번」 · 걸린 조건 칩 「검색어(품번): bx0101」
// S2 쪽 안 검색 — 브라우저 길(상품 26 ≤ 48): ?page=2에서 「박스」를 치면 Enter 없이(0.3초 디바운스 — 6차 고침 G②) 주소 q=박스 · page 지움 · 스크롤 그대로 · 맞는 수 알림(data-mode browser) = API total
// S3 쪽 안 검색 — 서버 길(검토 도구 쪽 크기 상한 10 → 첫 쪽에 다 들어오지 않음): 빠르게 친 네 글자는 0.3초 디바운스로 주소 이동 한 번 · 마지막 값
// S4 한글 조합(6차 고침 16-18 — 그 전: 조합 중에는 주소가 바뀌지 않음): 조합 중에도 칸에 보이는 글로 0.3초 뒤 주소가 바뀌고 조합이 끝나도 같은 값이면 그대로.
//    크롬은 CDP Input.imeSetComposition(실제 엔진 조합 사건) · 파이어폭스 · 웹킷은 Playwright에 IME가 없어 조합 사건을 보내 처리기만 잰다(엔진 차례는 사람 손 시험 몫)
//    — 각 엔진에서 받은 사건 차례를 끝 줄에 적는다
// S5 「검색」 단추(제출형)는 쪽 안 칸에 남아 있다(2026-11-14 — 다른 화면이 쓸 수 있게)
import { logIn } from "../lib/login.mjs"
import { hydrated, openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "계약 1.11.0 검색 칸 고르기 · 입력할 때마다 걸러지는 검색"

const tx = ko.componentsProductsProductSearch
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function run({ browser, base }) {
  const failures = []
  const notes = []
  const engine = browser.browserType().name()
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (width = 1280) => {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "ko-KR",
    })
    if (!(await logIn(ctx, base, "acc-hanbit")))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }
  const inPage = (page) =>
    page.getByRole("search", { name: tx.sangpumGeomsaekMokrok })
  const api = async (ctx, qs) =>
    (await ctx.request.get(`${base}/api/products?${qs}`)).json()

  await section("S1 쪽 안 칸 드롭다운 · 머리글 검색 없음", async () => {
    const bad = []
    for (const width of [360, 1280]) {
      const n = await open(width)
      await openPage(n.page, `${base}/`, { waitUntil: "load" })
      const inHeader = await n.page
        .locator(
          "[data-slot=site-header] form[role=search], header input[type=search]"
        )
        .count()
      await n.ctx.close()
      if (inHeader)
        bad.push(`${width} 머리글 검색 폼 ${inHeader}(기대 0 — 6차 #6)`)
    }
    const s = await open()
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const form = inPage(s.page)
    await hydrated(form.getByRole("searchbox"))
    const trigger = form
      .locator("[data-slot=search-field-select] button")
      .first()
    await press(trigger)
    const opts = await s.page
      .getByRole("listbox")
      .filter({ hasText: tx.pumbeon })
      .last()
      .getByRole("option")
      .allInnerTexts()
    if (opts.map((o) => o.trim()).join(",") !== "전체,품명,품번,규격")
      bad.push(`선택지 ${opts}`)
    await press(s.page.getByRole("option", { name: tx.pumbeon }))
    const box = form.getByRole("searchbox")
    await box.fill("bx0101")
    await box.press("Enter")
    await s.page.waitForURL(
      (u) =>
        u.pathname === "/products" &&
        u.searchParams.get("q") === "bx0101" &&
        u.searchParams.get("field") === "sku",
      { timeout: 10_000 }
    )
    const cards = s.page.locator("main [data-slot=product-grid] > li")
    await cards.first().waitFor({ timeout: 8000 })
    if ((await cards.count()) !== 1)
      bad.push(`카드 ${await cards.count()}(기대 1)`)
    const t = (
      await inPage(s.page)
        .locator("[data-slot=search-field-select] button")
        .first()
        .innerText()
    ).trim()
    if (!t.includes(tx.pumbeon)) bad.push(`결과 화면 검색 칸 「${t}」`)
    const chip = await s.page.locator("main").innerText()
    if (!chip.includes(ko.appProductsPage.geomsaekeoKan("bx0101", tx.pumbeon)))
      bad.push("칩 「검색어(품번): bx0101」 없음")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("S2 쪽 안 검색 — 브라우저 길", async () => {
    const bad = []
    const s = await open()
    const want = await api(s.ctx, `q=${encodeURIComponent("박스")}&size=48`)
    await openPage(s.page, `${base}/products?page=2`, { waitUntil: "load" })
    const form = inPage(s.page)
    const mode = await s.page
      .locator("[data-slot=instant-count]")
      .getAttribute("data-mode")
    if (mode !== "browser") bad.push(`길 ${mode}(기대 browser)`)
    const box = form.getByRole("searchbox")
    await hydrated(box)
    await box.click()
    await sleep(200)
    // 초점을 둔 뒤의 스크롤(가려진 칸이면 브라우저가 칸을 보이게 옮긴다 — 그 뒤 주소 이동이 스크롤을 바꾸지 않는가)
    const y0 = await s.page.evaluate(() => window.scrollY)
    await box.pressSequentially("박스", { delay: 30 })
    await s.page.waitForURL((u) => u.searchParams.get("q") === "박스", {
      timeout: 8000,
    })
    const u = new URL(s.page.url())
    if (u.searchParams.has("page")) bad.push("page가 남음")
    const count = await s.page.locator("[data-slot=instant-count]").innerText()
    if (count.trim() !== tx.gaeChatatseupnida(want.total))
      bad.push(`맞는 수 「${count}」(기대 ${want.total})`)
    if (!(await box.evaluate((el) => el === document.activeElement)))
      bad.push("치는 동안 초점을 잃음")
    if ((await box.inputValue()) !== "박스")
      bad.push(`칸 값 「${await box.inputValue()}」`)
    await sleep(300)
    const y1 = await s.page.evaluate(() => window.scrollY)
    if (Math.abs(y1 - y0) > 2) bad.push(`스크롤이 바뀜 ${y0} → ${y1}`)
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("S3 쪽 안 검색 — 서버 길(디바운스)", async () => {
    const bad = []
    const s = await open()
    const cap = await s.ctx.request.post(`${base}/api/review/page-size`, {
      data: { cap: 10 },
    })
    if (cap.status() !== 204) throw new Error(`쪽 크기 상한 ${cap.status()}`)
    try {
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const mode = await s.page
        .locator("[data-slot=instant-count]")
        .getAttribute("data-mode")
      if (mode !== "server") bad.push(`길 ${mode}(기대 server)`)
      const urls = []
      s.page.on("framenavigated", (f) => {
        if (f === s.page.mainFrame()) urls.push(f.url())
      })
      const rsc = []
      s.page.on("request", (r) => {
        const u = new URL(r.url())
        if (u.pathname === "/products" && u.searchParams.get("q") != null)
          rsc.push(u.searchParams.get("q"))
      })
      const box = inPage(s.page).getByRole("searchbox")
      await hydrated(box)
      await box.click()
      await box.pressSequentially("bx01", { delay: 40 })
      await sleep(150)
      if (new URL(s.page.url()).searchParams.get("q"))
        bad.push("디바운스 전에 주소가 바뀜")
      await s.page.waitForURL((u) => u.searchParams.get("q") === "bx01", {
        timeout: 8000,
      })
      await sleep(400)
      const sentQs = [...new Set(rsc)]
      if (sentQs.join(",") !== "bx01")
        bad.push(`보낸 검색어 ${sentQs.join(",")}`)
    } finally {
      await s.ctx.request.post(`${base}/api/review/page-size`, {
        data: { cap: null },
      })
    }
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("S4 한글 조합", async () => {
    const bad = []
    const s = await open()
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const box = inPage(s.page).getByRole("searchbox")
    await hydrated(box)
    await box.click()
    await box.evaluate((el) => {
      window.__ev = []
      for (const t of [
        "compositionstart",
        "compositionupdate",
        "compositionend",
        "beforeinput",
        "input",
      ])
        el.addEventListener(t, (e) =>
          window.__ev.push(`${t}${e.isComposing ? "*" : ""}`)
        )
    })
    if (engine === "chromium") {
      const cdp = await s.ctx.newCDPSession(s.page)
      await cdp.send("Input.imeSetComposition", {
        text: "ㅂ",
        selectionStart: 1,
        selectionEnd: 1,
      })
      await cdp.send("Input.imeSetComposition", {
        text: "바",
        selectionStart: 1,
        selectionEnd: 1,
      })
      // 6차 고침 16-18: 조합 중에도 칸에 보이는 글로 0.3초 뒤 주소가 바뀐다(안드로이드 Gboard — 조합이 단어 끝까지)
      await s.page
        .waitForURL((u) => u.searchParams.get("q") === "바", { timeout: 4000 })
        .catch(() =>
          bad.push(
            `조합 중 0.3초 뒤 주소 q 「${new URL(s.page.url()).searchParams.get("q")}」(기대 바)`
          )
        )
      await cdp.send("Input.insertText", { text: "바" })
    } else {
      // Playwright에 IME가 없다 — 조합 사건을 보내 처리기만 잰다(엔진의 실제 차례가 아님)
      await box.evaluate((el) => {
        const set = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value"
        ).set
        el.dispatchEvent(
          new CompositionEvent("compositionstart", { bubbles: true, data: "" })
        )
        for (const v of ["ㅂ", "바"]) {
          el.dispatchEvent(
            new CompositionEvent("compositionupdate", {
              bubbles: true,
              data: v,
            })
          )
          set.call(el, v)
          el.dispatchEvent(
            new InputEvent("input", {
              bubbles: true,
              data: v,
              inputType: "insertCompositionText",
              isComposing: true,
            })
          )
        }
      })
      await s.page
        .waitForURL((u) => u.searchParams.get("q") === "바", { timeout: 4000 })
        .catch(() =>
          bad.push(
            `조합 중 0.3초 뒤 주소 q 「${new URL(s.page.url()).searchParams.get("q")}」(기대 바)`
          )
        )
      await box.evaluate((el) =>
        el.dispatchEvent(
          new CompositionEvent("compositionend", { bubbles: true, data: "바" })
        )
      )
    }
    await s.page
      .waitForURL((u) => u.searchParams.get("q") === "바", { timeout: 8000 })
      .catch(() =>
        bad.push(
          `조합이 끝난 뒤 주소 q 「${new URL(s.page.url()).searchParams.get("q")}」`
        )
      )
    const order = await s.page.evaluate(() => window.__ev ?? [])
    notes.push(
      `${engine}${engine === "chromium" ? "(CDP IME)" : "(보낸 사건)"} ${order.join(" ")}`
    )
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("S5 검색 단추", async () => {
    const s = await open(360)
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const btn = inPage(s.page).getByRole("button", {
      name: ko.componentsKitSearchForm.geomsaek,
      exact: true,
    })
    const n = await btn.count()
    await s.ctx.close()
    if (n !== 1) throw new Error(`쪽 안 「검색」 단추 ${n}(기대 1)`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return `S1-S5 · 조합 사건 ${notes.join(" | ")}`
}
