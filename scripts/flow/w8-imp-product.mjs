// 동작 시험 — W8 개선 묶음 Z-2 상품 · 목록(W8 개선 목록 처음-03 · 처음-15 · 처음-16 · D-세션D.md N-01). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 처음-03 검색 결과가 없으면 품번 안내(하이픈까지 · 예) · 하이픈 없는 품번 꼴이면 품번 꼴로 다시 검색하는 링크
//   (1.10.0 후속 W3 — 검색이 하이픈 없이도 찾아 bx0101은 BX-0101을 찾는다(백엔드 src/search.ts · 목 같음). 빈 결과는 정말 없는 품번 bx9999로)
// 처음-15 상세 사진은 첫 장부터(tp-0301 — 대표가 셋째인 상품도 「1 / 5」 · W7-질문 Q65 권고 답 「첫 사진부터」)
// 처음-16 승인된 거래처의 가격에 「우리 회사 가격」 이름표(목록 카드 · 상세 · 홈 카드) · 손님 · 승인 전은 이름표 없음(가격 대신 안내)
// N-01 홈 신상품 · 추천 줄 카드에도 수량 칸(거래처만) — 넣으면 담기 막대에 그 품목 · 손님 홈은 칸 없음
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "W8 개선 Z-2 상품 · 목록(검색 안내 · 첫 사진 · 가격 이름표 · 홈 수량 칸)"

const LABEL = ko.componentsProductProductCard.uriHoesaGagyeok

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

  await section("처음-03 검색 빈 결과 안내", async () => {
    // 6차 고침 ②: 하이픈 안내 줄 · 품번 꼴 다시 검색 링크를 뺐다(하이픈 없이도 찾는다) — 비슷한 말 안내만
    const s = await open("acc-hanbit")
    const bad = []
    for (const q of ["bx9999", "상자"]) {
      await openPage(s.page, `${base}/products?q=${encodeURIComponent(q)}`, {
        waitUntil: "load",
      })
      const hint = s.page.locator("main [data-slot=search-hint]")
      const t = (await hint.count()) ? await hint.innerText() : ""
      if (/하이픈/.test(t)) bad.push(`「${q}」 빈 결과에 하이픈 안내가 남음`)
      if (!t.includes(ko.appProductsPage.sangpumIreumeSseuinMalro))
        bad.push(`「${q}」 빈 결과 안내 「${t}」`)
      if (await s.page.locator("main [data-slot=search-hint] a").count())
        bad.push(`「${q}」 다시 검색 링크가 남음`)
    }
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("처음-15 상세 사진 첫 장부터", async () => {
    const s = await open("acc-hanbit")
    const d = await (
      await s.ctx.request.get(`${base}/api/products/tp-0301`)
    ).json()
    const cover = d.images.findIndex((x) => x.key === d.image?.key)
    await openPage(s.page, `${base}/products/tp-0301`, { waitUntil: "load" })
    const g = s.page.locator("[data-slot=product-gallery]")
    const at = await g.getAttribute("data-at")
    const pos = (
      await g.locator("[data-slot=gallery-position]").innerText()
    ).trim()
    await s.ctx.close()
    if (cover < 1)
      throw new Error(
        `대표가 첫째가 아닌 상품이어야 한다(대표 자리 ${cover + 1})`
      )
    if (at !== "1" || !pos.endsWith(`1 / ${d.images.length}`))
      throw new Error(
        `열린 자리 ${at} · 위치 「${pos}」(기대 1 / ${d.images.length})`
      )
  })

  await section("처음-16 가격 이름표", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/products`, { waitUntil: "load" })
    const prices = s.page.locator("[data-slot=product-card] [data-slot=price]")
    const n = await prices.count()
    const labeled = await prices.evaluateAll(
      (els, label) => els.filter((e) => e.textContent.includes(label)).length,
      LABEL
    )
    if (!n || labeled !== n)
      bad.push(`목록 카드 가격 ${n} 중 이름표 ${labeled}`)
    await openPage(s.page, `${base}/products/bx-0101`, { waitUntil: "load" })
    // 상세의 가격(관련 상품 카드의 가격 말고)
    const detail = await s.page
      .locator("main [data-slot=price]")
      .first()
      .innerText()
    if (!detail.includes(LABEL)) bad.push(`상세 가격 「${detail.trim()}」`)
    await s.ctx.close()
    const g = await open(null)
    await openPage(g.page, `${base}/products`, { waitUntil: "load" })
    if ((await g.page.locator("main").innerText()).includes(LABEL))
      bad.push("손님 목록에 이름표")
    await g.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("N-01 홈 카드 수량 칸", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/`, { waitUntil: "load" })
    for (const id of ["home-new", "home-pick"]) {
      const sec = s.page.locator(`section[aria-labelledby=${id}]`)
      const cards = await sec
        .locator("[data-slot=product-card]:visible")
        .count()
      const pickers = await sec
        .locator("[data-slot=product-card]:visible [data-slot=qty-picker]")
        .count()
      if (!cards || pickers !== cards)
        bad.push(`${id} 카드 ${cards} 중 수량 칸 ${pickers}`)
    }
    const card = s.page
      .locator(
        "section[aria-labelledby=home-new] [data-slot=product-card]:visible"
      )
      .filter({ has: s.page.locator("[data-slot=qty-picker] input:enabled") })
      .first()
    if (await card.count()) {
      const name = (await card.locator("h3").innerText()).trim()
      const input = card.locator("[data-slot=qty-picker] input")
      await input.fill("")
      await card.getByRole("button", { name: /수량 늘리기/ }).click()
      const bar = s.page.locator("[data-slot=cart-bar]")
      await bar.waitFor({ timeout: 5000 }).catch(() => {})
      const list = (await bar.count())
        ? await s.page.locator("[data-slot=cart-bar-list]").innerText()
        : ""
      if (!list.includes(name)) bad.push(`담기 막대에 「${name}」 없음`)
    } else bad.push("수량을 넣을 홈 카드 없음")
    await s.ctx.close()
    const g = await open(null)
    await openPage(g.page, `${base}/`, { waitUntil: "load" })
    const guest = await g.page.locator("main [data-slot=qty-picker]").count()
    if (guest) bad.push(`손님 홈 수량 칸 ${guest}`)
    await g.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "처음-03 · 처음-15 · 처음-16 · N-01"
}
