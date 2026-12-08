// 동작 시험 — W8 5차 검토 고침(사용자 웹 · 2026-11-09). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 상품 카드 = 사진 + 품목 정보(이름 · 품번 · 규격 · 재고 표시 · 빈 곳 — 가격 위까지)가 상세 링크 하나 · 가격 · 수량 줄은 링크 밖 · 그 사이 여백 12px 이상 ·
// 화면 읽기 링크 이름은 상품 이름 하나 · hover면 이름 밑줄 · 키보드 초점 테두리가 구역을 감쌈 · 폭 390 터치 · 1280 마우스
// 4차 검토 1(수량 줄 터치 · 44px · 4px 격자 링크 0)은 w8-review4.mjs가 계속 본다
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W8 5차 검토 고침(사용자 웹)"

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
  // 수량을 넣을 수 있는 첫 카드
  const firstCard = async (page) => {
    const cards = page.locator("[data-slot=product-card]")
    for (let i = 0; i < (await cards.count()); i++) {
      const input = cards.nth(i).locator("[data-slot=qty-picker] input")
      if ((await input.count()) && !(await input.isDisabled())) return i
    }
    throw new Error("수량을 넣을 카드가 없음")
  }
  // 카드 i를 화면 가운데로 옮기고 점들(화면 좌표)을 잰다 — 구조와 무관하게 글로 찾는다
  const measure = (page, i) =>
    page.evaluate((i) => {
      const card = document.querySelectorAll("[data-slot=product-card]")[i]
      card.scrollIntoView({ block: "center" })
      const box = (e) => e && e.getBoundingClientRect()
      const mid = (r) =>
        r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      const ps = [...card.querySelectorAll("p")].filter(
        (p) => !p.closest("[data-slot=price], [data-slot=qty-picker]")
      )
      const sku = ps.find((p) => /^[A-Z]+-\d+$/.test(p.textContent.trim()))
      const spec = ps.find(
        (p) => p !== sku && /묶음/.test(p.textContent) && !p.dataset.slot
      )
      const stock = [...card.querySelectorAll("*")].find(
        (e) =>
          /^재고 (있음|적음|없음)$/.test(e.textContent.trim()) &&
          // 가장 안쪽 — 상태 배지(6차 ④ 6)는 아이콘(svg) + 글이라 svg 말고 다른 자식이 없는 요소
          !e.querySelector(":scope > :not(svg)")
      )
      // 재고 표시 줄 — 재고 글에서 위로 올라가 카드 폭의 70% 이상인 첫 조상
      const cw = card.getBoundingClientRect().width
      let rowEl = stock
      while (rowEl && rowEl.getBoundingClientRect().width < cw * 0.7)
        rowEl = rowEl.parentElement
      const c = box(card)
      const thumb = box(card.querySelector("[data-slot=product-thumb]"))
      const price = box(card.querySelector("[data-slot=price]"))
      const qty = card.querySelector("[data-slot=qty-picker]")
      const rule = [...qty.querySelectorAll("p")].find((p) =>
        /최소/.test(p.textContent)
      )
      const skuR = box(sku)
      const rowR = box(rowEl)
      return {
        name: card.querySelector("h3")?.textContent.trim(),
        inside: {
          사진: mid(thumb),
          품번: mid(skuR),
          이름: mid(box(card.querySelector("h3"))),
          규격: mid(box(spec)),
          "재고 줄 오른쪽 빈 곳": {
            x: c.right - 18,
            y: rowR.top + rowR.height / 2,
          },
          "사진과 품번 사이": {
            x: c.left + c.width / 2,
            y: (thumb.bottom + skuR.top) / 2,
          },
        },
        outside: {
          가격: mid(price),
          "수량 칸": mid(box(qty.querySelector("input"))),
          "최소 · 단위 글": mid(box(rule)),
          "품목 정보와 가격 사이": {
            x: c.left + c.width / 2,
            y: (rowR.bottom + price.top) / 2,
          },
        },
        gap: Math.round(price.top - rowR.bottom),
      }
    }, i)
  const hitAt = (page, pt) =>
    page.evaluate(
      ({ x, y }) =>
        document.elementFromPoint(x, y)?.closest("a")?.getAttribute("href") ??
        null,
      pt
    )

  for (const [label, opts] of [
    ["390 터치", { viewport: { width: 390, height: 844 }, hasTouch: true }],
    ["1280 마우스", {}],
  ]) {
    await section(`카드 링크 구역 — ${label}`, async () => {
      const bad = []
      const s = await open("acc-hanbit", opts)
      const touch = !!opts.hasTouch
      await openPage(s.page, `${base}/products`, { waitUntil: "load" })
      const i = await firstCard(s.page)
      const card = s.page.locator("[data-slot=product-card]").nth(i)
      const m = await measure(s.page, i)
      const id = await card
        .locator("a[href^='/products/']")
        .first()
        .getAttribute("href")
      // 점마다 무엇이 잡히나
      for (const [k, pt] of Object.entries(m.inside))
        if ((await hitAt(s.page, pt)) !== id) bad.push(`${k}이(가) 링크 아님`)
      for (const [k, pt] of Object.entries(m.outside)) {
        const h = await hitAt(s.page, pt)
        if (h) bad.push(`${k}에 링크 ${h}`)
      }
      if (m.gap < 12) bad.push(`품목 정보와 가격 사이 ${m.gap}px(12 이상)`)
      // 화면 읽기 — 카드 안 상세 링크는 하나 · 이름은 상품 이름
      const toDetail = card.locator(`a[href="${id}"]`)
      if ((await toDetail.count()) !== 1)
        bad.push(`상세 링크 ${await toDetail.count()}개`)
      const named = card.getByRole("link", { name: m.name, exact: true })
      if ((await named.count()) !== 1)
        bad.push(`링크 이름이 「${m.name}」 하나가 아님`)
      if (!touch) {
        // 키보드 초점 테두리가 사진 · 규격을 감쌈
        const ring = await card
          .locator(`a[href="${id}"]`)
          .first()
          .evaluate((a) => {
            a.focus()
            const cs = getComputedStyle(a)
            const r = a.getBoundingClientRect()
            const card = a.closest("[data-slot=product-card]")
            const t = card
              .querySelector("[data-slot=product-thumb]")
              .getBoundingClientRect()
            const h = card.querySelector("h3").getBoundingClientRect()
            return {
              outline:
                cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0,
              wraps:
                r.top <= t.top + 1 &&
                r.bottom >= h.bottom - 1 &&
                r.left <= t.left + 1,
            }
          })
        if (!ring.outline) bad.push("키보드 초점 테두리 없음")
        if (!ring.wraps) bad.push("초점 테두리가 구역을 감싸지 않음")
        // hover면 이름 밑줄(규격 위에 마우스)
        await s.page.mouse.move(m.inside.규격.x, m.inside.규격.y)
        await s.page.waitForTimeout(150)
        const u = await card
          .locator("h3")
          .evaluate((h) =>
            [h, ...h.querySelectorAll("*")]
              .map((e) => getComputedStyle(e).textDecorationLine)
              .join(" ")
          )
        if (!u.includes("underline")) bad.push(`hover에 이름 밑줄 없음(${u})`)
      }
      // 실제로 누름 — 가격은 그대로 · 규격 · 빈 곳 · 품번은 상세
      const url0 = s.page.url()
      const pressAt = async (pt) =>
        touch
          ? s.page.touchscreen.tap(pt.x, pt.y)
          : s.page.mouse.click(pt.x, pt.y)
      await pressAt(m.outside.가격)
      await s.page.waitForTimeout(600)
      if (s.page.url() !== url0)
        bad.push(`가격을 누르니 ${new URL(s.page.url()).pathname}`)
      for (const k of [
        ko.appProductsIdPage.gyugyeok,
        "재고 줄 오른쪽 빈 곳",
        ko.appProductsIdPage.pumbeon,
      ]) {
        await openPage(s.page, `${base}/products`, { waitUntil: "load" })
        const mm = await measure(s.page, i)
        await pressAt(mm.inside[k])
        const went = await s.page
          .waitForURL((u) => u.pathname === id, { timeout: 8000 })
          .then(() => true)
          .catch(() => false)
        if (!went) bad.push(`${k}을(를) 눌러도 상세로 안 감`)
      }
      await s.ctx.close()
      if (bad.length) failures.push(`${label}: ${bad.join(" · ")}`)
    })
  }

  if (failures.length) throw new Error(failures.join(" / "))
  return "5차 검토 — 카드 링크 구역(390 터치 · 1280 마우스)"
}
