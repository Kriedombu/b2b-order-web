// 동작 시험 — 떠날 때 안내(6차 결과 「초안」 · 2026-11-15 결정 — 초안 저장 · 되살리기를 없애고 떠날 때 안내 · components/kit/leave-guard.tsx).
// 옛 사양(W8 개선 Y — 새로고침 · 뒤로에 적던 값 되살림 · b2b-draft:* 저장)은 이 파일이 맡던 것을 새 사양으로 바꿨다. check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1 저장 안 함: 가입에 적고 새로고침 → 칸 비어 있음 · b2b-draft:* 키 없음 · 남아 있던 옛 저장값(b2b-draft:*)은 화면이 붙으면 지워짐
// 2 링크(주문서 → 장바구니 링크): 적은 칸이 있으면 우리 모달(「이 화면을 떠나시겠습니까?」 · 「입력한 내용이 사라집니다.」) → 「계속 입력」 = 그 화면 · 값 그대로 → 다시 → 「떠나기」 = 이동
// 3 뒤로 가기(마이페이지 → 문의 작성): 적고 뒤로 → 모달 · 주소 그대로 · 「계속 입력」 → 값 그대로 → 다시 뒤로 → 「떠나기」 = 마이페이지
// 4 적은 칸이 없으면 모달 없이 이동 · 메뉴 항목(react-aria — 누름이 클릭보다 먼저)도 적은 칸이 있으면 모달
// 5 제출 성공 뒤(세금계산서 저장)는 안내 없음 — 링크 바로 이동 · 저장 뒤 뒤로 가기 한 번이면 앞 화면
// 6 새로고침 · 창 닫기는 브라우저 기본 경고(beforeunload) — 적은 칸이 있을 때만
// 7 앞으로 · 뒤로가 헛돌지 않음(7차 물음 4): 제출 뒤 뒤로 → 앞으로 한 번 = 문의 상세 · 적었다 지우면 뒤로 한 번 = 마이페이지
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "떠날 때 안내(초안 저장 없앰 · 모달 · 브라우저 경고)"

const STUCK = ["tp-0299", "ml-0310"]
const gx = ko.componentsKitLeaveGuard

export async function run({ browser, base }) {
  const failures = []
  const engine = browser.browserType().name()
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (user) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    const page = await ctx.newPage()
    // 새로고침 때 브라우저 경고가 뜨면 떠난다(경고 자체는 6절이 본다)
    page.on("dialog", (d) => d.accept().catch(() => {}))
    return { ctx, page }
  }
  const drafts = (page) =>
    page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.startsWith("b2b-draft:"))
    )
  // 사람처럼 적는다(누르고 글쇠 — 브라우저 경고는 사용자 동작이 있어야 뜬다)
  const type = async (page, sel, text) => {
    const el = page.locator(sel).first()
    await el.click()
    await el.fill("")
    await el.pressSequentially(text)
  }
  const value = (page, sel) => page.locator(sel).first().inputValue()
  const modal = (page) =>
    page
      .getByRole("alertdialog")
      .filter({ hasText: gx.iHwamyeoneulTteonasigetseupnikka })
  const modalShown = (page) =>
    modal(page)
      .waitFor({ timeout: 4000 })
      .then(() => true)
      .catch(() => false)
  const stay = async (page) => {
    await press(
      modal(page).getByRole("button", { name: gx.gyesokIpryeok, exact: true })
    )
    await modal(page).waitFor({ state: "detached", timeout: 4000 })
  }
  const leave = (page) =>
    press(modal(page).locator("[data-slot=leave-confirm]"))

  await section("1 저장 안 함 · 옛 저장값 지움", async () => {
    const { ctx, page } = await open(null)
    try {
      await openPage(page, `${base}/signup`, { waitUntil: "load" })
      await page.evaluate(() =>
        localStorage.setItem(
          "b2b-draft:guest:signup",
          '{"companyName":"옛초안"}'
        )
      )
      await page
        .locator("[data-slot=signup-submit]:not([disabled])")
        .waitFor({ timeout: 8000 })
      await type(page, "[name=companyName]", "새로고침상사")
      await page.waitForTimeout(200)
      await openPage(page, page.url(), { waitUntil: "load" })
      await page.waitForTimeout(400)
      const got = await value(page, "[name=companyName]")
      const keys = await drafts(page)
      if (got !== "") failures.push(`새로고침 뒤 회사명 「${got}」(기대 빈 칸)`)
      if (keys.length) failures.push(`b2b-draft 키 남음 ${keys.join(",")}`)
    } finally {
      await ctx.close()
    }
  })

  await section("2 링크 — 모달 · 계속 입력 · 떠나기", async () => {
    const { ctx, page } = await open("acc-hanbit")
    try {
      for (const id of STUCK)
        await ctx.request.post(`${base}/api/cart/lines/${id}/remove`)
      await openPage(page, `${base}/checkout`, { waitUntil: "load" })
      await page
        .locator("[data-slot=place-order]:not([disabled])")
        .waitFor({ timeout: 8000 })
      await type(page, "[name=memo]", "떠나기 시험 메모")
      const link = page.locator('main a[href="/cart"]').first()
      await press(link)
      if (!(await modalShown(page)))
        throw new Error("적은 칸이 있는데 모달 없음")
      const text = (await modal(page).innerText()).replace(/\s+/g, " ")
      if (!text.includes(gx.ipryeokhanNaeyongi))
        failures.push(`2 모달 글 「${text}」`)
      await stay(page)
      const here = new URL(page.url()).pathname
      const kept = await value(page, "[name=memo]")
      if (here !== "/checkout" || kept !== "떠나기 시험 메모")
        failures.push(`2 계속 입력 뒤 ${here} · 「${kept}」`)
      await press(link)
      if (!(await modalShown(page))) throw new Error("두 번째 누름에 모달 없음")
      await leave(page)
      await page.waitForURL((u) => u.pathname === "/cart", { timeout: 8000 })
    } finally {
      await ctx.close()
    }
  })

  await section("3 뒤로 가기 — 모달 · 계속 입력 · 떠나기", async () => {
    const { ctx, page } = await open("acc-hanbit")
    try {
      await openPage(page, `${base}/my`, { waitUntil: "load" })
      await openPage(page, `${base}/my/inquiries/new`, { waitUntil: "load" })
      await type(page, "[name=subject]", "뒤로 가기 시험")
      await page.waitForTimeout(200)
      await page.goBack().catch(() => {})
      if (!(await modalShown(page))) throw new Error("뒤로 가기에 모달 없음")
      const at = new URL(page.url()).pathname
      await stay(page)
      const kept = await value(page, "[name=subject]")
      if (at !== "/my/inquiries/new" || kept !== "뒤로 가기 시험")
        failures.push(`3 계속 입력 뒤 ${at} · 「${kept}」`)
      await page.goBack().catch(() => {})
      if (!(await modalShown(page)))
        throw new Error("두 번째 뒤로 가기에 모달 없음")
      await leave(page)
      await page.waitForURL((u) => u.pathname === "/my", { timeout: 8000 })
    } finally {
      await ctx.close()
    }
  })

  await section("4 적은 칸 없음 · 메뉴 항목", async () => {
    const { ctx, page } = await open("acc-hanbit")
    try {
      await openPage(page, `${base}/my/inquiries/new`, { waitUntil: "load" })
      await press(
        page.locator('header a[href="/cart"]').filter({ visible: true }).first()
      )
      await page.waitForURL((u) => u.pathname === "/cart", { timeout: 8000 })
      if (await modal(page).count()) failures.push("4 적은 칸이 없는데 모달")
      await openPage(page, `${base}/my/inquiries/new`, { waitUntil: "load" })
      await type(page, "[name=subject]", "메뉴 시험")
      await press(
        page
          .locator("header [data-slot=account-trigger]")
          .filter({ visible: true })
      )
      const item = page
        .getByRole("menuitem")
        .filter({ hasText: ko.common.maipeiji })
        .first()
      await press(item)
      if (!(await modalShown(page)))
        failures.push("4 메뉴 항목 이동에 모달 없음")
      else {
        await leave(page)
        await page.waitForURL((u) => u.pathname === "/my", { timeout: 8000 })
      }
    } finally {
      await ctx.close()
    }
  })

  await section("5 제출 성공 뒤 안내 없음", async () => {
    const { ctx, page } = await open("acc-dawon")
    try {
      await openPage(page, `${base}/my`, { waitUntil: "load" })
      await openPage(page, `${base}/my/tax-info`, { waitUntil: "load" })
      await type(page, "[name=businessType]", "도소매")
      await type(page, "[name=businessItem]", "포장재")
      await press(page.locator("[data-slot=tax-save]"))
      await page
        .locator(".toast-region .toast")
        .filter({
          hasText: ko.componentsAccountSettingsForms.segeumgyesanseoJeongboreul,
        })
        .waitFor({ timeout: 8000 })
      await page.goBack().catch(() => {})
      await page
        .waitForURL((u) => u.pathname === "/my", { timeout: 8000 })
        .catch(() => {})
      if (await modal(page).count()) failures.push("5 저장 뒤 뒤로 가기에 모달")
      if (new URL(page.url()).pathname !== "/my")
        failures.push(
          `5 저장 뒤 뒤로 한 번 → ${new URL(page.url()).pathname}(기대 /my)`
        )
    } finally {
      await ctx.close()
    }
  })

  // 7 「앞으로」가 한 번 머물지 않음(7차 물음 4 — 6차 보고 재현 순서 · 어드민 레포와 같은 꼴): 문의 작성에 적고 제출(문의 상세로) → 뒤로 = 문의 작성 →
  //   앞으로 한 번 = 문의 상세 · 적었다 지워 처음 값으로 돌아오면 뒤로 한 번 = 마이페이지(더해 둔 칸을 걷음)
  await section("7 앞으로 · 뒤로가 헛돌지 않음", async () => {
    const { ctx, page } = await open("acc-hanbit")
    const path = () => new URL(page.url()).pathname
    try {
      await openPage(page, `${base}/my`, { waitUntil: "load" })
      await openPage(page, `${base}/my/inquiries/new`, { waitUntil: "load" })
      await type(page, "[name=subject]", "앞으로 시험")
      await type(page, "[name=body]", "앞으로 가기 시험 내용입니다")
      await press(page.locator("main form button[type=submit]").first())
      await page.waitForURL(
        (u) =>
          /^\/my\/inquiries\/[^/]+$/.test(u.pathname) &&
          !u.pathname.endsWith("/new"),
        { timeout: 10000 }
      )
      const detail = path()
      await page.waitForTimeout(500)
      await page.goBack().catch(() => {})
      await page.waitForTimeout(800)
      const back = path()
      await page.goForward().catch(() => {})
      await page.waitForTimeout(800)
      const fwd = path()
      // 상세에서 뒤로 두 번 = 마이페이지(같은 문의 작성 칸이 두 번 남지 않음)
      await page.goBack().catch(() => {})
      await page.waitForTimeout(800)
      await page.goBack().catch(() => {})
      await page.waitForTimeout(800)
      const twice = path()
      if (back !== "/my/inquiries/new" || fwd !== detail || twice !== "/my")
        failures.push(
          `7 제출 뒤: 뒤로 ${back} · 앞으로 ${fwd}(기대 ${detail}) · 뒤로 두 번 ${twice}(기대 /my)`
        )
      // 적었다 지움 → 뒤로 한 번이면 마이페이지
      await openPage(page, `${base}/my`, { waitUntil: "load" })
      await openPage(page, `${base}/my/inquiries/new`, { waitUntil: "load" })
      const subject = page.locator("[name=subject]")
      await subject.click()
      await subject.pressSequentially("가")
      await page.waitForTimeout(200)
      await subject.press("Backspace")
      await page.waitForTimeout(500)
      await page.goBack().catch(() => {})
      await page
        .waitForURL((u) => u.pathname === "/my", { timeout: 5000 })
        .catch(() => {})
      if (await modal(page).count()) failures.push("7 지운 뒤 뒤로에 모달")
      if (path() !== "/my")
        failures.push(`7 지운 뒤 뒤로 한 번 → ${path()}(기대 /my)`)
    } finally {
      await ctx.close()
    }
  })

  await section("6 브라우저 경고(beforeunload)", async () => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    await logIn(ctx, base, "acc-hanbit")
    const page = await ctx.newPage()
    await openPage(page, `${base}/my/inquiries/new`, { waitUntil: "load" })
    const clean = await ctx.newPage()
    await openPage(clean, `${base}/my/inquiries/new`, { waitUntil: "load" })
    let cleanAsked = false
    clean.on("dialog", (d) => {
      cleanAsked = true
      d.accept().catch(() => {})
    })
    await type(page, "[name=subject]", "떠나기 경고 제목")
    await page.waitForTimeout(200)
    const asked = new Promise((resolve) => {
      page.on("dialog", (d) => {
        resolve(d.type())
        d.accept().catch(() => {})
      })
      setTimeout(() => resolve(null), 5000)
    })
    await page.close({ runBeforeUnload: true })
    const type0 = await asked
    await clean.close({ runBeforeUnload: true })
    await new Promise((r) => setTimeout(r, 500))
    await ctx.close()
    if (type0 !== "beforeunload")
      failures.push(`적은 칸이 있는데 브라우저 경고 ${type0}(${engine})`)
    if (cleanAsked) failures.push(`적은 칸이 없는데 브라우저 경고(${engine})`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "저장 안 함 · 옛 저장값 지움 · 링크 · 뒤로 가기 · 메뉴 항목 모달(계속 입력 · 떠나기) · 적은 칸 없으면 바로 · 제출 뒤 없음 · 브라우저 경고"
}
