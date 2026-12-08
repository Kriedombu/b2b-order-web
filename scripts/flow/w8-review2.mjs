// 동작 시험 — W8 2차 검토 고침(사용자 웹 · 2026-11-08 · 11-09 · 결정 ① ②). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1 로그인 · 재설정 · 다시 확인 화면은 * 없음 · 2 가입 이메일 칸 폭 · 3 다시 확인 화면에 재설정 링크 없음 · 4 최소에서 − 꺼짐(카드 · 막대 · 이유가 이름에) · 줄여서 빠지지 않음 ·
// 5 「품목 제거」 · 6 막대 기본 펼침 · 펼침 움직임 0.15-0.2초(움직임 줄이기면 0) · 7 담을 목록 유지(계정별 저장 · 화면 옮김 · 새로고침 · 상세 동기화 · 숨는 곳 · 계정 섞임 없음) ·
// 8 알림 — 닫기 늘 보임 · 남은 시간 막대 · 끝나면 사라짐 · 마우스 · 초점 동안만 멈춤
// 목 데이터는 바꾸지 않는다 — 상태는 계정 API · 시험 약속으로
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W8 2차 검토 고침(사용자 웹)"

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
  const stars = (page) =>
    page.evaluate(() =>
      [...document.querySelectorAll("main label")]
        .filter((l) => l.getClientRects().length)
        .filter((l) => getComputedStyle(l, "::after").content.includes("*"))
        .map((l) => l.textContent.trim())
    )
  // 목록 카드 n개(주문할 수 있는 것) — 이름 · 최소 · 단위 · 칸
  const pickable = async (page, n) => {
    const out = []
    const cards = page.locator("[data-slot=qty-picker]")
    for (let i = 0; out.length < n && i < (await cards.count()); i++) {
      const c = cards.nth(i)
      const input = c.locator("input")
      if (await input.isDisabled()) continue
      const label = await c.locator("label").first().innerText()
      const rule = (await c.innerText()).match(
        /최소 (\d+)묶음 · (\d+)묶음 단위/
      )
      out.push({
        name: label.match(/『(.+)』/)[1],
        moq: Number(rule[1]),
        step: Number(rule[2]),
        input,
        card: c,
      })
    }
    return out
  }
  const pick = async (page, p, qty) => {
    await p.input.focus()
    await p.input.press("ControlOrMeta+a")
    await page.keyboard.type(String(qty))
    await page.keyboard.press("Tab")
  }

  await section("1 · 3 * 없음 · 재설정 링크 없음", async () => {
    const bad = []
    const g = await open(null)
    for (const path of [
      "/login",
      "/password-reset",
      "/password-reset?token=gate-token",
    ]) {
      await openPage(g.page, base + path, { waitUntil: "load" })
      const st = await stars(g.page)
      const req = await g.page.locator("main input[required]").count()
      if (st.length || !req)
        bad.push(`${path} * ${st.join(",")} · 필수 칸 ${req}`)
    }
    await g.ctx.close()
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/my/account`, { waitUntil: "load" })
    const box = s.page.locator("[data-slot=reauth]")
    await box.waitFor({ timeout: 8000 })
    const st = await stars(s.page)
    const link = await box.locator('a[href="/password-reset"]').count()
    await s.ctx.close()
    if (st.length || link)
      bad.push(`다시 확인 화면 * ${st.join(",")} · 재설정 링크 ${link}`)
    if (bad.length) failures.push(`1 · 3: ${bad.join(" · ")}`)
  })

  await section("2 가입 이메일 칸 폭", async () => {
    const g = await open(null)
    await openPage(g.page, `${base}/signup`, { waitUntil: "load" })
    const w = await g.page.evaluate(() => {
      const width = (n) =>
        Math.round(
          document
            .querySelector(`main input[name=${n}]`)
            .getBoundingClientRect().width
        )
      return { email: width("email"), password: width("password") }
    })
    await g.ctx.close()
    if (Math.abs(w.email - w.password) > 1)
      failures.push(`2: 이메일 ${w.email}px · 비밀번호 ${w.password}px`)
  })

  await section(
    "4 · 5 · 6 최소에서 − 꺼짐 · 품목 제거 · 기본 펼침",
    async () => {
      const s = await open("acc-hanbit")
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const [a] = await pickable(s.page, 1)
      await pick(s.page, a, a.moq)
      const bar = s.page.locator("[data-slot=cart-bar]")
      const list = bar.locator("[data-slot=cart-bar-list]")
      // 6 기본 펼침
      const openByDefault = await list
        .waitFor({ state: "visible", timeout: 5000 })
        .then(() => true)
        .catch(() => false)
      // 4 카드 · 막대의 −가 최소에서 꺼지고 이름에 이유
      const cardMinus = a.card.locator("[slot=decrement]")
      const listMinus = list.getByRole("button", {
        name: new RegExp(`『${a.name}』 선택한 수량 줄이기`),
      })
      const cardOff = await cardMinus.isDisabled()
      const cardName = (await cardMinus.getAttribute("aria-label")) ?? ""
      const listOff = await listMinus.isDisabled()
      const listName = (await listMinus.getAttribute("aria-label")) ?? ""
      // + 한 번 뒤 − 두 번 → 최소에서 멈추고 빠지지 않는다
      await press(
        list.getByRole("button", { name: `『${a.name}』 선택한 수량 늘리기` })
      )
      await press(listMinus)
      await s.page.waitForTimeout(200)
      const stillIn = await list.locator("[data-pick]").count()
      const atMin = (await a.input.inputValue()).replace(/,/g, "")
      // 카드 칸을 비우면(이 레포가 정함) 목록 수량으로 돌아오고 「품목 제거」 안내
      await a.input.focus()
      await a.input.press("ControlOrMeta+a")
      await a.input.press("Backspace")
      await s.page.keyboard.press("Tab")
      await s.page.waitForTimeout(200)
      const afterEmpty = (await a.input.inputValue()).replace(/,/g, "")
      const note = await a.card.locator("[data-slot=qty-adjusted]").innerText()
      // 5 품목 제거
      const remove = list.getByRole("button", {
        name: `『${a.name}』 품목 제거`,
      })
      const removeText = (await remove.innerText()).trim()
      await press(remove)
      const gone = await bar
        .waitFor({ state: "detached", timeout: 5000 })
        .then(() => true)
        .catch(() => false)
      await s.ctx.close()
      const bad = []
      if (!openByDefault) bad.push("막대가 기본으로 펼쳐지지 않음")
      if (!cardOff || !/최소/.test(cardName))
        bad.push(`카드 − 꺼짐 ${cardOff} 「${cardName}」`)
      if (!listOff || !/최소/.test(listName))
        bad.push(`막대 − 꺼짐 ${listOff} 「${listName}」`)
      if (stillIn !== 1 || Number(atMin) !== a.moq)
        bad.push(`+ − − 뒤 목록 ${stillIn}(1) · 수량 ${atMin}(${a.moq})`)
      if (
        Number(afterEmpty) !== a.moq ||
        !note.includes(ko.componentsProductCartPicker.pummokJegeo2)
      )
        bad.push(`칸 비움 뒤 ${afterEmpty}(${a.moq}) · 안내 「${note}」`)
      if (removeText !== ko.componentsProductCartPicker.pummokJegeo2 || !gone)
        bad.push(`제거 버튼 「${removeText}」 · 막대 닫힘 ${gone}`)
      if (bad.length) failures.push(`4 · 5 · 6: ${bad.join(" · ")}`)
    }
  )

  await section("6 펼침 움직임", async () => {
    const bad = []
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const s = await open("acc-hanbit", { reducedMotion })
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const [a] = await pickable(s.page, 1)
      await pick(s.page, a, a.moq)
      const bar = s.page.locator("[data-slot=cart-bar]")
      await bar.locator("[data-slot=cart-bar-list]").waitFor({ timeout: 5000 })
      const d = await bar.locator("[data-slot=cart-bar-fold]").evaluate((e) => {
        const cs = getComputedStyle(e)
        return {
          dur: Math.max(
            ...cs.transitionDuration.split(",").map((x) => parseFloat(x))
          ),
          prop: cs.transitionProperty,
        }
      })
      await press(bar.locator("[data-slot=cart-bar-toggle]"))
      await s.page.waitForTimeout(400)
      const closed = await bar
        .locator("[data-slot=cart-bar-fold]")
        .getAttribute("data-open")
      await s.ctx.close()
      const ok =
        reducedMotion === "reduce" ? d.dur === 0 : d.dur >= 0.15 && d.dur <= 0.2
      if (!ok || closed !== "false")
        bad.push(`${reducedMotion}: ${JSON.stringify(d)} · 접은 뒤 ${closed}`)
    }
    if (bad.length) failures.push(`6 움직임: ${bad.join(" · ")}`)
  })

  await section("7 담을 목록 유지", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    const bar = s.page.locator("[data-slot=cart-bar]")
    const listText = async () =>
      (await bar.count())
        ? (await bar.locator("[data-slot=cart-bar-list]").innerText()).replace(
            /\s+/g,
            " "
          )
        : ""
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const [a] = await pickable(s.page, 1)
    const id = await a.card.evaluate((el) => {
      const link = el.closest("li")?.querySelector('a[href^="/products/"]')
      return link?.getAttribute("href")?.split("/").pop()?.split("?")[0]
    })
    await pick(s.page, a, a.moq)
    // 상세 — 수량 칸이 목록 수와 같다 · 상세에서 + → 막대가 바뀜 · 막대에서 + → 상세 칸이 바뀜
    await openPage(s.page, `${base}/products/${id}`, { waitUntil: "load" })
    const detail = s.page.locator("[data-slot=detail-buy]")
    const detailInput = detail.locator("input").first()
    await bar.waitFor({ timeout: 5000 })
    const d0 = (await detailInput.inputValue()).replace(/,/g, "")
    await press(
      detail.getByRole("button", {
        name: ko.componentsProductDetailBuy.suryangNeulrigi,
      })
    )
    await s.page.waitForTimeout(300)
    const afterDetail = await listText()
    await press(
      bar.getByRole("button", { name: `『${a.name}』 선택한 수량 늘리기` })
    )
    await s.page.waitForTimeout(300)
    const d2 = (await detailInput.inputValue()).replace(/,/g, "")
    if (Number(d0) !== a.moq) bad.push(`상세 칸 ${d0}(${a.moq})`)
    if (!afterDetail.includes(`${a.moq + a.step}묶음`))
      bad.push(
        `상세 + 뒤 막대 「${afterDetail.slice(0, 60)}」(${a.moq + a.step}묶음)`
      )
    if (Number(d2) !== a.moq + 2 * a.step)
      bad.push(`막대 + 뒤 상세 칸 ${d2}(${a.moq + 2 * a.step})`)
    // 다른 목록 · 새로고침
    await openPage(s.page, `${base}/products?tab=new`, { waitUntil: "load" })
    if (!(await listText()).includes(a.name)) bad.push("다른 목록에 막대 없음")
    await s.page.reload({ waitUntil: "load" })
    await bar.waitFor({ timeout: 5000 }).catch(() => {})
    if (!(await listText()).includes(a.name)) bad.push("새로고침 뒤 막대 없음")
    // 숨는 곳
    await openPage(s.page, `${base}/cart`, { waitUntil: "load" })
    await s.page.waitForTimeout(300)
    if (await bar.count()) bad.push("장바구니 화면에 막대가 보임")
    // 다른 계정(같은 브라우저) — 섞이지 않음 · 돌아오면 그대로
    await logIn(s.ctx, base, "acc-dawon")
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    await s.page.waitForTimeout(300)
    if (await bar.count()) bad.push("다온 계정에 한빛 목록이 보임")
    await logIn(s.ctx, base, "acc-hanbit")
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    await bar.waitFor({ timeout: 5000 }).catch(() => {})
    if (!(await listText()).includes(a.name))
      bad.push("한빛으로 돌아오니 목록이 없음")
    // 로그아웃하면 지움
    await press(
      s.page
        .locator("header [data-slot=account-trigger]")
        .filter({ visible: true })
    )
    await press(
      s.page.getByRole("menuitem", {
        name: ko.componentsAccountSettingsForms.rogeuaut,
      })
    )
    await s.page.waitForURL((u) => u.pathname === "/", { timeout: 8000 })
    await logIn(s.ctx, base, "acc-hanbit")
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    await s.page.waitForTimeout(300)
    if (await bar.count()) bad.push("로그아웃 뒤에도 목록이 남음")
    await s.ctx.close()
    if (bad.length) failures.push(`7: ${bad.join(" · ")}`)
  })

  await section("8 알림", async () => {
    const bad = []
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const s = await open("acc-hanbit", { reducedMotion })
      await openPage(s.page, `${base}/products/bx-0101`, { waitUntil: "load" })
      await s.page.mouse.move(5, 5)
      await press(s.page.locator("[data-slot=detail-cart]"))
      const t = s.page.locator(".toast-region .toast").last()
      await t.waitFor({ timeout: 5000 })
      const bar = t.locator("[data-slot=toast-timer]")
      const w = () =>
        bar.evaluate((e) => {
          const r = e.getBoundingClientRect()
          return { left: r.left, right: r.right }
        })
      const close = await t
        .getByRole("button", { name: ko.componentsKitToaster.alrimDatgi })
        .evaluate((b) => {
          const cs = getComputedStyle(b)
          return {
            opacity: cs.opacity,
            bg: cs.backgroundColor,
            visible: cs.visibility,
          }
        })
      const w0 = await w()
      await s.page.waitForTimeout(400)
      const w1 = await w()
      // 초점이 알림 안(링크)에 있는 동안 멈춘다 — 노출이 3초라 먼저 잰다(멈춘 동안은 시간이 흐르지 않음)
      await t.locator("a").first().focus()
      // 멈춤은 다음 프레임부터 — 3초 노출이면 한 프레임이 약 2px라 한 번 쉬고 잰다
      await s.page.waitForTimeout(100)
      const f0 = await w()
      await s.page.waitForTimeout(400)
      const f1 = await w()
      await s.page.locator("main h1").first().click()
      // 마우스를 올리면 멈춘다
      await t.hover()
      await s.page.waitForTimeout(100)
      const h0 = await w()
      await s.page.waitForTimeout(400)
      const h1 = await w()
      await s.page.mouse.move(5, 5)
      await s.page.waitForTimeout(400)
      const m1 = await w()
      // 끝나면 반드시 사라진다(3초 + 멈춘 시간 — 넉넉히 12초 · 3차 검토 4에서 8초 → 3초라 기다림을 0.4초씩으로)
      const gone = await t
        .waitFor({ state: "detached", timeout: 12000 })
        .then(() => true)
        .catch(() => false)
      await s.ctx.close()
      const label = reducedMotion
      if (close.opacity !== "1" || close.visible !== "visible")
        bad.push(`${label} 닫기 ${JSON.stringify(close)}`)
      if (!/rgba\(0, 0, 0, 0\)|transparent/.test(close.bg))
        bad.push(`${label} 닫기 배경 ${close.bg}`)
      const shrink = w1.right < w0.right - 2 && Math.abs(w1.left - w0.left) < 1
      if (
        reducedMotion === "reduce" ? Math.abs(w1.right - w0.right) > 1 : !shrink
      )
        bad.push(`${label} 막대 ${JSON.stringify([w0, w1])}`)
      if (reducedMotion !== "reduce") {
        if (Math.abs(h1.right - h0.right) > 1)
          bad.push(`마우스 올린 동안 막대가 흐름 ${h0.right} → ${h1.right}`)
        if (!(m1.right < h1.right - 2))
          bad.push(`마우스를 뗀 뒤 다시 흐르지 않음 ${h1.right} → ${m1.right}`)
        if (Math.abs(f1.right - f0.right) > 1)
          bad.push(`초점 동안 막대가 흐름 ${f0.right} → ${f1.right}`)
      }
      if (!gone) bad.push(`${label} 12초 뒤에도 남음`)
    }
    if (bad.length) failures.push(`8: ${bad.join(" · ")}`)
  })

  await section(
    "8 알림 — 누르고 치우면 닫힘(가끔 안 사라진 원인)",
    async () => {
      // 알림 글을 마우스로 누르면 초점이 알림 안에 남아 HeroUI가 시계를 멈췄다(세 엔진 재현) — 누른 뒤 마우스를 치우면 시간 안에 닫혀야 한다
      const s = await open("acc-hanbit")
      await openPage(s.page, `${base}/products/bx-0101`, { waitUntil: "load" })
      await press(s.page.locator("[data-slot=detail-cart]"))
      const t = s.page.locator(".toast-region .toast").last()
      await t.waitFor({ timeout: 5000 })
      await t
        .locator("[class*=toast__title], [data-slot=toast-title]")
        .first()
        .click()
      await s.page.mouse.move(5, 5)
      const gone = await t
        .waitFor({ state: "detached", timeout: 10000 })
        .then(() => true)
        .catch(() => false)
      await s.ctx.close()
      if (!gone) failures.push("8 누름: 알림을 누르고 치운 뒤 10초에도 남음")
    }
  )

  if (failures.length) throw new Error(failures.join(" / "))
  return "2차 검토 — 1 · 2 · 3 · 4 · 5 · 6 · 7 · 8"
}
