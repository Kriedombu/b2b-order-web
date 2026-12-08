// 동작 시험 — W8 개선 묶음 Z-4 초점 · 칸 · 맨 위로(W8 개선 목록 R35 · N03 · D10 — 셋 다 「재측정이 먼저」). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// R35 키보드로 수량을 넣고 담기 막대 「장바구니에 담기」를 Enter — 모두 담겨 막대가 사라져도 초점이 BODY로 가지 않는다(마지막으로 고친 수량 칸 또는 본문)
// N03 장바구니 수량 칸에 큰 수(3,000 · 10,000)가 잘리지 않는다 — 폭 360 · 1280, 칸의 글자 폭 ≤ 칸 안쪽 폭
//     (bx-0101 재고를 시험 약속으로 늘려 담는다 — 목 재고 400)
// D10 「맨 위로」를 누르면 위로 다 갈 때까지(scrollY 0) 단추가 남고 · 끝에 scrollY 0. 크롬은 CPU 4배 감속(CDP Emulation.setCPUThrottlingRate — 합본 D10 조건)
import { readFileSync } from "node:fs"

import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "W8 개선 Z-4 초점 · 칸 · 맨 위로(담은 뒤 초점 · 장바구니 큰 수 · 맨 위로 끝까지)"

const STOCK0 = JSON.parse(
  readFileSync("lib/mock/fixtures/data.json", "utf8")
).products.find((p) => p.id === "bx-0101").stockQty

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (user, opts = {}) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
      ...opts,
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }
  const chromium = browser.browserType().name() === "chromium"

  await section("R35 담은 뒤 초점", async () => {
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const cards = s.page.locator("[data-slot=product-card]")
    let input = null
    for (let i = 0; i < (await cards.count()); i++) {
      const inp = cards.nth(i).locator("[data-slot=qty-picker] input")
      if ((await inp.count()) && !(await inp.isDisabled())) {
        input = inp
        break
      }
    }
    if (!input) throw new Error("수량을 넣을 카드가 없음")
    // 키보드만 — 칸에 초점 · 수량 입력 · Tab으로 확정
    await input.focus()
    await s.page.keyboard.type("5")
    await s.page.keyboard.press("Tab")
    const add = s.page.locator("[data-slot=cart-bar]").getByRole("button", {
      name: ko.componentsProductCartPicker.jangbagunieDamgi,
    })
    await add.waitFor({ timeout: 5000 })
    await add.focus()
    await s.page.keyboard.press("Enter")
    await s.page
      .locator("[data-slot=cart-bar]")
      .waitFor({ state: "detached", timeout: 8000 })
    await s.page.waitForTimeout(300)
    const at = await s.page.evaluate(() => {
      const a = document.activeElement
      return {
        tag: a?.tagName ?? "null",
        label: a?.getAttribute("aria-label") ?? a?.id ?? "",
        inMain: !!a?.closest("main"),
      }
    })
    const isInput = await input.evaluate((el) => el === document.activeElement)
    await s.ctx.close()
    if (at.tag === "BODY" || at.tag === "null" || !(isInput || at.inMain))
      throw new Error(
        `담은 뒤 초점 ${at.tag} 「${at.label}」(기대 고친 수량 칸 또는 본문)`
      )
  })

  await section("N03 장바구니 큰 수", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    const req = s.ctx.request
    const post = async (p, data) => {
      const r = await req.post(`${base}${p}`, data ? { data } : undefined)
      if (r.status() >= 300) throw new Error(`${p} → ${r.status()}`)
      return r
    }
    await post("/api/review/staff/products", {
      productId: "bx-0101",
      stock: 100000,
    })
    for (const l of (await (await req.get(`${base}/api/cart`)).json()).lines)
      await post(`/api/cart/lines/${l.product.id}/remove`)
    try {
      for (const qty of [3000, 10000]) {
        await post(`/api/cart/lines/bx-0101/remove`)
        await post("/api/cart/lines", {
          lines: [{ productId: "bx-0101", quantity: qty }],
        })
        for (const width of [360, 1280]) {
          await s.page.setViewportSize({ width, height: 800 })
          await openPage(s.page, `${base}/cart`, { waitUntil: "load" })
          const input = s.page.getByRole("textbox", {
            name: /택배 박스 1호.*수량/,
          })
          const m = await input.first().evaluate((el) => {
            const cs = getComputedStyle(el)
            const c = document.createElement("canvas").getContext("2d")
            c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
            // tabular-nums — 캔버스는 글꼴 기능을 못 켜 숫자 폭이 조금 다를 수 있다(추정 ±1px)
            const text = c.measureText(el.value).width
            // 상자 폭에서 테두리 · 안쪽 여백을 뺀다 — 파이어폭스는 입력 칸의 clientWidth가 이미 안쪽 여백을 뺀 값(실측 상자 94 · clientWidth 70)
            const inner =
              el.getBoundingClientRect().width -
              parseFloat(cs.borderLeftWidth) -
              parseFloat(cs.borderRightWidth) -
              parseFloat(cs.paddingLeft) -
              parseFloat(cs.paddingRight)
            return {
              value: el.value,
              text: Math.ceil(text),
              inner: Math.floor(inner),
              scroll: el.scrollWidth > el.clientWidth,
            }
          })
          if (m.text > m.inner || m.scroll)
            bad.push(
              `${width} 「${m.value}」 글자 ${m.text}px > 칸 ${m.inner}px${m.scroll ? " · 넘침" : ""}`
            )
        }
      }
    } finally {
      await post(`/api/cart/lines/bx-0101/remove`).catch(() => {})
      await post("/api/review/staff/products", {
        productId: "bx-0101",
        stock: STOCK0,
      }).catch(() => {})
      await s.ctx.close()
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section(
    `D10 맨 위로 끝까지${chromium ? "(CPU 4배 감속)" : ""}`,
    async () => {
      const s = await open(null, { viewport: { width: 1280, height: 720 } })
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      if (chromium) {
        const cdp = await s.ctx.newCDPSession(s.page)
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
      }
      await s.page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight)
      )
      const btn = s.page.locator("[data-slot=back-to-top] button")
      await btn.waitFor({ timeout: 5000 })
      await s.page.waitForTimeout(300)
      const startY = await s.page.evaluate(() => window.scrollY)
      // 프레임마다 [scrollY, 단추 있음]
      await s.page.evaluate(() => {
        window.__btt = []
        const tick = () => {
          window.__btt.push([
            Math.round(window.scrollY),
            !!document.querySelector("[data-slot=back-to-top] button"),
          ])
          if (window.__btt.length < 2000)
            window.__bttFrame = requestAnimationFrame(tick)
        }
        tick()
      })
      await press(btn)
      await s.page
        .waitForFunction(() => window.scrollY === 0, null, { timeout: 8000 })
        .catch(() => {})
      await s.page.waitForTimeout(500)
      const r = await s.page.evaluate(() => {
        cancelAnimationFrame(window.__bttFrame)
        const t = window.__btt
        const lost = t.find(([y, b]) => y > 0 && !b)
        return {
          endY: Math.round(window.scrollY),
          lost: lost ? lost[0] : null,
          frames: t.length,
        }
      })
      await s.ctx.close()
      const bad = []
      if (r.endY !== 0)
        bad.push(`끝 scrollY ${r.endY}(시작 ${startY}) — 중간에 멈춤`)
      if (r.lost !== null)
        bad.push(
          `scrollY ${r.lost}에서 단추가 사라짐(시작 ${startY} · 프레임 ${r.frames})`
        )
      if (bad.length) throw new Error(bad.join(" · "))
    }
  )

  if (failures.length) throw new Error(failures.join(" / "))
  return "R35 · N03 · D10"
}
