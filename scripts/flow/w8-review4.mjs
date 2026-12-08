// 동작 시험 — W8 4차 검토 고침(사용자 웹 · 2026-11-09). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1 카드 수량 줄은 링크 밖(390 터치 · 화면 아래 끝 · 담기 막대가 가리는 자리) · 「+」 「−」 높이 44 · 그림 · 이름은 상세로 ·
// 2 메인 카테고리 이름 한 줄 + 말줄임 · 칸 높이 같음 · 전체 이름(title · 화면 읽기) · 3 담기 막대 품목 이름 한 줄 + 말줄임 · 4 그 이름 → 상세 링크 ·
// 5 머리글 검색 칸 없음(6차 #6 — 그 전: 검색 결과에서만 검색어 · 다른 화면이면 비움) · 6 링크 있는 알림 3초(6차 검토 1-② — 그 전 5초) · 오류 알림은 닫을 때까지(6차 ④ 4 — 그 전 3초) · 7 알림 링크 누르는 영역 44 · 화살표(→)
// 목 데이터는 바꾸지 않는다 — 상태는 시험 약속 · 검토 상태로
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W8 4차 검토 고침(사용자 웹)"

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
  const PHONE = {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  }
  // 카드 하나의 줄(수량 줄 — 카드 왼쪽 끝 ~ 오른쪽 끝)을 4px 격자로 훑어 링크가 잡히는 점 · 막대가 아닌데 카드 밖인 점
  const scanRow = (page, cardIndex) =>
    page.evaluate((i) => {
      const card = document.querySelectorAll("[data-slot=product-card]")[i]
      const q = card.querySelector("[data-slot=qty-picker]")
      const c = card.getBoundingClientRect()
      const r = q.getBoundingClientRect()
      const bar = document
        .querySelector("[data-slot=cart-bar]")
        ?.getBoundingClientRect()
      const hits = []
      for (let y = Math.ceil(r.top) + 1; y < r.bottom - 1; y += 4)
        for (let x = Math.ceil(c.left) + 1; x < c.right - 1; x += 4) {
          if (y < 0 || y >= innerHeight) continue
          const e = document.elementFromPoint(x, y)
          if (!e) continue
          if (bar && y >= bar.top) {
            // 막대가 가리는 자리 — 막대가 잡혀야 한다
            if (!e.closest("[data-slot=cart-bar]"))
              hits.push(`막대 자리 ${x},${y} ${e.tagName}`)
          } else if (e.closest("a")) hits.push(`${x},${y} 링크`)
        }
      return hits
    }, cardIndex)
  // 카드 i의 수량 줄 아래 끝을 화면 y(아래 끝 · 막대 위)로 옮긴다
  const placeRow = (page, i, bottom) =>
    page.evaluate(
      ([i, bottom]) => {
        const q = document
          .querySelectorAll("[data-slot=product-card]")
          [i].querySelector("[data-slot=qty-picker]")
        const b = q.getBoundingClientRect().bottom
        const target =
          bottom === "screen"
            ? innerHeight - 3
            : (document
                .querySelector("[data-slot=cart-bar]")
                ?.getBoundingClientRect().top ?? innerHeight) + bottom
        window.scrollBy(0, b - target)
      },
      [i, bottom]
    )
  const pickableCards = async (page) => {
    const out = []
    const cards = page.locator("[data-slot=product-card]")
    for (let i = 0; i < (await cards.count()); i++) {
      const input = cards.nth(i).locator("[data-slot=qty-picker] input")
      if ((await input.count()) && !(await input.isDisabled())) out.push(i)
    }
    return out
  }

  await section("1 카드 수량 줄", async () => {
    const bad = []
    const s = await open("acc-hanbit", PHONE)
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const [a, b] = await pickableCards(s.page)
    const card = s.page.locator("[data-slot=product-card]").nth(a)
    const id = (
      await card.locator("[data-slot=product-link]").getAttribute("href")
    )
      .split("/")
      .pop()
    // 화면 아래 끝에 걸친 카드
    await placeRow(s.page, a, "screen")
    await s.page.waitForTimeout(200)
    const edge = await scanRow(s.page, a)
    if (edge.length)
      bad.push(`아래 끝 카드 수량 줄에 링크 ${edge.length}점(${edge[0]})`)
    const inc = card.getByRole("button", { name: /수량 늘리기/ })
    const dec = card.getByRole("button", { name: /수량 줄이기/ })
    for (const [n, btn] of [
      ["+", inc],
      ["−", dec],
    ]) {
      const h = (await btn.boundingBox())?.height ?? 0
      if (h < 44) bad.push(`「${n}」 높이 ${Math.round(h)}px`)
    }
    const url0 = s.page.url()
    const value = () =>
      card.locator("[data-slot=qty-picker] input").inputValue()
    // 아래 끝에서 「+」 한 번(누르면 담기 막대가 떠 이 카드를 가린다 — 나머지는 막대 위로 옮겨서)
    await inc
      .tap({ timeout: 5000 })
      .catch(() => bad.push("아래 끝 「+」 터치 실패"))
    await s.page.waitForTimeout(300)
    const v0 = await value()
    if (s.page.url() !== url0)
      bad.push(`아래 끝 「+」 터치 뒤 주소 ${s.page.url()}`)
    if (!v0) bad.push("아래 끝 「+」 터치 뒤 수량 없음")
    await s.page.locator("[data-slot=cart-bar]").waitFor({ timeout: 5000 })
    await placeRow(s.page, a, -3)
    await s.page.waitForTimeout(200)
    await inc.tap({ timeout: 5000 }).catch(() => bad.push("「+」 터치 실패"))
    await s.page.waitForTimeout(300)
    const v1 = await value()
    await dec.tap({ timeout: 5000 }).catch(() => bad.push("「−」 터치 실패"))
    await s.page.waitForTimeout(300)
    const v2 = await value()
    if (s.page.url() !== url0)
      bad.push(`「+」 「−」 터치 뒤 주소 ${s.page.url()}`)
    if (!v1 || v1 === v0 || v2 !== v0) bad.push(`수량 ${v0} → ${v1} → ${v2}`)
    // 담기 막대가 떠 있는 동안 — 막대 바로 위 카드 · 막대가 가리는 카드
    await placeRow(s.page, b, -3)
    await s.page.waitForTimeout(200)
    const above = await scanRow(s.page, b)
    if (above.length)
      bad.push(`막대 위 카드 수량 줄 ${above.length}점(${above[0]})`)
    await placeRow(s.page, b, 30)
    await s.page.waitForTimeout(200)
    const under = await scanRow(s.page, b)
    if (under.length)
      bad.push(`막대가 가린 카드 수량 줄 ${under.length}점(${under[0]})`)
    // 그림 · 이름은 상세로 — 그 자리를 화면 좌표로 터치(무엇이 위에 있든 그 점)
    const tapCenter = async (loc) => {
      await loc.scrollIntoViewIfNeeded()
      const r = await loc.boundingBox()
      await s.page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2)
    }
    const toDetail = () =>
      s.page
        .waitForURL((u) => u.pathname === `/products/${id}`, { timeout: 8000 })
        .then(() => true)
        .catch(() => false)
    await tapCenter(card.locator("[data-slot=product-thumb]"))
    if (!(await toDetail()))
      bad.push(`그림을 눌러도 상세로 안 감(${s.page.url()})`)
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    await tapCenter(
      s.page
        .locator("[data-slot=product-card]")
        .nth(a)
        .locator("[data-slot=product-link] h3")
    )
    const viaName = await toDetail()
    if (!viaName) bad.push("이름을 눌러도 상세로 안 감")
    await s.ctx.close()
    if (bad.length) failures.push(`1: ${bad.join(" · ")}`)
  })

  await section("1 터치 초점 스크롤(재현 조건)", async () => {
    // 재현(에이전트 실측 — 크롬 · 파이어폭스): 터치로 「+」를 누르는 순간 react-aria가 단추에 초점을 주고, 단추가 화면 아래 여백
    // (scroll-padding-bottom — 맨 위로 단추 · 담기 막대 자리) 안이면 화면이 스크롤된다. 손을 뗄 때 손가락 밑이 아래 줄 카드의 링크가 되어 상세로 갔다
    const bad = []
    const s = await open("acc-hanbit", PHONE)
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const [a, b] = await pickableCards(s.page)
    const url0 = s.page.url()
    const tapPlus = async (i, bottomFrom) => {
      const card = s.page.locator("[data-slot=product-card]").nth(i)
      const plus = card.getByRole("button", { name: /수량 늘리기/ })
      // 「+」 아래 끝을 화면 y(bottomFrom)로
      await s.page.evaluate(
        ([i, from]) => {
          const btn = document
            .querySelectorAll("[data-slot=product-card]")
            [i].querySelector(
              "[data-slot=qty-picker] button[slot=increment], [data-slot=qty-picker] [aria-label*='수량 늘리기']"
            )
          const bar = document.querySelector("[data-slot=cart-bar]")
          const edge =
            from === "screen" ? innerHeight : bar.getBoundingClientRect().top
          window.scrollBy(0, btn.getBoundingClientRect().bottom - (edge - 20))
        },
        [i, bottomFrom]
      )
      await s.page.waitForTimeout(250)
      const r = await plus.boundingBox()
      const y0 = await s.page.evaluate(() => scrollY)
      await s.page.touchscreen.tap(r.x + r.width / 2, r.y + 8)
      await s.page.waitForTimeout(700)
      const moved = s.page.url() !== url0
      const value = moved
        ? ""
        : await card.locator("[data-slot=qty-picker] input").inputValue()
      const dy = moved ? 0 : (await s.page.evaluate(() => scrollY)) - y0
      return { moved, value, dy, url: s.page.url() }
    }
    const r1 = await tapPlus(a, "screen")
    if (r1.moved)
      bad.push(`화면 아래 끝 「+」 터치 → ${new URL(r1.url).pathname}`)
    else {
      if (!r1.value) bad.push("화면 아래 끝 「+」 터치 뒤 수량 없음")
      if (Math.abs(r1.dy) > 2)
        bad.push(`화면 아래 끝 「+」 터치에 스크롤 ${r1.dy}px`)
      await s.page.locator("[data-slot=cart-bar]").waitFor({ timeout: 5000 })
      const r2 = await tapPlus(b, "bar")
      if (r2.moved) bad.push(`막대 위 「+」 터치 → ${new URL(r2.url).pathname}`)
      else {
        if (!r2.value) bad.push("막대 위 「+」 터치 뒤 수량 없음")
        if (Math.abs(r2.dy) > 2)
          bad.push(`막대 위 「+」 터치에 스크롤 ${r2.dy}px`)
      }
    }
    await s.ctx.close()
    if (bad.length) failures.push(`1 터치: ${bad.join(" · ")}`)
  })

  await section("2 메인 카테고리 이름", async () => {
    const bad = []
    for (const width of [360, 1280]) {
      const s = await open("acc-hanbit", {
        viewport: { width, height: 900 },
      })
      await openPage(s.page, `${base}/`, { waitUntil: "load" })
      const tiles = await s.page.$$eval("[data-category]", (ls) =>
        ls.map((l) => {
          const n = l.querySelector("[data-slot=category-name]")
          const cs = n && getComputedStyle(n)
          return {
            h: Math.round(l.getBoundingClientRect().height),
            text: l.textContent,
            name: n?.textContent ?? null,
            title: n?.getAttribute("title") ?? null,
            nowrap: cs?.whiteSpace === "nowrap",
            ellipsis: cs?.textOverflow === "ellipsis",
            lines: n ? Math.round(n.getBoundingClientRect().height) : 0,
          }
        })
      )
      await s.ctx.close()
      if (!tiles.length) bad.push(`${width} 타일 없음`)
      const hs = tiles.map((t) => t.h)
      if (Math.max(...hs) - Math.min(...hs) > 1)
        bad.push(`${width} 칸 높이 ${Math.min(...hs)}~${Math.max(...hs)}`)
      for (const t of tiles) {
        if (!t.name) {
          bad.push(`${width} 이름 칸(data-slot=category-name) 없음`)
          break
        }
        if (!t.nowrap || !t.ellipsis) bad.push(`${width} 「${t.name}」 줄바꿈`)
        if (t.title !== t.name)
          bad.push(`${width} 「${t.name}」 title ${t.title}`)
        if (!t.text.includes(t.name))
          bad.push(`${width} 「${t.name}」 링크 이름`)
      }
    }
    if (bad.length)
      failures.push(`2: ${[...new Set(bad)].slice(0, 6).join(" · ")}`)
  })

  await section("3 · 4 담기 막대 품목 이름", async () => {
    const bad = []
    const s = await open("acc-hanbit", {
      viewport: { width: 360, height: 740 },
    })
    await openPage(s.page, `${base}/products?picks=rejected`, {
      waitUntil: "load",
    })
    const rows = s.page.locator("[data-slot=cart-bar-list] li")
    await rows.first().waitFor({ timeout: 5000 })
    const info = await rows.evaluateAll((ls) =>
      ls.map((li) => {
        const a = li.querySelector("a")
        const cs = a && getComputedStyle(a)
        return {
          id: li.getAttribute("data-pick"),
          h: Math.round(li.getBoundingClientRect().height),
          href: a?.getAttribute("href") ?? null,
          title: a?.getAttribute("title") ?? null,
          text: a?.textContent ?? null,
          nowrap: cs?.whiteSpace === "nowrap",
          ellipsis: cs?.textOverflow === "ellipsis",
        }
      })
    )
    for (const r of info) {
      if (r.href !== `/products/${r.id}`) bad.push(`${r.id} 링크 ${r.href}`)
      else {
        if (!r.nowrap || !r.ellipsis) bad.push(`${r.id} 한 줄 아님`)
        if (r.title !== r.text) bad.push(`${r.id} title ${r.title}`)
      }
      if (r.h > 56) bad.push(`${r.id} 줄 높이 ${r.h}px`)
    }
    const name = s.page.locator(
      "[data-slot=cart-bar-list] li[data-pick=tp-0299] a"
    )
    if (await name.count()) {
      await name.hover()
      await s.page.waitForTimeout(150)
      const u = await name.evaluate(
        (e) => getComputedStyle(e).textDecorationLine
      )
      if (!u.includes("underline")) bad.push(`hover 밑줄 ${u}`)
      await press(name)
      const went = await s.page
        .waitForURL((u) => u.pathname === "/products/tp-0299", {
          timeout: 8000,
        })
        .then(() => true)
        .catch(() => false)
      if (!went) bad.push("이름을 눌러도 상세로 안 감")
      else {
        await s.page.waitForTimeout(500)
        const n = await s.page.locator("[data-slot=cart-bar-list] li").count()
        if (n !== 3) bad.push(`상세에서 담을 목록 ${n}개(3)`)
      }
    }
    await s.ctx.close()
    if (bad.length) failures.push(`3 · 4: ${bad.slice(0, 6).join(" · ")}`)
  })

  // 6차 #6(2026-11-15): 머리글 검색 칸을 뺐다 — 그 전 사양(검색 결과에서만 검색어 · 다른 화면이면 비움)은 칸이 없어 잴 것이 없다
  await section("5 머리글 검색 칸 없음", async () => {
    const bad = []
    for (const width of [1280, 360]) {
      const s = await open("acc-hanbit", { viewport: { width, height: 900 } })
      for (const path of ["/", `/products?q=${encodeURIComponent("박스")}`]) {
        await openPage(s.page, `${base}${path}`, { waitUntil: "load" })
        const n = await s.page
          .locator("header [role=search], header input")
          .count()
        if (n) bad.push(`${width} ${path} 머리글 검색 칸 ${n}`)
      }
      await s.ctx.close()
    }
    if (bad.length) failures.push(`5: ${bad.join(" · ")}`)
  })

  await section("6 · 7 알림 시간 · 링크", async () => {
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
    // 6차 검토 1-②(2026-11-13) — 링크가 있어도 3초(그 전 5초)
    if (Math.abs(ms - 3) > 0.01) bad.push(`링크 알림 ${ms}s(3s)`)
    const link = t.getByRole("link", {
      name: ko.componentsOrdersOrderActions.jangbaguniBogi,
      exact: true,
    })
    if (!(await link.count())) bad.push("링크 이름이 「장바구니 보기」가 아님")
    else {
      const l = await link.evaluate((e) => ({
        h: e.getBoundingClientRect().height,
        text: e.textContent,
        weight: getComputedStyle(e).fontWeight,
      }))
      if (l.h < 44) bad.push(`링크 높이 ${Math.round(l.h)}px`)
      if (!l.text.includes("→")) bad.push(`화살표 없음 「${l.text}」`)
      if (Number(l.weight) < 600) bad.push(`글자 굵기 ${l.weight}`)
    }
    await s.ctx.close()
    // 링크 없는 오류 알림(로그아웃 실패)
    const f = await open("acc-hanbit")
    await f.page.route("**/api/auth/logout", (r) => r.abort("connectionreset"))
    await openPage(f.page, `${base}/my`, { waitUntil: "load" })
    await press(
      f.page
        .locator("header [data-slot=account-trigger]")
        .filter({ visible: true })
    )
    await press(
      f.page.getByRole("menuitem", {
        name: ko.componentsAccountSettingsForms.rogeuaut,
      })
    )
    const ft = f.page.locator(".toast-region .toast").filter({
      hasText: ko.componentsAccountSettingsForms.rogeuauthaji,
    })
    await ft.waitFor({ timeout: 5000 })
    // 오류 알림(로그아웃 실패 — danger)은 닫을 때까지 남는다 — 시간 막대 없음(6차 ④ 4 · WCAG 2.2.1 · 그 전 3초)
    const bars = await ft.locator("[data-slot=toast-timer]").count()
    await f.ctx.close()
    if (bars) bad.push(`오류 알림에 시간 막대 ${bars}개(닫을 때까지 — 없어야)`)
    if (bad.length) failures.push(`6 · 7: ${bad.join(" · ")}`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "4차 검토 — 1 · 2 · 3 · 4 · 5 · 6 · 7"
}
