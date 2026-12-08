// 동작 시험 — W8 개선 묶음 Z-3 주문 내역 · 문구(W8 개선 목록 단골-07 · 단골-19 · 왕복-08(문구) · 처음-19 · 왕복-12). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 단골-07 기간 시작일이 종료일보다 늦으면 「시작일이 종료일보다 늦어요」 안내(자바스크립트 없이도 — GET 폼 · 서버가 그린다) · 두 칸이 aria-invalid
// 단골-19 폰 폭(390 × 844)에서 기간 폼은 접힘(날짜 칸이 안 보임 · 펼치는 단추 「기간」) · 첫 주문이 첫 화면에 다 보임 ·
//         기간이 걸린 주소면 펼친 채 · 넓은 폭(1280)은 늘 펼침
// 왕복-08 문의 상세 — 메일을 보내지 않으니 「이메일 · 메일로 알려 드립니다」 대신 「답변이 등록되면 이 화면에 보입니다」(접수 알림 · 답 기다림 줄)
// 처음-19 · 왕복-12 홈에 고정 공지 띠(계약 Notice.pinned — 고정 공지마다 그 공지로 가는 링크 + 공지사항 모두 보기) · /faq에서 공지사항으로 가는 링크
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "W8 개선 Z-3 주문 내역 · 문구(기간 순서 · 폰 기간 접기 · 문의 답 문구 · 고정 공지)"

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
  const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true }

  await section("단골-07 기간 순서", async () => {
    const bad = []
    for (const js of [true, false]) {
      const s = await open("acc-hanbit", { javaScriptEnabled: js })
      await openPage(s.page, `${base}/my/orders`, { waitUntil: "load" })
      await s.page.locator("input[type=date][name=from]").fill("2026-11-10")
      await s.page.locator("input[type=date][name=to]").fill("2026-11-01")
      await press(
        s.page.getByRole("button", { name: ko.appMyOrdersPage.giganJeokyong })
      )
      await s.page.waitForURL(/from=/, { timeout: 8000 })
      const t = await s.page.locator("main").innerText()
      const invalid = await s.page
        .locator("input[type=date][name=from][aria-invalid=true]")
        .count()
      if (!t.includes("시작일이 종료일보다 늦습니다"))
        bad.push(`${js ? "" : "자바스크립트 없이 "}안내 없음`)
      if (!invalid)
        bad.push(`${js ? "" : "자바스크립트 없이 "}시작일 칸 aria-invalid 없음`)
      if (/주문이 없습니다/.test(t))
        bad.push(`${js ? "" : "자바스크립트 없이 "}「주문이 없습니다」로 보임`)
      await s.ctx.close()
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("단골-19 폰 기간 접기", async () => {
    const bad = []
    const s = await open("acc-hanbit", PHONE)
    await openPage(s.page, `${base}/my/orders`, { waitUntil: "load" })
    if (await s.page.locator("input[type=date][name=from]").isVisible())
      bad.push("390 — 날짜 칸이 펼친 채")
    const first = await s.page.evaluate(() => {
      const li = document.querySelector(
        "main [data-slot=responsive-table] ul > li"
      )
      const r = li?.getBoundingClientRect()
      return r ? { top: Math.round(r.top), bottom: Math.round(r.bottom) } : null
    })
    if (!first) bad.push("첫 주문 줄 없음")
    else if (first.bottom > 844)
      bad.push(`첫 주문이 첫 화면에 다 안 보임(아래 끝 ${first.bottom} > 844)`)
    // 펼치기
    const toggle = s.page.locator("main summary", { hasText: "기간" })
    if (!(await toggle.count())) bad.push("「기간」 펼치는 단추 없음")
    else {
      await toggle.first().tap()
      await s.page.waitForTimeout(200)
      if (!(await s.page.locator("input[type=date][name=from]").isVisible()))
        bad.push("펼쳐도 날짜 칸 안 보임")
    }
    // 기간이 걸린 주소면 펼친 채
    await openPage(s.page, `${base}/my/orders?from=2026-10-01`, {
      waitUntil: "load",
    })
    if (!(await s.page.locator("input[type=date][name=from]").isVisible()))
      bad.push("기간이 걸렸는데 접힘")
    await s.ctx.close()
    // 넓은 폭은 늘 펼침(자바스크립트 없이도)
    for (const js of [true, false]) {
      const w = await open("acc-hanbit", { javaScriptEnabled: js })
      await openPage(w.page, `${base}/my/orders`, { waitUntil: "load" })
      if (!(await w.page.locator("input[type=date][name=from]").isVisible()))
        bad.push(`1280${js ? "" : " 자바스크립트 없이"} — 날짜 칸 안 보임`)
      if (await w.page.locator("main summary", { hasText: "기간" }).isVisible())
        bad.push(`1280${js ? "" : " 자바스크립트 없이"} — 펼치는 단추가 보임`)
      await w.ctx.close()
    }
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("왕복-08 문의 답 문구", async () => {
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/my/inquiries/iq-01?new=1`, {
      waitUntil: "load",
    })
    const t = await s.page.locator("main").innerText()
    await s.ctx.close()
    const bad = []
    if (/메일/.test(t)) bad.push(`「${t.match(/[^\n]*메일[^\n]*/)[0]}」`)
    if ((t.match(/답변이 등록되면 이 화면에 보입니다/g) ?? []).length < 2)
      bad.push(
        "「답변이 등록되면 이 화면에 보입니다」가 접수 알림 · 답 기다림 줄에 없음"
      )
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("처음-19 · 왕복-12 고정 공지", async () => {
    const bad = []
    const s = await open(null)
    const pinned = (
      await (await s.ctx.request.get(`${base}/api/notices?size=48`)).json()
    ).items.filter((n) => n.pinned)
    if (!pinned.length) bad.push("목 데이터에 고정 공지가 없음")
    for (const user of [null, "acc-hanbit"]) {
      const c = await open(user)
      await openPage(c.page, `${base}/`, { waitUntil: "load" })
      for (const n of pinned) {
        const link = c.page.locator(`main a[href="/notices/${n.id}"]`)
        if (!(await link.count()))
          bad.push(`${user ?? "손님"} 홈에 고정 공지 「${n.title}」 링크 없음`)
        // 1.11.0 바 ①: 고정 공지는 접힌 공지 목록 안(펼치기 전에는 안 보임) — 글은 textContent로
        else if (!(await link.first().textContent()).includes(n.title))
          bad.push(
            `${user ?? "손님"} 홈 공지 링크 글 「${await link.first().textContent()}」`
          )
      }
      if (!(await c.page.locator('main a[href="/notices"]').count()))
        bad.push(`${user ?? "손님"} 홈에 공지사항 모두 보기 없음`)
      await c.ctx.close()
    }
    await openPage(s.page, `${base}/faq`, { waitUntil: "load" })
    if (!(await s.page.locator('main a[href="/notices"]').count()))
      bad.push("/faq에 공지사항 링크 없음")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "단골-07 · 단골-19 · 왕복-08 · 처음-19 · 왕복-12"
}
