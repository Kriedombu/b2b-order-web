// 동작 시험 — W8 3차 검토 고침(사용자 웹 · 2026-11-09). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1 가입 사업자등록증 칸 폭 · 2 담기 막대 「전체 비우기」(머리 줄 오른쪽 · 회색 → hover 빨강 · 확인 창 · 접어도 보임) ·
// 3 거절 품목 「담지 못한 품목 N개 제거」(아래 줄 왼쪽 · 있을 때만 · 검토 상태 /products?picks=rejected) ·
// 4 알림 — 링크를 누르면 그 자리에서 닫힘 · 3초 · 「×」 안쪽 여백 · hover 원형 배경 · 링크 hover 밑줄
// 목 데이터는 바꾸지 않는다 — 상태는 시험 약속 · 검토 상태로
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W8 3차 검토 고침(사용자 웹)"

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
  const staff = (ctx, path, data) =>
    ctx.request.post(`${base}/api/review/${path}`, { data })
  const pickable = async (page, n) => {
    const out = []
    const cards = page.locator("[data-slot=qty-picker]")
    for (let i = 0; out.length < n && i < (await cards.count()); i++) {
      const c = cards.nth(i)
      const input = c.locator("input")
      if (await input.isDisabled()) continue
      const label = await c.locator("label").first().innerText()
      const rule = (await c.innerText()).match(/최소 (\d+)묶음/)
      const id = await c.evaluate((el) =>
        el
          .closest("li")
          ?.querySelector('a[href^="/products/"]')
          ?.getAttribute("href")
          ?.split("/")
          .pop()
      )
      out.push({
        id,
        name: label.match(/『(.+)』/)[1],
        moq: Number(rule[1]),
        input,
      })
    }
    return out
  }
  const pick = async (page, p) => {
    await p.input.focus()
    await p.input.press("ControlOrMeta+a")
    await page.keyboard.type(String(p.moq))
    await page.keyboard.press("Tab")
  }
  // 색 → 대비(캔버스로 sRGB)
  const contrast = (loc, prop = "color") =>
    loc.evaluate((el, prop) => {
      const cv = document.createElement("canvas").getContext("2d")
      const rgb = (c) => {
        cv.clearRect(0, 0, 1, 1)
        cv.fillStyle = "#000"
        cv.fillStyle = c
        cv.fillRect(0, 0, 1, 1)
        return [...cv.getImageData(0, 0, 1, 1).data.slice(0, 3)]
      }
      const lum = (c) => {
        const [r, g, b] = rgb(c).map((v) => {
          v /= 255
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      let bg = "rgb(255,255,255)"
      for (let e = el; e; e = e.parentElement) {
        const b = getComputedStyle(e).backgroundColor
        if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) {
          bg = b
          break
        }
      }
      const fg = getComputedStyle(el)[prop]
      const a = lum(fg)
      const c = lum(bg)
      return {
        fg,
        ratio: (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05),
        red: rgb(fg)[0] > rgb(fg)[1] + 40,
      }
    }, prop)

  await section("1 사업자등록증 칸 폭", async () => {
    const g = await open(null)
    await openPage(g.page, `${base}/signup`, { waitUntil: "load" })
    const w = await g.page.evaluate(() => {
      const box = (e) => Math.round(e.getBoundingClientRect().width)
      const file = document.querySelector("main input[name=bizCert]")
      const fileBox = file?.closest("label") ?? file?.parentElement
      return {
        file: fileBox ? box(fileBox) : 0,
        password: box(document.querySelector("main input[name=password]")),
      }
    })
    await g.ctx.close()
    if (Math.abs(w.file - w.password) > 1)
      failures.push(`1: 사업자등록증 ${w.file}px · 비밀번호 ${w.password}px`)
  })

  await section("2 전체 비우기", async () => {
    const bad = []
    for (const scheme of ["light", "dark"]) {
      const s = await open("acc-hanbit", { colorScheme: scheme })
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const [a] = await pickable(s.page, 1)
      await pick(s.page, a)
      const bar = s.page.locator("[data-slot=cart-bar]")
      const clear = bar.locator("[data-slot=cart-bar-clear]")
      await clear.waitFor({ timeout: 5000 })
      const toggle = bar.locator("[data-slot=cart-bar-toggle]")
      const pos = await s.page.evaluate(() => {
        const r = (sel) => document.querySelector(sel).getBoundingClientRect()
        const t = r("[data-slot=cart-bar-toggle]")
        const c = r("[data-slot=cart-bar-clear]")
        const b = r("[data-slot=cart-bar] > div")
        return {
          sameRow: Math.abs(t.top + t.height / 2 - (c.top + c.height / 2)) < 6,
          rightEdge: b.right - c.right,
        }
      })
      const idle = await contrast(clear)
      await s.page.mouse.move(5, 5)
      await clear.hover()
      await s.page.waitForTimeout(250)
      const hover = await contrast(clear)
      const border = await clear.evaluate(
        (e) => getComputedStyle(e).borderTopWidth
      )
      // 접어도 보인다
      await press(toggle)
      await s.page.waitForTimeout(300)
      const whenFolded = await clear.isVisible()
      // 확인 창 — 취소면 그대로 · 비우기면 막대가 닫힌다
      await press(clear)
      const dialog = s.page.getByRole("alertdialog")
      await dialog.waitFor({ timeout: 5000 })
      const text = await dialog.innerText()
      await press(dialog.getByRole("button", { name: ko.common.chwiso }))
      await s.page.waitForTimeout(300)
      const kept = await bar.count()
      await press(clear)
      await press(
        s.page
          .getByRole("alertdialog")
          .getByRole("button", { name: ko.componentsProductCartPicker.biugi })
      )
      const gone = await bar
        .waitFor({ state: "detached", timeout: 5000 })
        .then(() => true)
        .catch(() => false)
      await s.ctx.close()
      if (!pos.sameRow || pos.rightEdge > 40)
        bad.push(`${scheme} 자리 ${JSON.stringify(pos)}`)
      if (idle.red || idle.ratio < 4.5)
        bad.push(`${scheme} 평소 ${JSON.stringify(idle)}`)
      if (!hover.red || hover.ratio < 4.5)
        bad.push(`${scheme} hover ${JSON.stringify(hover)}`)
      if (parseFloat(border) > 0) bad.push(`${scheme} 테두리 ${border}`)
      if (!whenFolded) bad.push(`${scheme} 접으면 안 보임`)
      if (!text.includes("담을 목록 1개 품목을 모두 비우시겠습니까?"))
        bad.push(`${scheme} 확인 창 「${text.replace(/\s+/g, " ")}」`)
      if (!kept || !gone)
        bad.push(`${scheme} 취소 뒤 ${kept} · 비우기 뒤 닫힘 ${gone}`)
    }
    if (bad.length) failures.push(`2: ${bad.join(" · ")}`)
  })

  await section("3 거절 품목 제거", async () => {
    const bad = []
    // 실제 거절 — 둘 담고 하나를 판매 중지 → 장바구니에 담기
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const [a, b] = await pickable(s.page, 2)
    await pick(s.page, a)
    await pick(s.page, b)
    const bar = s.page.locator("[data-slot=cart-bar]")
    const drop = bar.locator("[data-slot=cart-bar-drop-rejected]")
    const before = await drop.count()
    await staff(s.ctx, "staff/products", {
      productId: b.id,
      discontinued: true,
    })
    await press(bar.locator("[data-slot=cart-submit]"))
    await bar.locator("[data-slot=cart-rejected]").waitFor({ timeout: 8000 })
    const linkText = (await drop.innerText().catch(() => "")).trim()
    const rowRemove = await bar
      .getByRole("button", { name: `『${b.name}』 품목 제거` })
      .count()
    const sameRow = await s.page.evaluate(() => {
      const d = document.querySelector("[data-slot=cart-bar-drop-rejected]")
      const c = document.querySelector("[data-slot=cart-submit]")
      if (!d || !c) return false
      const r1 = d.getBoundingClientRect()
      const r2 = c.getBoundingClientRect()
      return (
        Math.abs(r1.top + r1.height / 2 - (r2.top + r2.height / 2)) < 12 &&
        r1.left < r2.left
      )
    })
    await press(drop)
    const gone = await bar
      .waitFor({ state: "detached", timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    await staff(s.ctx, "staff/products", {
      productId: b.id,
      discontinued: false,
    })
    await s.ctx.close()
    if (before) bad.push("거절 전에 링크가 보임")
    if (linkText !== "담지 못한 품목 1개 제거") bad.push(`링크 「${linkText}」`)
    if (!rowRemove) bad.push("줄의 「품목 제거」가 없음")
    if (!sameRow) bad.push("링크가 담기 버튼 줄 왼쪽이 아님")
    if (!gone) bad.push("거절 품목을 빼도 막대가 남음")
    // 검토 상태 — 사람이 W2에서 여는 모습
    const r = await open("acc-hanbit")
    await openPage(r.page, `${base}/products?picks=rejected`, {
      waitUntil: "load",
    })
    const shown = await r.page
      .locator("[data-slot=cart-bar-drop-rejected]")
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    await r.ctx.close()
    if (!shown) bad.push("검토 상태 /products?picks=rejected에 링크가 없음")
    if (bad.length) failures.push(`3: ${bad.join(" · ")}`)
  })

  await section("4 알림", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/products/bx-0101`, { waitUntil: "load" })
    await s.page.mouse.move(5, 5)
    await press(s.page.locator("[data-slot=detail-cart]"))
    const t = s.page.locator(".toast-region .toast").last()
    await t.waitFor({ timeout: 5000 })
    const ms = await t
      .locator("[data-slot=toast-timer]")
      .evaluate((e) => parseFloat(getComputedStyle(e).animationDuration))
    const close = t.getByRole("button", {
      name: ko.componentsKitToaster.alrimDatgi,
    })
    const inset = await s.page.evaluate(() => {
      const toast = [...document.querySelectorAll(".toast-region .toast")].pop()
      const c = toast
        .querySelector("[aria-label='알림 닫기']")
        .getBoundingClientRect()
      const r = toast.getBoundingClientRect()
      return { top: c.top - r.top, right: r.right - c.right }
    })
    // 알림이 자리 잡은 뒤에 hover(1.10.0 후속 — 백엔드 벌은 담기 응답 · 화면 갱신이 목보다 늦어, 포인터를 올린 뒤 알림이 움직여
    //   :hover가 풀렸다). 마지막 알림의 위치 · 크기가 100ms 간격으로 두 번 연속 같을 때까지 기다린다(진행 막대 애니메이션은 상자를 바꾸지 않는다)
    await s.page.waitForFunction(
      () => {
        const toast = [
          ...document.querySelectorAll(".toast-region .toast"),
        ].pop()
        if (!toast) return false
        const r = toast.getBoundingClientRect()
        const box = `${r.x},${r.y},${r.width},${r.height}`
        const seen = (window.__toastBoxes ??= [])
        seen.push(box)
        return seen.length >= 3 && seen.slice(-3).every((b) => b === box)
      },
      null,
      { polling: 100, timeout: 5000 }
    )
    await close.hover()
    // 고정 시간 대신 조건 — hover가 걸리고 배경이 칠해질 때까지(전환 포함 · 2초 안). 안 되면 그대로 읽어 아래 판정이 빨강
    await close
      .evaluate(
        (e) =>
          new Promise((resolve) => {
            const until = Date.now() + 2000
            const tick = () => {
              const bg = getComputedStyle(e).backgroundColor
              const painted = !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)
              if ((e.matches(":hover") && painted) || Date.now() > until)
                resolve()
              else requestAnimationFrame(tick)
            }
            tick()
          })
      )
      .catch(() => {})
    const closeHover = await close.evaluate((e) => {
      const cs = getComputedStyle(e)
      return { bg: cs.backgroundColor, radius: cs.borderRadius }
    })
    const link = t.locator("a", {
      hasText: ko.componentsOrdersOrderActions.jangbaguniBogi,
    })
    await link.hover()
    await s.page.waitForTimeout(150)
    const underline = await link.evaluate(
      (e) => getComputedStyle(e).textDecorationLine
    )
    await s.page.mouse.move(5, 5)
    await s.page.waitForTimeout(150)
    const plain = await link.evaluate(
      (e) => getComputedStyle(e).textDecorationLine
    )
    // 링크를 누르면 그 자리에서 닫힘(3초를 기다리지 않음)
    await press(link)
    const closed = await t
      .waitFor({ state: "detached", timeout: 1500 })
      .then(() => true)
      .catch(() => false)
    await s.page.waitForURL((u) => u.pathname === "/cart", { timeout: 8000 })
    await s.ctx.close()
    // 링크가 있는 알림도 3초(6차 검토 1-② — 4차 검토 6의 5초를 되돌림)
    if (Math.abs(ms - 3) > 0.01) bad.push(`막대 ${ms}s(3s)`)
    if (inset.top < 6 || inset.right < 6)
      bad.push(`「×」 모서리 ${JSON.stringify(inset)}`)
    if (
      /rgba\(0, 0, 0, 0\)|transparent/.test(closeHover.bg) ||
      !/50%|9999px|999/.test(closeHover.radius)
    )
      bad.push(`「×」 hover ${JSON.stringify(closeHover)}`)
    if (!underline.includes("underline") || plain.includes("underline"))
      bad.push(`링크 밑줄 hover ${underline} · 평소 ${plain}`)
    if (!closed) bad.push("링크를 눌러도 알림이 남음")
    if (bad.length) failures.push(`4: ${bad.join(" · ")}`)
  })

  await section("4 알림 — 터치(링크 · 글)", async () => {
    // 크롬 터치는 누른 뒤 초점이 알림 안에 남아(:focus-within) 멈췄다 — 링크를 터치하면 그 자리에서 닫히고, 글을 터치해도 시간 안에 닫혀야 한다
    const bad = []
    const mobile = browser.browserType().name() === "chromium"
    for (const target of ["link", "text"]) {
      const s = await open("acc-hanbit", {
        viewport: { width: 360, height: 740 },
        hasTouch: true,
        ...(mobile ? { isMobile: true } : {}),
      })
      await openPage(s.page, `${base}/products/bx-0101`, { waitUntil: "load" })
      await s.page.locator("[data-slot=detail-cart]").tap()
      const t = s.page.locator(".toast-region .toast").last()
      await t.waitFor({ timeout: 5000 })
      if (target === "link")
        await t
          .locator("a", {
            hasText: ko.componentsOrdersOrderActions.jangbaguniBogi,
          })
          .tap()
      else
        await t
          .locator("[class*=toast__title], [data-slot=toast-title]")
          .first()
          .tap()
      const gone = await t
        .waitFor({
          state: "detached",
          timeout: target === "link" ? 1500 : 6000,
        })
        .then(() => true)
        .catch(() => false)
      await s.ctx.close()
      if (!gone) bad.push(`${target === "link" ? "링크" : "글"} 터치 뒤 남음`)
    }
    if (bad.length) failures.push(`4 터치: ${bad.join(" · ")}`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "3차 검토 — 1 · 2 · 3 · 4"
}
