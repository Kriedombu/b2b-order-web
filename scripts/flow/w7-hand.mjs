// 동작 시험 — W7 사람 손 시험 고침(사용자 웹 · 사람 손 시험 ①-⑨ · 2026-11-08). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 절마다 번호 하나: ⑦ 뒤로 가기 때 진행 막대 · ① 필수 칸 * · ④ 세로 폼 · ②③ 계정 정보 한 화면 · ⑥⑧ 담기 막대 펼침 · ⑨ 담은 뒤 알림 링크
// 목 데이터는 바꾸지 않는다 — 상태는 계정 API · 시험 약속(/api/review/*)으로
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W7 사람 손 시험 고침(사용자 웹)"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  // 입력 화면 — 계정마다(손님 · 한빛). /checkout은 장바구니에 주문할 수 있는 줄이 있어야 칸이 그려진다
  const FORMS = [
    [null, "/login"],
    [null, "/signup"],
    [null, "/password-reset"],
    [null, "/password-reset?token=gate-token"],
    ["acc-hanbit", "/my/account"],
    ["acc-hanbit", "/my/tax-info"],
    ["acc-hanbit", "/my/withdraw"],
    ["acc-hanbit", "/my/inquiries/new"],
    ["acc-hanbit", "/checkout"],
  ]
  const reauth = (ctx) =>
    ctx.request.post(`${base}/api/me/reauth`, {
      data: { password: "test1234" },
    })
  const readyCart = async (ctx) => {
    for (const l of (await (await ctx.request.get(`${base}/api/cart`)).json())
      .lines)
      await ctx.request.post(`${base}/api/cart/lines/${l.product.id}/remove`)
    await ctx.request.post(`${base}/api/cart/lines`, {
      data: { lines: [{ productId: "bx-0101", quantity: 2 }] },
    })
  }
  const open = async (user, viewport = { width: 1280, height: 900 }) => {
    const ctx = await browser.newContext({ viewport, locale: "ko-KR" })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    const page = await ctx.newPage()
    return { ctx, page }
  }

  await section("⑦ 뒤로 가기 때 진행 막대", async () => {
    const s = await open("acc-hanbit")
    const bad = []
    for (const [from, to] of [
      ["/my", "/cart"],
      ["/cart", "/products"],
    ]) {
      await openPage(s.page, base + from, { waitUntil: "load" })
      const link = s.page
        .locator(`header a[href="${to}"]`)
        .filter({ visible: true })
        .first()
      await link.click()
      await s.page.waitForURL((u) => u.pathname === to, { timeout: 8000 })
      await s.page.waitForTimeout(300)
      await s.page.goBack()
      await s.page.waitForURL((u) => u.pathname === from, { timeout: 8000 })
      // 막대는 누른 뒤 150ms부터 — 넉넉히 1.2초 동안 여러 번 본다
      let seen = 0
      for (let i = 0; i < 6; i++) {
        await s.page.waitForTimeout(200)
        seen += await s.page.locator("[data-slot=nav-progress]").count()
      }
      if (seen) bad.push(`${from} → ${to} → 뒤로: 막대 ${seen}번 보임`)
    }
    await s.ctx.close()
    if (bad.length) failures.push(`⑦ ${bad.join(" · ")}`)
  })

  await section("① 필수 칸 빨간 *", async () => {
    const bad = []
    for (const scheme of ["light", "dark"])
      for (const [user, path] of FORMS) {
        const s = await open(user)
        await s.page.emulateMedia({ colorScheme: scheme })
        if (path === "/checkout") await readyCart(s.ctx)
        // 계정 정보는 비밀번호 다시 확인 뒤에 폼이 그려진다(계약 1.9.0 · 손 시험 ⑤-1)
        if (path === "/my/account") await reauth(s.ctx)
        await openPage(s.page, base + path, { waitUntil: "load" })
        // 2차 검토 ①(2026-11-09): 칸이 둘 이하이고 모두 당연히 필요한 화면(로그인 · 비밀번호 재설정)은 * 를 붙이지 않는다 — 칸은 그대로 required
        const quiet = path === "/login" || path.startsWith("/password-reset")
        const r = await s.page.evaluate((quiet) => {
          // 색 문자열(oklch 포함) → sRGB — 캔버스에 칠해 읽는다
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
          const bgOf = (el) => {
            for (let e = el; e; e = e.parentElement) {
              const b = getComputedStyle(e).backgroundColor
              if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b
            }
            return getComputedStyle(document.body).backgroundColor
          }
          const out = []
          for (const i of document.querySelectorAll(
            "main input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), main textarea"
          )) {
            if (
              !i.getClientRects().length ||
              i.closest("[data-slot=number-field-group]")
            )
              continue
            const label = i.id && document.querySelector(`label[for="${i.id}"]`)
            if (!label) continue
            const after = getComputedStyle(label, "::after")
            const star = after.content.includes("*")
            const name = label.textContent.trim().slice(0, 12)
            if ((quiet ? false : i.required) !== star)
              out.push(`${name} 필수 ${i.required} · * ${star}`)
            if (star) {
              const a = lum(after.color)
              const b = lum(bgOf(label))
              const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
              if (ratio < 4.5) out.push(`${name} * 대비 ${ratio.toFixed(2)}`)
            }
          }
          for (const g of document.querySelectorAll("main [role=radiogroup]"))
            if (g.getAttribute("aria-required") !== "true")
              out.push(
                `${g.getAttribute("aria-label") ?? "라디오 묶음"} aria-required 없음`
              )
          return out
        }, quiet)
        await s.ctx.close()
        for (const x of r) bad.push(`${path} ${scheme}: ${x}`)
      }
    if (bad.length) failures.push(`① ${bad.slice(0, 8).join(" · ")}`)
  })

  await section("④ 세로 폼", async () => {
    const bad = []
    for (const [user, path] of FORMS) {
      const s = await open(user)
      if (path === "/checkout") await readyCart(s.ctx)
      if (path === "/my/account") await reauth(s.ctx)
      await openPage(s.page, base + path, { waitUntil: "load" })
      const r = await s.page.evaluate(() => {
        const out = []
        for (const f of document.querySelectorAll("main form")) {
          const boxes = [
            ...f.querySelectorAll(
              "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea"
            ),
          ]
            .filter(
              (i) =>
                i.getClientRects().length &&
                !i.closest("[data-slot=number-field-group]")
            )
            .map((i) => {
              const r = i.getBoundingClientRect()
              const l = i.id && document.querySelector(`label[for="${i.id}"]`)
              const lr = l?.getBoundingClientRect()
              return {
                n: i.name,
                top: r.top,
                bottom: r.bottom,
                above: !lr || lr.bottom <= r.top + 1,
              }
            })
          for (const b of boxes)
            if (!b.above) out.push(`${b.n} 이름표가 칸 위가 아님`)
          for (let i = 0; i < boxes.length; i++)
            for (let j = i + 1; j < boxes.length; j++)
              if (
                boxes[i].top < boxes[j].bottom &&
                boxes[j].top < boxes[i].bottom
              )
                out.push(`${boxes[i].n} · ${boxes[j].n} 한 줄`)
        }
        return out
      })
      await s.ctx.close()
      for (const x of r) bad.push(`${path}: ${x}`)
    }
    if (bad.length) failures.push(`④ ${bad.slice(0, 8).join(" · ")}`)
  })

  await section("②③ 계정 정보 한 화면", async () => {
    const s = await open("acc-hanbit")
    const me = await (await s.ctx.request.get(`${base}/api/me`)).json()
    await openPage(s.page, `${base}/my`, { waitUntil: "load" })
    const shortcut = await s.page
      .locator("main a", { hasText: ko.common.bimilbeonhoByeongyeong })
      .count()
    await reauth(s.ctx)
    await openPage(s.page, `${base}/my/account`, { waitUntil: "load" })
    const r = await s.page.evaluate((email) => {
      const main = document.querySelector("main")
      const shown = main.querySelector("[data-slot=login-email]")
      // 1.11.0 바 ②: 내 정보 · 회사 연락처는 보기 → 수정 구역 — 보기 이름표(dt)와 폼 이름표를 화면 차례로
      const labels = [
        ...main.querySelectorAll("form label, [data-slot=detail-section] dt"),
      ]
        .filter((l) => l.getClientRects().length)
        .map((l) => l.textContent.replace("*", "").trim())
      const emailInput = [...main.querySelectorAll("input")].some(
        (i) => i.value === email
      )
      const first = main.querySelector("[data-slot=login-email], form")
      return {
        text: shown?.textContent ?? "",
        note: shown?.parentElement?.textContent ?? "",
        firstIsEmail: first?.getAttribute("data-slot") === "login-email",
        labels,
        emailInput,
      }
    }, me.email)
    await s.ctx.close()
    const vx = ko.componentsAccountAccountSections
    const want = [
      vx.ireum,
      vx.yeonrakcheo,
      vx.alrimBateulImeil,
      // 회사 연락처(계약 1.10.0 · 결정 ⑩ — 회사 정보 안 · 상호 · 사업자번호 · 대표자는 읽기만) — 1.11.0 바 ② 보기(상세 주소는 수정 폼에서)
      vx.hoesaJeonhwa,
      vx.upyeonbeonho,
      vx.saeopjangJuso,
      // 6차 #1(2026-11-15): 비밀번호 변경은 맨 아래 · 보기 구역(「수정」을 눌러야 새 비밀번호 칸)
      vx.bimilbeonho,
    ]
    if (
      shortcut ||
      !r.text.includes(me.email) ||
      !r.note.includes(ko.common.gogaeksenteo) ||
      !r.firstIsEmail ||
      JSON.stringify(r.labels) !== JSON.stringify(want)
    )
      failures.push(
        `②③ /my 바로가기 비밀번호 변경 ${shortcut} · 이메일 글 「${r.text}」 · 안내에 고객센터 ${r.note.includes(ko.common.gogaeksenteo)} · 맨 위 ${r.firstIsEmail} · 이름표 ${r.labels.join(",")}`
      )
  })

  // 목록에서 주문할 수 있는 카드 n개 — 이름 · 최소 · 단위(카드의 「최소 N묶음 · M묶음 단위」)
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
      })
    }
    return out
  }
  // 칸은 초점으로 연다 — 좁은 폭에서는 아래 막대가 카드 칸을 덮어 click이 막대를 누른다(사람은 스크롤해 누른다)
  const pick = async (page, p, qty) => {
    await p.input.focus()
    await p.input.press("ControlOrMeta+a")
    await page.keyboard.type(String(qty))
    await page.keyboard.press("Tab")
  }

  await section("⑥ 담기 막대 펼침", async () => {
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const [a, b] = await pickable(s.page, 2)
    await pick(s.page, a, a.moq)
    await pick(s.page, b, b.moq)
    const bar = s.page.locator("[data-slot=cart-bar]")
    // 2차 검토 ⑥(2026-11-09): 막대는 기본으로 펼쳐져 있다
    const list = bar.locator("[data-slot=cart-bar-list]")
    await list.waitFor({ timeout: 5000 })
    const listed = await list.innerText()
    await press(
      list.getByRole("button", { name: `『${a.name}』 선택한 수량 늘리기` })
    )
    await s.page.waitForTimeout(200)
    const up = await a.input.inputValue()
    await press(list.getByRole("button", { name: `『${b.name}』 품목 제거` }))
    await s.page.waitForTimeout(200)
    const leftB = await b.input.inputValue()
    const items = await list.locator("[data-pick]").count()
    // 2차 검토 ④(2026-11-09): 줄여서 빼는 길은 없다 — 남은 품목도 「품목 제거」로 빼면 막대가 닫힌다
    await press(list.getByRole("button", { name: `『${a.name}』 품목 제거` }))
    const gone = await bar
      .waitFor({ state: "detached", timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    await s.ctx.close()
    if (
      !listed.includes(a.name) ||
      !listed.includes(b.name) ||
      Number(up.replace(/,/g, "")) !== a.moq + a.step ||
      leftB !== "" ||
      items !== 1 ||
      !gone
    )
      failures.push(
        `⑥ 목록 「${listed.replace(/\s+/g, " ").slice(0, 60)}」 · + 뒤 ${up}(${a.moq + a.step}) · 삭제 뒤 카드 「${leftB}」 · 남은 ${items}(1) · 품목 제거 뒤 막대 닫힘 ${gone}`
      )
    // 좁은 폭: 여섯 개를 펼쳐도 화면을 덮지 않고 안에서 스크롤 · --float-h가 펼친 높이를 따라간다(B17 · B18)
    const n = await open("acc-hanbit", { width: 360, height: 740 })
    await openPage(n.page, `${base}/products`, { waitUntil: "load" })
    for (const p of await pickable(n.page, 6)) await pick(n.page, p, p.moq)
    const nbar = n.page.locator("[data-slot=cart-bar]")
    await nbar.locator("[data-slot=cart-bar-list]").waitFor({ timeout: 5000 })
    await n.page.waitForTimeout(300)
    const m = await n.page.evaluate(() => {
      const bar = document.querySelector("[data-slot=cart-bar]")
      const list = document.querySelector("[data-slot=cart-bar-list]")
      return {
        bar: bar.offsetHeight,
        view: innerHeight,
        scrolls: list.scrollHeight > list.clientHeight,
        overflow: getComputedStyle(list).overflowY,
        floatH: parseFloat(
          document.documentElement.style.getPropertyValue("--float-h")
        ),
      }
    })
    await n.ctx.close()
    if (
      m.bar > m.view * 0.6 ||
      !/auto|scroll/.test(m.overflow) ||
      Math.abs(m.floatH - m.bar) > 1
    )
      failures.push(`⑥ 360 펼침 ${JSON.stringify(m)}`)
  })

  await section("⑧ 막대의 견적함 담기", async () => {
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const [a] = await pickable(s.page, 1)
    await pick(s.page, a, a.moq)
    const bar = s.page.locator("[data-slot=cart-bar]")
    const cartBtn = await bar.locator("[data-slot=cart-submit]").innerText()
    await press(bar.locator("[data-slot=quote-submit]"))
    const toast = s.page
      .locator(".toast-region .toast")
      .filter({ hasText: "견적함에 담았" })
    const shown = await toast
      .waitFor({ timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    const basket = await (
      await s.ctx.request.get(`${base}/api/quote-basket`)
    ).json()
    await s.ctx.close()
    const d = await open("acc-dawon")
    await openPage(d.page, `${base}/products`, { waitUntil: "load" })
    const [x] = await pickable(d.page, 1)
    await pick(d.page, x, x.moq)
    await d.page.locator("[data-slot=cart-bar]").waitFor({ timeout: 5000 })
    const dawonQuote = await d.page.locator("[data-slot=quote-submit]").count()
    await d.ctx.close()
    if (
      cartBtn.trim() !== ko.componentsProductCartPicker.jangbagunieDamgi ||
      !shown ||
      !basket.lines.some((l) => l.product.name === a.name) ||
      dawonQuote
    )
      failures.push(
        `⑧ 장바구니 버튼 「${cartBtn.trim()}」 · 견적함 알림 ${shown} · 견적함에 ${a.name} ${basket.lines.some((l) => l.product.name === a.name)} · 다온(견적 권한 없음) 견적함 버튼 ${dawonQuote}`
      )
  })

  await section("⑨ 담은 뒤 알림 링크", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    const linkIn = async (where, href, text) => {
      const l = s.page
        .locator(`.toast-region .toast a[href="${href}"]`)
        .filter({ hasText: text })
      const ok = await l
        .first()
        .waitFor({ timeout: 5000 })
        .then(() => true)
        .catch(() => false)
      if (!ok) bad.push(`${where} 알림에 「${text}」(${href}) 없음`)
    }
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const [a] = await pickable(s.page, 1)
    await pick(s.page, a, a.moq)
    await press(s.page.locator("[data-slot=cart-submit]"))
    await linkIn(
      "목록 막대",
      "/cart",
      ko.componentsOrdersOrderActions.jangbaguniBogi
    )
    // 담은 뒤 화면 다시 읽기(router.refresh)가 끝난 뒤 옮긴다 — 파이어폭스는 진행 중이면 다음 이동을 끊는다(NS_BINDING_ABORTED · 백엔드 짝 실측)
    const settled = () => s.page.waitForLoadState("networkidle").catch(() => {})
    await settled()
    await openPage(s.page, `${base}/products/bx-0101`, { waitUntil: "load" })
    await press(s.page.locator("[data-slot=detail-cart]"))
    await linkIn(
      "상세 장바구니",
      "/cart",
      ko.componentsOrdersOrderActions.jangbaguniBogi
    )
    await press(s.page.locator("[data-slot=detail-quote]"))
    await linkIn(
      "상세 견적함",
      "/quote-basket",
      ko.componentsCartCartView.gyeonjeokhamBogi
    )
    await settled()
    await openPage(s.page, `${base}/my/orders?status=shipped`, {
      waitUntil: "load",
    })
    await press(
      s.page
        .locator("table")
        .getByRole("button", { name: ko.common.jumun2 })
        .first()
    )
    const result = s.page.locator("[data-command=result]")
    await result.waitFor({ timeout: 8000 })
    if (
      !(await result
        .locator('a[href="/cart"]')
        .filter({ hasText: ko.componentsOrdersOrderActions.jangbaguniBogi })
        .count())
    )
      bad.push("재주문 결과에 「장바구니 보기」 없음")
    await s.ctx.close()
    if (bad.length) failures.push(`⑨ ${bad.join(" · ")}`)
  })

  await section("1.8.0 주문 상세 — 담당자 취소 · 계좌 끝 4자리", async () => {
    const s = await open("acc-hanbit")
    // or-10: 거래처 취소 요청(무통장 · 환불 계좌) — 가린 번호 + 안내
    await openPage(s.page, `${base}/my/orders/or-10`, { waitUntil: "load" })
    const dealer = await s.page.locator("[data-slot=claim]").innerText()
    // 담당자 취소는 어드민 연산이라 목에서 만들 수 없다 — 검토 상태로 본다
    await openPage(s.page, `${base}/my/orders/or-10?state=staff-canceled`, {
      waitUntil: "load",
    })
    const staffBox = s.page.locator("[data-slot=claim]")
    const staff = await staffBox.innerText().catch(() => "")
    const by = await staffBox
      .getAttribute("data-requested-by")
      .catch(() => null)
    await s.ctx.close()
    if (
      !dealer.includes("*3333") ||
      !dealer.includes("끝 4자리") ||
      !dealer.includes(ko.appMyOrdersIdPage.chwisoYocheong) ||
      !staff.includes(ko.appMyOrdersIdPage.damdangjaChwiso) ||
      by !== "staff"
    )
      failures.push(
        `1.8.0 상세: 거래처 「${dealer.replace(/\s+/g, " ")}」 · 담당자 「${staff.replace(/\s+/g, " ")}」(${by})`
      )
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "W7 손 시험 — ⑦ · ① · ④ · ②③ · ⑥ · ⑧ · ⑨ · 1.8.0 상세"
}
