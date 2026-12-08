// 동작 시험 — W8 개선 첫 화면 속도(합본 D12 · N04 · 2026-11-10). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 원인 실측(로컬 운영 빌드 · Lighthouse 12.8.2 모바일 · devtools 감속 다섯 번 — W8 개선): 세 화면 모두 LCP = FCP —
//   첫 그림을 렌더 차단 CSS가 막았다: 쓰지 않는 세리프 웹 글꼴(Noto Serif KR — @font-face 249개 · CSS 155KB) · 고정폭 글꼴 미리 받기(23KB)가 대역을 나눔 ·
//   LCP 그림(목록 첫 줄 · 상세 큰 그림)이 낮은 우선순위 · 필터 조작 때 걸린 조건 줄이 생기며 격자가 밀림(CLS 0.682)
// 1 렌더 차단 CSS에 세리프 웹 글꼴 없음 · 글꼴 미리 받기 없음 / 2 목록 첫 줄 · 상세 큰 그림 fetchpriority=high /
// 3 (크롬 — CDP 감속) 폭 412 터치 · CPU 4배 · 화면 응답(RSC) 0.9초 늦춤 · 서랍에서 분류 바꾸기 · 재고 거르기 → CLS(입력 직후 뺌) 0.1 미만
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W8 개선 — 첫 화면 속도(글꼴 · 그림 우선순위 · 필터 CLS)"

const OBS = () => {
  window.__ls = []
  new PerformanceObserver((l) => {
    for (const e of l.getEntries())
      window.__ls.push({ t: e.startTime, v: e.value, input: e.hadRecentInput })
  }).observe({ type: "layout-shift", buffered: true })
}

// 세션 창(1초 간격 · 5초 상한) 최대 — web-vitals CLS 정의
const clsOf = (entries) => {
  let max = 0
  let cur = 0
  let start = -1
  let prev = -1
  for (const e of entries.filter((x) => !x.input)) {
    if (prev >= 0 && e.t - prev < 1000 && e.t - start < 5000) cur += e.v
    else {
      cur = e.v
      start = e.t
    }
    prev = e.t
    max = Math.max(max, cur)
  }
  return max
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
  const open = async (opts = {}) => {
    const ctx = await browser.newContext({
      viewport: { width: 412, height: 823 },
      locale: "ko-KR",
      ...opts,
    })
    return { ctx, page: await ctx.newPage() }
  }

  await section("1 렌더 차단 글꼴", async () => {
    const s = await open()
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const r = await s.page.evaluate(() => {
      let serif = 0
      for (const sh of document.styleSheets) {
        let rules = []
        try {
          rules = [...sh.cssRules]
        } catch {
          continue
        }
        for (const rule of rules)
          if (
            rule.constructor.name === "CSSFontFaceRule" &&
            /Noto Serif/i.test(rule.style.getPropertyValue("font-family"))
          )
            serif++
      }
      return {
        serif,
        preload: document.querySelectorAll('link[rel="preload"][as="font"]')
          .length,
      }
    })
    await s.ctx.close()
    if (r.serif) failures.push(`1: 세리프 웹 글꼴 @font-face ${r.serif}개`)
    if (r.preload) failures.push(`1: 글꼴 미리 받기 ${r.preload}개`)
  })

  await section("2 LCP 그림 우선순위", async () => {
    const s = await open()
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    // 첫 줄(카드 둘) 가운데 사진이 있는 카드의 그림 — 사진이 없는 상품은 분류 아이콘이라 그림이 없다
    const list = await s.page
      .locator("[data-slot=product-grid] [data-slot=product-card]")
      .evaluateAll((cs) =>
        cs
          .slice(0, 2)
          .map((c) => c.querySelector("img"))
          .filter(Boolean)
          .map((i) => i.getAttribute("fetchpriority"))
      )
    await openPage(s.page, `${base}/products/bx-0101`, { waitUntil: "load" })
    const detail = await s.page
      .locator("main img")
      .first()
      .getAttribute("fetchpriority")
    await s.ctx.close()
    if (!list.length || list.some((p) => p !== "high"))
      failures.push(`2: 목록 첫 줄 그림 fetchpriority ${JSON.stringify(list)}`)
    if (detail !== "high")
      failures.push(`2: 상세 큰 그림 fetchpriority ${detail}`)
  })

  if (browser.browserType().name() === "chromium")
    await section("3 필터 조작 CLS(412 · CPU 4배 · 응답 0.9초)", async () => {
      const s = await open({
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      })
      await s.page.addInitScript(OBS)
      // 화면 응답(RSC)을 늦춘다 — 빠르면 이동이 「입력 직후」(0.5초)에 묻혀 0이 된다(스테이징은 응답이 늦다)
      await s.page.route(
        (u) => u.searchParams.has("_rsc"),
        async (r) => {
          await new Promise((ok) => setTimeout(ok, 900))
          await r.continue().catch(() => {})
        }
      )
      const cdp = await s.ctx.newCDPSession(s.page)
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      await s.page.waitForTimeout(1500)
      const t0 = await s.page.evaluate(() => performance.now())
      const drawer = s.page.getByRole("button", { name: /^필터/ }).first()
      await drawer.click()
      const dialog = s.page.locator("[role=dialog]")
      await dialog.waitFor({ timeout: 5000 })
      await dialog.locator("a").nth(1).click()
      await s.page.waitForTimeout(3000)
      const stock = dialog.getByRole("link", {
        name: ko.appProductsPage.jaegoIteumman,
        exact: true,
      })
      if (await stock.count()) {
        await stock.first().click()
        await s.page.waitForTimeout(3000)
      }
      const v = clsOf(
        (await s.page.evaluate(() => window.__ls)).filter((e) => e.t >= t0)
      )
      await s.ctx.close()
      if (!(v < 0.1))
        failures.push(`3: 필터 조작 CLS ${v.toFixed(3)}(0.1 미만)`)
    })

  if (failures.length) throw new Error(failures.join(" / "))
  return "첫 화면 — 세리프 웹 글꼴 · 글꼴 미리 받기 없음 · LCP 그림 우선 · 필터 CLS 0.1 미만"
}
