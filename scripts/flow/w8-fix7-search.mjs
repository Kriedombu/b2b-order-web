// 동작 시험 — 6차 결과 고침 상품 검색(6차 결과 고침 1절 15 · 16-18 · G② · 「검색 글자 지워짐」 · 2026-11-15). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// H1 검색 중 글자 지워짐(실측 원인): 느린 네트워크에서 칸(HTML)이 먼저 보이고 자바스크립트가 늦게 오는 동안 친 글을 하이드레이션이 지웠다
//    (고치기 전 엔진 셋 모두 — 「박스테이프」가 빈 칸). 자바스크립트 청크를 2.5초 늦추고 칸이 보이자마자 친다 → 하이드레이션 뒤에도 칸 글 그대로 · 주소 q도 그 글
// E1 Enter = replace(15): 첫 화면 → 메뉴 「전체 상품」 → 칸에 치고 바로 Enter(디바운스 전) → 주소 q · 기록 길이 그대로 · 뒤로 가기 = 첫 화면(검색 전 화면)
//    실시간(Enter 없이)도 같은 길 — 뒤로 가기 = 첫 화면
// J1 자모 비교(16-18): API q=박ㅅ · 밗 · 바 → 박스 품목이 모두 든다(목 — 백엔드 src/search.ts와 같은 식) · 칸에 「밗」 → 카드 수 = API total
// S350 글자 사이 350ms(7차 #7) — 화면 응답을 늦춰도 늦게 온 옛 주소 값이 치는 중인 칸을 덮지 않는다
// D1 같은 값은 한 번 · 언제나 0.3초(G② — 받아 둔 목록이 있어도): 「박스」 → 지우고 다시 「스」(0.3초 안) → 화면 요청은 q=박스 하나 · 치자마자는 주소 그대로
import { logIn } from "../lib/login.mjs"
import { hydrated, openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "6차 결과 고침 상품 검색(글자 지워짐 · Enter replace · 자모 · 디바운스)"

const tx = ko.componentsProductsProductSearch
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (width = 390) => {
    const ctx = await browser.newContext({
      viewport: { width, height: 844 },
      locale: "ko-KR",
    })
    if (!(await logIn(ctx, base, "acc-hanbit")))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }
  const box = (page) =>
    page
      .getByRole("search", { name: tx.sangpumGeomsaekMokrok })
      .getByRole("searchbox")
  const q = (page) => new URL(page.url()).searchParams.get("q")

  await section("H1 하이드레이션 전에 친 글", async () => {
    const s = await open()
    try {
      await s.page.route("**/_next/static/**/*.js", async (route) => {
        await sleep(2500)
        await route.continue().catch(() => {})
      })
      await s.page.goto(`${base}/products`, { waitUntil: "domcontentloaded" })
      const input = s.page.locator(
        `form[role=search][aria-label="${tx.sangpumGeomsaekMokrok}"] input[name=q]`
      )
      await input.waitFor({ timeout: 8000 })
      await input.click()
      await s.page.keyboard.type("박스", { delay: 120 })
      const before = await input.inputValue()
      const hydratedBefore = await input.evaluate((el) =>
        Object.keys(el).some((k) => k.startsWith("__react"))
      )
      await s.page.waitForLoadState("load")
      await hydrated(input)
      await s.page
        .waitForURL((u) => u.searchParams.get("q") === "박스", {
          timeout: 6000,
        })
        .catch(() => {})
      const after = await input.inputValue()
      if (hydratedBefore)
        throw new Error("치는 동안 이미 하이드레이션됨(늦춤이 안 걸림)")
      if (before !== "박스" || after !== "박스" || q(s.page) !== "박스")
        throw new Error(
          `친 글 「${before}」 → 하이드레이션 뒤 「${after}」 · 주소 q 「${q(s.page)}」`
        )
    } finally {
      await s.ctx.close()
    }
  })

  await section("E1 Enter · 실시간 — 뒤로 가기는 검색 전 화면", async () => {
    const bad = []
    for (const how of ["Enter", "실시간"]) {
      const s = await open(1280)
      try {
        await openPage(s.page, `${base}/`, { waitUntil: "load" })
        await press(
          s.page
            .locator("header a[href='/products']")
            .filter({ visible: true })
            .first()
        )
        await s.page.waitForURL(
          (u) => u.pathname === "/products" && !u.search,
          {
            timeout: 8000,
          }
        )
        const field = box(s.page)
        await hydrated(field)
        const len0 = await s.page.evaluate(() => history.length)
        await field.click()
        await field.pressSequentially("테이프", { delay: 30 })
        if (how === "Enter") await field.press("Enter")
        await s.page.waitForURL((u) => u.searchParams.get("q") === "테이프", {
          timeout: 8000,
        })
        await sleep(800)
        const len1 = await s.page.evaluate(() => history.length)
        if (len1 !== len0) bad.push(`${how} 기록 ${len0} → ${len1}(그대로여야)`)
        await s.page.goBack()
        await s.page
          .waitForURL((u) => u.pathname === "/", { timeout: 8000 })
          .catch(() => {})
        const back = new URL(s.page.url())
        if (back.pathname !== "/")
          bad.push(`${how} 뒤로 → ${back.pathname}${back.search}(기대 /)`)
      } finally {
        await s.ctx.close()
      }
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("J1 자모 비교", async () => {
    const bad = []
    const s = await open(1280)
    try {
      const get = async (qs) =>
        (await s.ctx.request.get(`${base}/api/products?size=48&${qs}`)).json()
      const all = await get(`q=${encodeURIComponent("박스")}`)
      const want = all.items.map((p) => p.id).sort()
      for (const term of ["박ㅅ", "밗", "바"]) {
        const got = await get(`q=${encodeURIComponent(term)}`)
        const ids = got.items.map((p) => p.id)
        const missing = want.filter((id) => !ids.includes(id))
        if (!want.length || missing.length)
          bad.push(
            `「${term}」 박스 ${want.length}개 중 빠짐 ${missing.join(",")}`
          )
      }
      // 영문 · 숫자는 전과 같다(자모로 풀어도 그대로)
      const sku = await get("q=bx0101&field=sku")
      if (sku.total !== 1) bad.push(`bx0101 품번 ${sku.total}(기대 1)`)
      const api = await get(`q=${encodeURIComponent("밗")}`)
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const field = box(s.page)
      await hydrated(field)
      await field.click()
      await field.pressSequentially("밗", { delay: 30 })
      await s.page.waitForURL((u) => u.searchParams.get("q") === "밗", {
        timeout: 8000,
      })
      const cards = s.page.locator("main [data-slot=product-grid] > li")
      await cards.first().waitFor({ timeout: 8000 })
      await sleep(300)
      if ((await cards.count()) !== api.total)
        bad.push(`화면 카드 ${await cards.count()}(API ${api.total})`)
    } finally {
      await s.ctx.close()
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("D1 같은 값은 한 번 · 언제나 0.3초", async () => {
    const bad = []
    const s = await open(1280)
    try {
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const mode = await s.page
        .locator("[data-slot=instant-count]")
        .getAttribute("data-mode")
      if (mode !== "browser")
        bad.push(`길 ${mode}(기대 browser — 받아 둔 목록이 있어도 디바운스)`)
      const sent = []
      s.page.on("request", (r) => {
        const u = new URL(r.url())
        if (
          u.pathname === "/products" &&
          u.searchParams.get("q") != null &&
          r.headers().rsc &&
          !r.headers()["next-router-prefetch"]
        )
          sent.push(u.searchParams.get("q"))
      })
      const field = box(s.page)
      await hydrated(field)
      await field.click()
      await field.pressSequentially("박스", { delay: 30 })
      await field.press("Backspace")
      await field.press("Backspace")
      await field.pressSequentially("박스", { delay: 30 })
      await sleep(100)
      if (q(s.page)) bad.push(`0.3초 전에 주소가 바뀜(q=${q(s.page)})`)
      await s.page.waitForURL((u) => u.searchParams.get("q") === "박스", {
        timeout: 8000,
      })
      await sleep(600)
      const uniq = [...new Set(sent)]
      if (uniq.join(",") !== "박스") bad.push(`보낸 검색어 ${sent.join(",")}`)
    } finally {
      await s.ctx.close()
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  // S350(7차 #7 · #1 어드민 실측 「bx0103」 → 「bx13」): 글자 사이 350ms(디바운스 0.3초보다 길다 — 글자마다 주소가 바뀐다) · 화면 응답 150ms 늦춤(다음 글자 뒤 · 다음 디바운스 전에 옛 값이 도착)
  //   → 늦게 온 옛 주소 값이 치는 중인 칸을 덮지 않는다(초점이 있으면 덮지 않기 — lib/use-search-text.ts)
  await section("S350 글자 사이 350ms — 옛 주소 값이 덮지 않음", async () => {
    const s = await open(1280)
    try {
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      await s.page.route("**/products?*", async (route) => {
        if (route.request().headers().rsc) await sleep(150)
        await route.continue().catch(() => {})
      })
      const field = box(s.page)
      await hydrated(field)
      await field.click()
      const seen = []
      for (const ch of "bx0103") {
        await s.page.keyboard.type(ch)
        await sleep(350)
        seen.push(await field.inputValue())
      }
      await s.page
        .waitForURL((u) => u.searchParams.get("q") === "bx0103", {
          timeout: 8000,
        })
        .catch(() => {})
      await sleep(600)
      const last = await field.inputValue()
      const want = ["b", "bx", "bx0", "bx01", "bx010", "bx0103"]
      if (seen.join() !== want.join() || last !== "bx0103")
        throw new Error(
          `글자마다 ${seen.join(" → ")} · 끝 「${last}」 · 주소 q ${q(s.page)}`
        )
    } finally {
      await s.ctx.close()
    }
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "하이드레이션 전 글 그대로 · Enter · 실시간 뒤로 = 검색 전 화면 · 자모(박ㅅ · 밗 · 바) · 같은 값 한 번 · 언제나 0.3초"
}
