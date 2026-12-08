// 동작 시험 — W7 검증 결함 고침(사용자 웹 몫 · W7 결함 합본 1절 — 2026-11-07). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 절마다 결함 번호 하나. 긴 값 · 큰 수량은 목 데이터를 바꾸지 않고 계정 API · 시험 약속(/api/review/*)으로 만든다(목 데이터는 백엔드 시드 · 어드민 사본)
// B01 재고 < MOQ면 「없음」 · B08 재주문에서 빠진 품목 이름 · 이유 · B11 · D04 긴 값 넘침 · B12 장바구니 큰 금액 · 수량 「+」 ·
// B13 · D05 화면을 옮기는 동안 표시 · B14 로그아웃 실패 · B16 결제창 로그인 길 · B17 담기 막대 밑 Tab 초점 ·
// B18 · D09 맨 위로 단추가 누르는 요소를 가림 · D06 접근 이름에 보이는 글 · D07 로그인 뒤 목록 조건 · D08 apple-touch-icon · manifest ·
// N2-1 결제창에서 뒤로 → 결제 대기 주문 길 · C02 수량 칸이 값을 맞추면 알림
import { AGREED } from "../lib/agreements.mjs"
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W7 검증 결함 고침(사용자 웹)"

const SHIP = {
  receiver: "김하나",
  phone: "010-0000-0001",
  zip: "10010",
  address: "경기도 김포시 견본로 12",
  detail: null,
}
const seenOf = (cart) =>
  cart.lines.map((l) => ({
    productId: l.product.id,
    quantity: l.quantity,
    packPrice: l.product.price?.packPrice ?? 0,
  }))

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  // Tab 뒤 두 프레임 — 웹킷은 초점 요소를 다음 그리기 때 화면 안으로 옮긴다(부하가 있으면 바로 재면 옮기기 전 자리 · 실측 2026-11-07)
  const settle = (page) =>
    page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r))
        )
    )
  const open = async (user, viewport = { width: 1280, height: 900 }) => {
    const ctx = await browser.newContext({ viewport, locale: "ko-KR" })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    const page = await ctx.newPage()
    const get = async (path) => (await ctx.request.get(base + path)).json()
    const post = (path, data) => ctx.request.post(base + path, { data })
    return { ctx, page, get, post }
  }
  const staff = (ctx, path, data) =>
    ctx.request.post(`${base}/api/review/${path}`, { data })
  const emptyCart = async (s) => {
    for (const l of (await s.get("/api/cart")).lines)
      await s.post(`/api/cart/lines/${l.product.id}/remove`)
  }

  await section("B01 재고 < MOQ", async () => {
    const s = await open("acc-hanbit")
    // bx-0101: MOQ 2 — 재고 1이면 한 번도 주문할 수 없다
    await staff(s.ctx, "staff/products", { productId: "bx-0101", stock: 1 })
    const p = await s.get("/api/products/bx-0101")
    const list = await s.get("/api/products?inStock=true&size=48&q=bx-0101")
    await openPage(s.page, `${base}/products/bx-0101`, { waitUntil: "load" })
    const add = s.page.locator("[data-slot=detail-cart]")
    const off = await add.isDisabled().catch(() => false)
    await staff(s.ctx, "staff/products", { productId: "bx-0101", stock: 400 })
    await s.ctx.close()
    if (p.stock !== "out" || list.items.some((i) => i.id === "bx-0101") || !off)
      failures.push(
        `B01: 재고 표시 ${p.stock}(out) · 재고 있음 필터에 남음 ${list.items.some((i) => i.id === "bx-0101")} · 담기 막힘 ${off}`
      )
  })

  await section("B08 재주문 빠진 품목", async () => {
    const s = await open("acc-hanbit")
    const o = await s.get("/api/orders/or-07")
    const line = o.lines[0]
    await staff(s.ctx, "staff/products", {
      productId: line.productId,
      discontinued: true,
    })
    await openPage(s.page, `${base}/my/orders?status=shipped`, {
      waitUntil: "load",
    })
    await press(
      s.page.getByRole("button", { name: `주문 ${o.number} 재주문` }).first()
    )
    const result = s.page.locator("[data-command=result]")
    await result.waitFor({ timeout: 8000 })
    const text = await result.innerText()
    await staff(s.ctx, "staff/products", {
      productId: line.productId,
      discontinued: false,
    })
    await s.ctx.close()
    const all = o.lines.length === 1
    if (
      !text.includes(line.name) ||
      !text.includes(ko.appMyQuotesIdPage.panmaeJungji) ||
      (all && text.includes("담긴 품목은"))
    )
      failures.push(
        `B08: 「${text.replace(/\s+/g, " ")}」(품목 「${line.name}」 · 이유 판매 중지${all ? " · 하나도 못 담음" : ""})`
      )
  })

  await section("B11 · D04 긴 값", async () => {
    const s = await open("acc-hanbit", { width: 320, height: 800 })
    const longMail =
      "purchasing.department.manager.hanbitmulsan@hanbit-industrial-supply.example.co.kr"
    const me = await s.get("/api/me")
    await s.post("/api/me/profile", {
      manager: { ...me.manager, email: longMail },
    })
    await emptyCart(s)
    await s.post("/api/cart/lines", {
      lines: [{ productId: "bx-0101", quantity: 2 }],
    })
    const cart = await s.get("/api/cart")
    const placed = await (
      await s.post("/api/orders", {
        source: { kind: "cart" },
        agreements: AGREED, // 계약 1.10.0 R07 — 주문 약관 동의 필수
        shipping: {
          ...SHIP,
          receiver: "가".repeat(30),
          address: "경기도김포시견본로".repeat(13).slice(0, 120),
          detail: "견본빌딩".repeat(15),
        },
        payMethod: "transfer",
        expectedTotal: cart.totals.total,
        expectedLines: seenOf(cart),
      })
    ).json()
    const inquiry = await (
      await s.post("/api/inquiries", {
        subject: ko.common.jumunseo.repeat(30).slice(0, 80),
        body: "견적요청".repeat(200).slice(0, 2000),
        productId: null,
        orderId: null,
      })
    ).json()
    const paths = [
      "/my",
      "/my/account",
      "/my/orders",
      `/my/orders/${placed.id}`,
      `/orders/${placed.id}/complete`,
      "/my/inquiries",
      `/my/inquiries/${inquiry.id}`,
      "/my/payments",
      "/my/shipping",
    ]
    const wide = []
    for (const width of [320, 360]) {
      await s.page.setViewportSize({ width, height: 800 })
      for (const path of paths) {
        await openPage(s.page, base + path, { waitUntil: "load" })
        const w = await s.page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          view: innerWidth,
        }))
        if (w.scroll > w.view) wide.push(`${path} ${width}px ${w.scroll}`)
      }
    }
    await s.post("/api/me/profile", { manager: me.manager })
    await s.ctx.close()
    if (wide.length) failures.push(`B11: 가로 넘침 ${wide.join(" · ")}`)
  })

  await section("B12 장바구니 큰 금액 · 수량", async () => {
    const s = await open("acc-hanbit", { width: 360, height: 800 })
    await emptyCart(s)
    await staff(s.ctx, "staff/products", {
      productId: "bx-0101",
      stock: 99_999_999,
    })
    await s.post("/api/cart/lines", {
      lines: [{ productId: "bx-0101", quantity: 99_999_998 }],
    })
    await openPage(s.page, `${base}/cart`, { waitUntil: "load" })
    const card = s.page.locator("[data-line=bx-0101]")
    const plus = card.getByRole("button", { name: /수량 늘리기/ })
    const r = await plus.evaluate((b) => {
      const box = b.getBoundingClientRect()
      const card = b.closest("[data-line]").getBoundingClientRect()
      const top = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2
      )
      return {
        inCard: box.left >= card.left - 0.5 && box.right <= card.right + 0.5,
        inView: box.right <= innerWidth,
        width: Math.round(box.width),
        hit: !!top && (top === b || b.contains(top)),
      }
    })
    await emptyCart(s)
    await staff(s.ctx, "staff/products", { productId: "bx-0101", stock: 400 })
    await s.ctx.close()
    if (!r.inCard || !r.inView || r.width < 24 || !r.hit)
      failures.push(`B12: 「+」 ${JSON.stringify(r)}`)
  })

  await section("B13 · D05 화면을 옮기는 동안", async () => {
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/`, { waitUntil: "load" })
    // 머리글 메뉴의 Next 링크(클라이언트 이동) — 그 화면의 서버 응답(RSC)을 잠시 붙잡는다
    const link = s.page
      .locator('header a[href^="/products"]')
      .filter({ visible: true })
      .first()
    const target = new URL(await link.getAttribute("href"), base)
    let release
    const gate = new Promise((r) => (release = r))
    await s.page.route(
      (u) => u.searchParams.has("_rsc") && u.pathname === target.pathname,
      async (route) => {
        await gate
        await route.continue()
      }
    )
    await link.click()
    const shown = await s.page
      .locator("[data-slot=nav-progress]")
      .waitFor({ state: "visible", timeout: 3000 })
      .then(() => true)
      .catch(() => false)
    release()
    await s.page.waitForURL((u) => u.pathname === target.pathname, {
      timeout: 8000,
    })
    const gone = await s.page
      .locator("[data-slot=nav-progress]")
      .waitFor({ state: "hidden", timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    await s.ctx.close()
    if (!shown || !gone)
      failures.push(
        `B13: ${target.pathname}로 옮기는 동안 표시 ${shown} · 다 옮긴 뒤 사라짐 ${gone}`
      )
  })

  await section("B14 로그아웃 실패", async () => {
    const s = await open("acc-hanbit")
    await s.page.route("**/api/auth/logout", (r) => r.abort("connectionreset"))
    await openPage(s.page, `${base}/my`, { waitUntil: "load" })
    await press(s.page.locator("[data-slot=logout]"))
    const shown = await s.page
      .locator("[data-slot=form-result][data-result=error]")
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    const stay = new URL(s.page.url()).pathname
    // 머리글 계정 메뉴
    await press(
      s.page.locator("header [data-slot=account-trigger]").filter({
        visible: true,
      })
    )
    await press(
      s.page.getByRole("menuitem", {
        name: ko.componentsAccountSettingsForms.rogeuaut,
      })
    )
    const toast = await s.page
      .locator(".toast-region .toast")
      .filter({
        hasText: ko.componentsAccountSettingsForms.rogeuauthaji,
      })
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    await s.page.waitForTimeout(500)
    const stay2 = new URL(s.page.url()).pathname
    const me = (await s.ctx.request.get(`${base}/api/me`)).status()
    await s.ctx.close()
    if (!shown || stay !== "/my" || !toast || stay2 !== "/my" || me !== 200)
      failures.push(
        `B14: 마이페이지 오류 ${shown} · 머문 곳 ${stay} · 메뉴 알림 ${toast} · ${stay2} · 세션 ${me}`
      )
  })

  await section("B16 결제창 로그인 길", async () => {
    const s = await open(null)
    const bad = []
    for (const path of [
      "/checkout/pay/or-03",
      "/checkout/pay/or-03/fail?code=PAY_PROCESS_CANCELED",
      "/checkout/pay/or-03/success?paymentKey=k&amount=1",
    ]) {
      await s.page.goto(base + path, { waitUntil: "load" })
      const u = new URL(s.page.url())
      if (u.pathname !== "/login" || u.searchParams.get("next") !== path)
        bad.push(`${path} → ${u.pathname}${u.search}`)
    }
    await s.ctx.close()
    if (bad.length) failures.push(`B16: ${bad.join(" · ")}`)
  })

  await section("B17 담기 막대 밑 Tab 초점", async () => {
    const s = await open("acc-hanbit", { width: 1280, height: 850 })
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const field = s.page
      .locator("[data-slot=qty-picker] input:not([disabled])")
      .first()
    await field.click()
    await s.page.keyboard.type("10")
    await s.page.keyboard.press("Tab")
    const bar = s.page.locator("[data-slot=cart-bar]")
    await bar.waitFor({ timeout: 5000 })
    const hidden = []
    for (let i = 0; i < 160; i++) {
      await s.page.keyboard.press("Tab")
      await settle(s.page)
      const r = await s.page.evaluate(() => {
        const el = document.activeElement
        const bar = document.querySelector("[data-slot=cart-bar]")
        if (!el || !bar || bar.contains(el) || el === document.body) return null
        const a = el.getBoundingClientRect()
        const b = bar.getBoundingClientRect()
        return {
          name: (el.getAttribute("aria-label") || el.textContent || el.tagName)
            .trim()
            .slice(0, 20),
          under: a.bottom > b.top + 1,
          inFooter: !!el.closest("footer"),
        }
      })
      if (r?.inFooter) break
      if (r?.under) hidden.push(r.name)
    }
    await s.ctx.close()
    if (hidden.length)
      failures.push(
        `B17: 막대 밑에 숨은 초점 ${hidden.slice(0, 4).join(" · ")}`
      )
  })

  await section("B18 · D09 맨 위로 단추", async () => {
    const bad = []
    for (const width of [360, 768]) {
      const s = await open("acc-hanbit", { width, height: 740 })
      // 장바구니 · 주문서에 줄이 있어야 수량 「+」 · 삭제 · 주문서 칸이 그려진다
      await emptyCart(s)
      await s.post("/api/cart/lines", {
        lines: [
          { productId: "bx-0101", quantity: 2 },
          { productId: "bx-0210", quantity: 5 },
          { productId: "fm-0502", quantity: 4 },
          { productId: "bx-0103", quantity: 1 },
        ],
      })
      for (const path of ["/products", "/cart", "/checkout", "/my/orders"]) {
        await openPage(s.page, base + path, { waitUntil: "load" })
        // ① 맨 아래까지 내렸을 때 누르는 요소와 겹치지 않는다
        await s.page.evaluate(() => scrollTo(0, document.body.scrollHeight))
        await s.page.waitForTimeout(400)
        const atEnd = await s.page.evaluate(() => {
          const btn = document.querySelector("[data-slot=back-to-top] button")
          if (!btn) return []
          const b = btn.getBoundingClientRect()
          return [
            ...document.querySelectorAll(
              "main a, main button, main input, main textarea, main [role=radio], footer a"
            ),
          ]
            .filter((e) => !btn.contains(e) && e.getClientRects().length)
            .filter((e) => {
              const a = e.getBoundingClientRect()
              return (
                a.left < b.right &&
                b.left < a.right &&
                a.top < b.bottom &&
                b.top < a.bottom
              )
            })
            .map((e) =>
              (e.getAttribute("aria-label") || e.textContent || e.tagName)
                .trim()
                .slice(0, 16)
            )
        })
        if (atEnd.length)
          bad.push(`${path} ${width}px 끝: ${atEnd.slice(0, 3).join(" · ")}`)
        // ② Tab 초점이 단추 밑에 숨지 않는다(SC 2.4.11)
        await s.page.evaluate(() => scrollTo(0, 0))
        await s.page.locator("body").press("Home")
        for (let i = 0; i < 120; i++) {
          await s.page.keyboard.press("Tab")
          await settle(s.page)
          const r = await s.page.evaluate(() => {
            const el = document.activeElement
            const btn = document.querySelector("[data-slot=back-to-top] button")
            if (!el || el === document.body) return null
            if (btn === el) return { end: true }
            if (!btn) return null
            const a = el.getBoundingClientRect()
            const b = btn.getBoundingClientRect()
            const hit =
              a.left < b.right &&
              b.left < a.right &&
              a.top < b.bottom &&
              b.top < a.bottom
            return {
              hit,
              footer: !!el.closest("footer"),
              name: (el.getAttribute("aria-label") || el.textContent || "")
                .trim()
                .slice(0, 16),
            }
          })
          if (r?.end) break
          if (r?.hit) {
            bad.push(`${path} ${width}px 초점: ${r.name}`)
            break
          }
        }
      }
      await s.ctx.close()
    }
    if (bad.length) failures.push(`B18: ${bad.slice(0, 6).join(" / ")}`)
  })

  await section("D06 접근 이름", async () => {
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/my/orders/or-01`, { waitUntil: "load" })
    const btn = s.page.locator("[data-command=irreversible]")
    const label = (await btn.getAttribute("aria-label")) ?? ""
    const shown = (await btn.innerText()).trim()
    await s.ctx.close()
    if (!label.includes(shown) || !label.startsWith(shown))
      failures.push(`D06: 보이는 글 「${shown}」 · 접근 이름 「${label}」`)
  })

  await section("D07 로그인 뒤 목록 조건", async () => {
    const s = await open(null)
    const bad = []
    for (const path of [
      "/my/orders?status=paid",
      "/my/quotes?status=offered",
      "/my/inquiries?status=answered",
    ]) {
      await openPage(s.page, base + path, { waitUntil: "load" })
      const href = await s.page
        .locator("main a", { hasText: ko.common.rogeuin })
        .first()
        .getAttribute("href")
      const next = new URL(href, base).searchParams.get("next")
      if (next !== path) bad.push(`${path} → next ${next}`)
    }
    await s.ctx.close()
    if (bad.length) failures.push(`D07: ${bad.join(" · ")}`)
  })

  await section("D08 apple-touch-icon · manifest", async () => {
    const s = await open(null)
    const m = await s.ctx.request.get(`${base}/manifest.webmanifest`)
    const type = m.headers()["content-type"] ?? ""
    const body = m.ok() ? await m.json().catch(() => null) : null
    await openPage(s.page, `${base}/`, { waitUntil: "load" })
    const links = await s.page.evaluate(() => ({
      manifest: document
        .querySelector("link[rel=manifest]")
        ?.getAttribute("href"),
      apple: document
        .querySelector("link[rel=apple-touch-icon]")
        ?.getAttribute("href"),
    }))
    const icon = links.apple
      ? await s.ctx.request.get(new URL(links.apple, base).href)
      : null
    await s.ctx.close()
    if (
      m.status() !== 200 ||
      !/manifest\+json/.test(type) ||
      !body?.name ||
      !links.manifest ||
      icon?.status() !== 200 ||
      !/image\/png/.test(icon?.headers()["content-type"] ?? "")
    )
      failures.push(
        `D08: manifest ${m.status()} ${type} 이름 ${body?.name} · link manifest ${links.manifest} · apple ${links.apple} ${icon?.status()}`
      )
  })

  await section("N2-1 결제창에서 뒤로", async () => {
    const s = await open("acc-hanbit")
    await emptyCart(s)
    await s.post("/api/cart/lines", {
      lines: [{ productId: "bx-0101", quantity: 2 }],
    })
    await openPage(s.page, `${base}/checkout`, { waitUntil: "load" })
    await s.page.locator("[data-slot=place-order]:not([disabled])").waitFor({
      timeout: 8000,
    })
    await press(s.page.locator("[data-pay=card]"))
    await press(s.page.locator("[data-slot=agree]"))
    await press(s.page.locator("[data-slot=place-order]"))
    await s.page.waitForURL(/\/checkout\/pay\//, { timeout: 8000 })
    const id = new URL(s.page.url()).pathname.split("/")[3]
    await s.page.goBack({ waitUntil: "load" })
    const link = s.page.locator(`main a[href*="${id}"]`)
    const found = await link
      .first()
      .waitFor({ timeout: 8000 })
      .then(() => true)
      .catch(() => false)
    await s.ctx.close()
    if (!found)
      failures.push(
        `N2-1: 뒤로 온 주문서(${s.page.url()})에 결제 대기 주문 ${id} 링크 없음`
      )
  })

  await section("C02 수량 칸이 값을 맞추면 알림", async () => {
    const s = await open("acc-hanbit")
    const bad = []
    // fm-0502: MOQ 4 · 주문 단위 2
    const check = async (where, input, want) => {
      await input.click()
      await input.press("ControlOrMeta+a")
      await s.page.keyboard.type(want.typed)
      await s.page.keyboard.press("Tab")
      const note = s.page
        .locator("[data-slot=qty-adjusted]")
        .filter({ hasText: want.note })
      const ok = await note
        .first()
        .waitFor({ timeout: 4000 })
        .then(() => true)
        .catch(() => false)
      const value = await input.inputValue()
      if (!ok || value !== want.value)
        bad.push(
          `${where} ${want.typed} → ${value}(${want.value}) · 알림 「${want.note}」 ${ok}`
        )
    }
    await openPage(s.page, `${base}/products/fm-0502`, { waitUntil: "load" })
    const detail = s.page.locator("[data-slot=detail-buy] input").first()
    await check("상세", detail, {
      typed: "5",
      value: "6",
      note: ko.appProductsIdPage.jumunDanwi,
    })
    await check("상세", detail, {
      typed: "1",
      value: "4",
      note: "최소 주문 수량",
    })
    await openPage(s.page, `${base}/products?q=fm-0502`, { waitUntil: "load" })
    const pick = s.page.locator("[data-slot=qty-picker] input").first()
    await check("목록", pick, {
      typed: "7",
      value: "8",
      note: ko.appProductsIdPage.jumunDanwi,
    })
    await s.ctx.close()
    if (bad.length) failures.push(`C02: ${bad.join(" · ")}`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "W7 결함 — B01 · B08 · B11 · B12 · B13 · B14 · B16 · B17 · B18 · D06 · D07 · D08 · N2-1 · C02"
}
