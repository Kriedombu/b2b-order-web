// 동작 시험 — 1.11.0 바 ① 첫 화면 공지 접기(계약 1.11.0 변경안 1절 — 계약 변경 없음). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// N1 손님 · 거래처(1280 · 360): 접힌 띠에 게시일이 가장 늦은 공지 하나(API 첫 쪽의 publishedAt 최대) · 목록은 처음에 안 보임 · 「펼치기」(aria-expanded false) →
//    누르면 첫 쪽 공지 전부(API 첫 쪽 수) + 「공지사항 모두 보기」 · 단추 「접기」(aria-expanded true) → 다시 누르면 숨음
//    (목 데이터는 가장 최근 공지가 고정 공지라 「고정 순서 대신 최신」을 가르지 못한다 — 띠 글은 API publishedAt 최대와 맞춘다)
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"

export const name = "1.11.0 첫 화면 공지 접기"

export async function run({ browser, base }) {
  const failures = []
  for (const [user, width] of [
    [null, 1280],
    ["acc-hanbit", 360],
  ]) {
    const bad = []
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "ko-KR",
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    const first = (
      await (await ctx.request.get(`${base}/api/notices?page=1&size=5`)).json()
    ).items
    const latest = [...first].sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt)
    )[0]
    const page = await ctx.newPage()
    await openPage(page, `${base}/`, { waitUntil: "load" })
    const fold = page.locator("main [data-slot=notice-fold]")
    if (!(await fold.count())) {
      failures.push(`${user ?? "손님"} ${width}: 공지 띠 없음`)
      await ctx.close()
      continue
    }
    const shown = fold.locator("[data-slot=notice-latest]")
    if ((await shown.innerText()).trim() !== latest.title)
      bad.push(
        `띠 글 「${(await shown.innerText()).trim()}」(기대 ${latest.title})`
      )
    if ((await shown.getAttribute("href")) !== `/notices/${latest.id}`)
      bad.push(`띠 링크 ${await shown.getAttribute("href")}`)
    const list = fold.locator("[data-slot=notice-list]")
    const toggle = fold.locator("[data-slot=notice-toggle]")
    // 접힌 패널은 content-visibility: hidden · 높이 0(react-aria hidden="until-found") — 웹킷 Playwright isVisible은 이것을 보이는 것으로 센다 · checkVisibility로 잰다
    const seen = () => list.evaluate((el) => el.checkVisibility())
    if (await seen()) bad.push("처음부터 펼쳐져 있음")
    if ((await toggle.getAttribute("aria-expanded")) !== "false")
      bad.push(`aria-expanded ${await toggle.getAttribute("aria-expanded")}`)
    await press(toggle)
    await list.waitFor({ state: "visible", timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(400)
    if (!(await seen())) bad.push("눌러도 안 펼쳐짐")
    else {
      const n = await list.locator("li").count()
      if (n !== first.length) bad.push(`펼친 공지 ${n}(기대 ${first.length})`)
      if (!(await fold.locator('a[href="/notices"]').isVisible()))
        bad.push("공지사항 모두 보기 없음")
    }
    if ((await toggle.getAttribute("aria-expanded")) !== "true")
      bad.push("펼친 뒤 aria-expanded가 true가 아님")
    await press(toggle)
    await page.waitForTimeout(600)
    if (await seen()) bad.push("다시 눌러도 안 접힘")
    await ctx.close()
    if (bad.length)
      failures.push(`${user ?? "손님"} ${width}: ${bad.join(" · ")}`)
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return "N1 공지 접기(손님 1280 · 거래처 360)"
}
