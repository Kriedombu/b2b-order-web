// 동작 시험 — W8 개선 묶음 Z-1 표시 정리(W8 개선 목록 D14 · D16 · R02 · R03). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// D14 없는 주소 화면에 사람에게 의미 없는 코드값 「404」 줄이 없다(제목 · 홈으로는 그대로)
// D16 약관 · 개인정보 처리방침 화면에 「(가정 A36)」 같은 내부 표기가 없다
// R02 재질 · 설명이 빈 상품(검토 상태 ?state=blank — 목 데이터에 빈 값 상품이 없고 시험 약속 testStaffUpdateProduct도 재질 · 설명을 바꾸지 못한다):
//     상품 정보 표에 「재질」 줄 없음 · 부제에 「· ·」 · 끝 「·」 없음 · 「상세 설명」 절 · 바로가기 없음
// R03 담기 막대의 묶음 수에 천 단위 쉼표 — 머리 줄 「100,000묶음」 · 펼친 목록 줄 「100,000묶음」
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "W8 개선 Z-1 표시 정리(404 코드값 · 내부 표기 · 빈 값 · 천 단위)"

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

  await section("D14 없는 주소 — 코드값 줄 없음", async () => {
    const s = await open(null)
    const r = await openPage(s.page, `${base}/nope-w8-imp`, {
      waitUntil: "load",
    })
    const lines = (await s.page.locator("main").innerText())
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
    await s.ctx.close()
    const bad = []
    if (r?.status() !== 404) bad.push(`응답 ${r?.status()}(기대 404)`)
    if (lines.some((l) => /^\d{3}$/.test(l)))
      bad.push(`숫자 코드 줄 「${lines.find((l) => /^\d{3}$/.test(l))}」`)
    if (!lines.includes(ko.appNotFound.peijireulChateulSu))
      bad.push("제목 없음")
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("D16 약관 · 개인정보 — 내부 표기 없음", async () => {
    const s = await open(null)
    const bad = []
    for (const path of ["/terms", "/privacy"]) {
      await openPage(s.page, `${base}${path}`, { waitUntil: "load" })
      const t = await s.page.locator("main").innerText()
      const m = t.match(/\(?가정 [A-Z]\d+\)?/)
      if (m) bad.push(`${path}에 「${m[0]}」`)
    }
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("R02 빈 재질 · 설명", async () => {
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/products/bx-0101?state=blank`, {
      waitUntil: "load",
    })
    const m = await s.page.evaluate(() => {
      const main = document.querySelector("main")
      const h1 = main.querySelector("h1")
      const sub = h1?.nextElementSibling?.textContent ?? ""
      const dts = [...main.querySelectorAll("dt")].map((d) =>
        d.textContent.trim()
      )
      const dds = [...main.querySelectorAll("dd")].map((d) =>
        d.textContent.trim()
      )
      return {
        sub,
        dts,
        emptyDd: dds.filter((d) => !d).length,
        desc: !!main.querySelector("#detail-desc"),
        jump: [...main.querySelectorAll("nav a")].map((a) =>
          a.getAttribute("href")
        ),
      }
    })
    await s.ctx.close()
    const bad = []
    if (/·\s*·|^\s*·|·\s*$/.test(m.sub)) bad.push(`부제 「${m.sub}」`)
    if (m.dts.includes(ko.appProductsIdPage.jaejil))
      bad.push("상품 정보에 「재질」 줄")
    if (m.emptyDd) bad.push(`빈 칸 ${m.emptyDd}`)
    if (m.desc) bad.push("빈 「상세 설명」 절")
    if (m.jump.includes("#detail-desc")) bad.push("바로가기에 「상세 설명」")
    if (!m.dts.includes(ko.appProductsIdPage.pumbeon))
      bad.push("상품 정보 표 없음")
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("R03 담기 막대 천 단위", async () => {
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
    await input.fill("100000")
    await input.press("Tab")
    await s.page.locator("[data-slot=cart-bar]").waitFor({ timeout: 5000 })
    const head = await s.page.locator("[data-slot=cart-bar-toggle]").innerText()
    const row = await s.page
      .locator("[data-slot=cart-bar-list] li")
      .first()
      .innerText()
    await s.ctx.close()
    const bad = []
    if (!/100,000\s*묶음/.test(head)) bad.push(`머리 줄 「${head.trim()}」`)
    if (!/100,000\s*묶음/.test(row))
      bad.push(`목록 줄 「${row.replace(/\s+/g, " ").trim()}」`)
    if (bad.length) throw new Error(bad.join(" · "))
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "D14 · D16 · R02 · R03"
}
