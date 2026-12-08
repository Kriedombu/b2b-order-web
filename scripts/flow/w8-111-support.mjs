// 동작 시험 — 1.11.0 마 고객센터 · 정지 계정 연락 길(계약 1.11.0 변경안 1절 · 3절 ① · 부록 A). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// C1 손님 /support: 구역 차례(무엇을 도와드릴까요 → FAQ → 찾는 답이 없으면 → 공지 → 고객센터 안내) · [1:1 문의하기](/my/inquiries/new) [내 문의 내역](/my/inquiries) ·
//    FAQ 다섯 · 공지(API 첫 쪽) · 연락처 셋(lib/site.ts 값 — 전화 · 운영 시간 · 이메일) · 계정 메뉴 「고객센터」 → /support
// C2 FAQ 검색: 「반품」 Enter → ?q=반품 · 결과 수 = API FAQ 가운데 질문 · 답 · 카테고리에 든 것
// C3 정지 계정: 로그인 403 그대로 — 알림에 전화 · 이메일 · 「고객센터」(/support) · 세션 없음 / 정지 세션(시험 로그인)은 /support를 연다 · 다른 화면은 정지 안내 + 연락처
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"
import { siteConfig } from "../../lib/site.ts"

export const name = "1.11.0 고객센터 · 정지 계정 연락 길"

const tx = ko.appSupportPage
const ct = ko.componentsSupportContact
const C = siteConfig.contact

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (user, width = 1280) => {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "ko-KR",
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }

  await section("C1 손님 고객센터", async () => {
    const bad = []
    const s = await open(null)
    const notices = await (
      await s.ctx.request.get(`${base}/api/notices?page=1&size=5`)
    ).json()
    await openPage(s.page, `${base}/support`, { waitUntil: "load" })
    const main = s.page.locator("main")
    const order = await main
      .locator(
        "[data-slot=support-help],[data-slot=support-faq],[data-slot=support-no-answer],[data-slot=support-notices],[data-slot=support-contact-card]"
      )
      .evaluateAll((els) => els.map((e) => e.getAttribute("data-slot")))
    const want =
      "support-help,support-faq,support-no-answer,support-notices,support-contact-card"
    if (order.join(",") !== want) bad.push(`구역 차례 ${order}`)
    if (
      (await main.locator("[data-slot=support-ask]").getAttribute("href")) !==
      "/my/inquiries/new"
    )
      bad.push("1:1 문의하기 주소")
    if (
      (await main.locator("[data-slot=support-mine]").getAttribute("href")) !==
      "/my/inquiries"
    )
      bad.push("내 문의 내역 주소")
    const faqs = await main.locator("[data-slot=faqs] > li").count()
    if (faqs !== 5) bad.push(`FAQ ${faqs}(기대 5)`)
    const shown = await main.locator("[data-slot=support-notices] li").count()
    if (shown !== notices.items.length)
      bad.push(`공지 ${shown}(기대 ${notices.items.length})`)
    const contact = (
      await main.locator("[data-slot=support-contact]").innerText()
    ).replace(/\s+/g, " ")
    for (const v of [
      ct.jeonhwa,
      C.phone,
      ct.unyeongSigan,
      C.hours,
      ct.imeil,
      C.email,
    ])
      if (!contact.includes(v)) bad.push(`연락처에 「${v}」 없음`)
    // 계정 메뉴 「고객센터」
    const menu = s.page.locator("[data-slot=account-trigger]").first()
    if (await menu.count()) {
      await press(menu)
      const item = s.page.getByRole("menuitem", {
        name: ko.common.gogaeksenteo,
      })
      await item.waitFor({ timeout: 5000 }).catch(() => {})
      if (!(await item.count())) bad.push("계정 메뉴에 고객센터 없음")
      else {
        await press(item)
        await s.page
          .waitForURL((u) => u.pathname === "/support", { timeout: 8000 })
          .catch(() => bad.push(`고객센터 메뉴 → ${s.page.url()}`))
      }
    } else bad.push("계정 메뉴 단추 없음")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("C2 FAQ 검색", async () => {
    const bad = []
    const s = await open(null)
    const all = await (await s.ctx.request.get(`${base}/api/faqs`)).json()
    const want = all.filter((f) =>
      [f.question, f.answer, f.category].some((t) => t.includes("반품"))
    ).length
    await openPage(s.page, `${base}/support`, { waitUntil: "load" })
    const form = s.page.getByRole("search", { name: tx.faqGeomsaek })
    await form.getByRole("searchbox").fill("반품")
    await form.getByRole("searchbox").press("Enter")
    await s.page.waitForURL((u) => u.searchParams.get("q") === "반품", {
      timeout: 8000,
    })
    const result = s.page.locator("main [data-slot=support-faq-result]")
    await result.waitFor({ timeout: 8000 })
    if ((await result.innerText()).trim() !== tx.geomsaekGyeolgwa("반품", want))
      bad.push(`결과 「${await result.innerText()}」(기대 ${want}개)`)
    const n = await s.page.locator("main [data-slot=faqs] > li").count()
    if (n !== want) bad.push(`질문 ${n}(기대 ${want})`)
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("C3 정지 계정", async () => {
    const bad = []
    // 로그인 — 403 그대로 · 알림에 연락처
    const g = await open(null)
    await openPage(g.page, `${base}/login`, { waitUntil: "load" })
    await g.page
      .locator("[data-slot=login-submit]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await g.page.locator("input[name=email]").fill("gaon@example.com")
    await g.page.locator("input[name=password]").fill("test1234")
    await press(g.page.locator("[data-slot=login-submit]"))
    const alert = g.page.locator("[data-slot=form-alert]")
    await alert.waitFor({ timeout: 8000 })
    const text = (await alert.innerText()).replace(/\s+/g, " ")
    for (const v of [C.phone, C.email, C.hours])
      if (!text.includes(v)) bad.push(`로그인 알림에 「${v}」 없음`)
    if (!(await alert.locator('a[href="/support"]').count()))
      bad.push("로그인 알림에 고객센터(/support) 링크 없음")
    if ((await g.ctx.request.get(`${base}/api/me`)).status() !== 401)
      bad.push("정지 로그인 뒤 세션이 생김")
    await g.ctx.close()
    // 정지 세션(시험 로그인) — /support는 열리고 다른 화면은 정지 안내 + 연락처
    const s = await open("acc-gaon")
    await openPage(s.page, `${base}/support`, { waitUntil: "load" })
    if (await s.page.locator("[data-slot=suspended-block]").count())
      bad.push("정지 계정에 /support가 막힘")
    if (!(await s.page.locator("main [data-slot=support-contact]").count()))
      bad.push("정지 계정 /support에 연락처 없음")
    await openPage(s.page, `${base}/my/orders`, { waitUntil: "load" })
    const block = s.page.locator("[data-slot=suspended-block]")
    if (!(await block.count())) bad.push("주문 내역에 정지 안내 없음")
    else {
      const t = (await block.innerText()).replace(/\s+/g, " ")
      if (!t.includes(C.phone) || !t.includes(C.email))
        bad.push("정지 안내에 전화 · 이메일 없음")
      if (!(await block.locator('a[href="/support"]').count()))
        bad.push("정지 안내에 고객센터(/support) 링크 없음")
    }
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "C1 고객센터 · C2 FAQ 검색 · C3 정지 연락 길"
}
