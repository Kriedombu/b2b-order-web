// 동작 시험 — 승인이 열린 화면에 반영(2026-11-06 — 새로고침 전까지 가입 상태 메뉴가 남던 결함). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 승인은 시험 약속(staff/signups/<id>/decide — 어드민 대신) · 돌아옴은 이벤트를 보낸다(실제 탭 전환은 Playwright가 흉내 내지 않아 focus · visibilitychange를 직접)
// 1. 탭 포커스(대기 /my): 승인 → focus → 새로고침 없이 거래처 마이페이지 · 메뉴 바뀜 · 요청 1 · 승인 뒤에는 돌아와도 요청 없음
// 2. visibilitychange(대기 /products): 승인 → 이벤트 → 화면의 승인 안내가 사라짐 · 메뉴 바뀜
// 3. 메뉴 열기: 열어 둔 채 항목이 바뀜 · 상태 표시 사라짐 · 바뀐 항목으로 이동 / 반려되면 상태 표시가 반려로
// 4. 간격: 돌아옴은 30초에 한 번 · 30초 지나면 다시 · 메뉴 열기는 간격 없음
// 5. 다시 신청 폼(반려 /my · 360): 돌아옴 · 메뉴 열기에 적던 값 · 파일 · 스크롤이 그대로
// 6. 승인된 계정: 돌아옴 · 메뉴 열기에 요청 0
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "승인이 열린 화면에 반영(탭 포커스 · 메뉴 열기)"

const SAEBOM = "acc-saebom"
const GAP_PLUS = 31_000

async function open(browser, base, user, width = 1280) {
  const ctx = await browser.newContext({
    viewport: { width, height: 800 },
    locale: "ko-KR",
  })
  if (!(await logIn(ctx, base, user)))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  // 다시 받기(RSC)만 센다 — 미리 받기 빼고
  const refreshes = []
  page.on("request", (r) => {
    const h = r.headers()
    if (h.rsc && !h["next-router-prefetch"]) refreshes.push(r.url())
  })
  return { ctx, page, refreshes }
}

/** 탭 · 창으로 돌아옴 */
const focus = (page) =>
  page.evaluate(() => window.dispatchEvent(new Event("focus")))
const visible = (page) =>
  page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")))
/** 브라우저 시계만 앞으로(간격 판정이 Date.now를 본다) */
const passGap = (page) =>
  page.evaluate((ms) => {
    const now = Date.now.bind(Date)
    Date.now = () => now() + ms
  }, GAP_PLUS)
const openMenu = async (page) => {
  await press(
    page.locator("header [data-slot=account-trigger]").filter({ visible: true })
  )
  const menu = page.getByRole("menu", {
    name: ko.componentsPresetsDB3AccountMenu.gyejeongMenyu2,
  })
  await menu.waitFor({ timeout: 8000 })
  return menu
}
const menuTexts = async (menu) =>
  (await menu.locator("[role^=menuitem]").allInnerTexts()).map((t) =>
    t.replace(/\s+/g, " ").trim()
  )
/** 요청이 count개 될 때까지 + 답이 화면에 들어갈 틈 */
const settled = async (page, refreshes, count) => {
  const until = Date.now() + 8000
  while (refreshes.length < count && Date.now() < until)
    await page.waitForTimeout(50)
  await page.waitForTimeout(500)
}

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const reset = async () => {
    const r = await fetch(`${base}/api/review/reset`, { method: "POST" })
    if (r.status !== 204) throw new Error(`리셋 ${r.status}`)
  }
  const decide = async (body) => {
    const r = await fetch(`${base}/api/review/staff/signups/${SAEBOM}/decide`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!r.ok) throw new Error(`담당자 동작 ${r.status}`)
  }
  const approve = () => decide({ approve: true, grade: "A" })

  await section("1. 탭 포커스", async () => {
    await reset()
    const { ctx, page, refreshes } = await open(browser, base, SAEBOM)
    await openPage(page, `${base}/my`, { waitUntil: "load" })
    await page.locator("main [data-slot=status-pending]").waitFor()
    await page.evaluate(() => (window.__sameDoc = true))
    await approve()
    await focus(page)
    await page
      .getByRole("navigation", { name: ko.appMyPage.barogagi })
      .waitFor({ timeout: 8000 })
    await settled(page, refreshes, 1)
    const pending = await page
      .locator("main [data-slot=status-pending]")
      .count()
    const sameDoc = await page.evaluate(() => window.__sameDoc === true)
    const count = refreshes.length
    const items = await menuTexts(await openMenu(page))
    await page.keyboard.press("Escape")
    // 승인된 뒤에는 돌아와도 · 메뉴를 열어도 요청이 없다(부품이 사라짐)
    await passGap(page)
    await focus(page)
    await page.waitForTimeout(700)
    const after = refreshes.length
    await ctx.close()
    if (
      pending ||
      !sameDoc ||
      count !== 1 ||
      after !== 1 ||
      !items.includes(ko.common.jumunNaeyeok) ||
      !items.includes("새봄포장 님")
    )
      failures.push(
        `탭 포커스: 대기 칸 ${pending} · 같은 문서 ${sameDoc} · 요청 ${count}(1) · 승인 뒤 요청 ${after}(1) · 메뉴 ${items.join(",")}`
      )
  })

  await section("2. visibilitychange", async () => {
    await reset()
    const { ctx, page, refreshes } = await open(browser, base, SAEBOM)
    await openPage(page, `${base}/products`, { waitUntil: "load" })
    const notice = page.locator('main a[href="/my/status"]')
    const before = await notice.count()
    await approve()
    await visible(page)
    await settled(page, refreshes, 1)
    await notice.first().waitFor({ state: "detached", timeout: 8000 })
    const count = refreshes.length
    const items = await menuTexts(await openMenu(page))
    await ctx.close()
    if (!before || count !== 1 || !items.includes(ko.common.jumunNaeyeok))
      failures.push(
        `visibilitychange: 전 안내 ${before} · 요청 ${count}(1) · 메뉴 ${items.join(",")}`
      )
  })

  await section("3. 메뉴 열기", async () => {
    await reset()
    const { ctx, page, refreshes } = await open(browser, base, SAEBOM)
    await openPage(page, `${base}/products`, { waitUntil: "load" })
    await approve()
    const menu = await openMenu(page)
    const order = menu.getByRole("menuitem", { name: ko.common.jumunNaeyeok })
    await order.waitFor({ timeout: 8000 })
    const items = await menuTexts(menu)
    const still = await menu.isVisible()
    await press(order)
    await page.waitForURL(/\/my\/orders$/, { timeout: 8000 })
    await ctx.close()
    if (
      !still ||
      refreshes.length < 1 ||
      items[0] !== "새봄포장 님" ||
      items[1] !== ko.common.maipeiji
    )
      failures.push(
        `메뉴 열기: 열린 채 ${still} · 요청 ${refreshes.length} · 메뉴 ${items.join(",")}`
      )

    await reset()
    const r = await open(browser, base, SAEBOM)
    await openPage(r.page, `${base}/products`, { waitUntil: "load" })
    await decide({ approve: false, reason: "시험 반려 사유입니다." })
    const m2 = await openMenu(r.page)
    await m2
      .getByText(ko.appLayout.banryeo, { exact: true })
      .waitFor({ timeout: 8000 })
    await r.ctx.close()
  })

  await section("4. 간격", async () => {
    await reset()
    const { ctx, page, refreshes } = await open(browser, base, SAEBOM)
    await openPage(page, `${base}/products`, { waitUntil: "load" })
    await focus(page)
    await visible(page)
    await focus(page)
    await settled(page, refreshes, 1)
    await page.waitForTimeout(300)
    const first = refreshes.length
    await passGap(page)
    await focus(page)
    await visible(page)
    await settled(page, refreshes, first + 1)
    await page.waitForTimeout(300)
    const second = refreshes.length
    await openMenu(page)
    await settled(page, refreshes, second + 1)
    const third = refreshes.length
    await ctx.close()
    if (first !== 1 || second !== 2 || third !== 3)
      failures.push(
        `간격: 돌아옴 셋 → 요청 ${first}(1) · 30초 뒤 둘 → ${second}(2) · 메뉴 열기 → ${third}(3)`
      )
  })

  await section("5. 다시 신청 폼 값 · 스크롤", async () => {
    await reset()
    const { ctx, page, refreshes } = await open(browser, base, "acc-mirae", 360)
    await openPage(page, `${base}/my`, { waitUntil: "load" })
    const name = page.locator("main input[name=companyName]")
    await name.fill("적던 상호")
    await page.locator("input[type=file][name=bizCert]").setInputFiles({
      name: "사업자등록증.png",
      mimeType: "image/png",
      buffer: Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0,
      ]),
    })
    await page.evaluate(() => window.scrollTo(0, 300))
    await page.waitForTimeout(400)
    const look = () =>
      page.evaluate(() => ({
        y: Math.round(scrollY),
        name: document.querySelector("main input[name=companyName]")?.value,
        files: document.querySelector("input[type=file][name=bizCert]")?.files
          ?.length,
      }))
    const before = await look()
    await focus(page)
    await settled(page, refreshes, 1)
    const afterFocus = await look()
    // 스크롤을 재는 줄은 실제 마우스로 — locator.click은 누르기 전에 고정 머리글 요소를 화면 안으로 끌어와 스크롤을 0으로 만든다(Playwright · 사람 입력에는 없다 — 실측 2026-11-06)
    const box = await page
      .locator("header [data-slot=account-trigger]")
      .filter({ visible: true })
      .boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await page
      .getByRole("menu", {
        name: ko.componentsPresetsDB3AccountMenu.gyejeongMenyu2,
      })
      .waitFor({ timeout: 8000 })
    await settled(page, refreshes, 2)
    await page.keyboard.press("Escape")
    await page.waitForTimeout(400)
    const afterMenu = await look()
    await ctx.close()
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    if (
      before.name !== "적던 상호" ||
      before.files !== 1 ||
      before.y < 100 ||
      refreshes.length !== 2 ||
      !same(before, afterFocus) ||
      !same(before, afterMenu)
    )
      failures.push(
        `폼 유지: 전 ${JSON.stringify(before)} · 돌아온 뒤 ${JSON.stringify(afterFocus)} · 메뉴 뒤 ${JSON.stringify(afterMenu)} · 요청 ${refreshes.length}(2)`
      )
  })

  await section("6. 승인된 계정 — 요청 0", async () => {
    await reset()
    const { ctx, page, refreshes } = await open(browser, base, "acc-hanbit")
    await openPage(page, `${base}/products`, { waitUntil: "load" })
    await focus(page)
    await visible(page)
    await page.waitForTimeout(500)
    await passGap(page)
    await focus(page)
    await openMenu(page)
    await page.waitForTimeout(700)
    const count = refreshes.length
    await ctx.close()
    if (count) failures.push(`승인된 계정 요청 ${count}(0) — ${refreshes[0]}`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "탭 포커스 · visibilitychange · 메뉴 열기(승인 · 반려) · 30초 간격 · 폼 값 · 파일 · 스크롤 유지 · 승인 계정 요청 0"
}
