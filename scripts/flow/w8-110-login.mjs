// 동작 시험 — 계약 1.10.0 나 계정 · 화면 1: 로그인 정지 · 탈퇴 글 · 정지 계정 세션의 정지 안내(UW-22 · 백엔드 변경안 3절 · 8-① · 정책 ⑫)
// check:flow가 scripts/flow/*.mjs를 읽어 돌린다. 목 데이터: 정지 acc-gaon(gaon@example.com) · 탈퇴 acc-sora(sora@example.com) — 비밀번호 test1234
// 1. 로그인 — 정지: 문구 원본 AUTH.ACCOUNT_SUSPENDED 글 · 고객센터 길(비밀번호 재설정 링크 아님) · 로그인되지 않음
// 2. 로그인 — 탈퇴: AUTH.ACCOUNT_WITHDRAWN 글 · 「가입하기」 링크(같은 사업자로 다시 가입 — 결정 ⑨)
// 3. 정지 계정 세션(정지와 같은 순간 — 검토 막대 시험 로그인으로 흉내): 거래 화면마다 정지 안내 하나(로그아웃 · 고객센터 길만 · 화면 내용 없음) ·
//    고객센터(FAQ) · 공지 · 약관은 그대로 열린다 · 안내의 로그아웃 → 첫 화면 손님
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"

export const name = "1.10.0 계정 — 로그인 정지 · 탈퇴 글 · 정지 안내"

const PW = "test1234"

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
  const tryLogin = async (email) => {
    const { ctx, page } = await open(null)
    await openPage(page, `${base}/login`, { waitUntil: "load" })
    await page
      .locator("[data-slot=login-submit]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await page.locator("input[name=email]").fill(email)
    await page.locator("input[name=password]").fill(PW)
    await press(page.locator("[data-slot=login-submit]"))
    const alert = page.locator("[data-slot=form-alert]")
    await alert.waitFor({ timeout: 8000 })
    const text = (await alert.innerText()).replace(/\s+/g, " ")
    const links = await alert
      .locator("a")
      .evaluateAll((as) =>
        as.map((a) => `${a.textContent.trim()}=${a.getAttribute("href")}`)
      )
    const me = (await ctx.request.get(`${base}/api/me`)).status()
    const path = new URL(page.url()).pathname
    await ctx.close()
    return { text, links, me, path }
  }

  await section("1. 로그인 — 정지 계정", async () => {
    const r = await tryLogin("gaon@example.com")
    if (
      !r.text.includes("거래가 정지된 계정입니다") ||
      !r.text.includes("담당자에게 문의") ||
      !r.links.some((l) => l.endsWith("=/support")) ||
      r.links.some((l) => l.includes("password-reset")) ||
      r.me !== 401 ||
      r.path !== "/login"
    )
      failures.push(
        `정지 로그인 — 글 「${r.text.slice(0, 60)}」 · 링크 ${r.links.join(", ")} · /me ${r.me} · 주소 ${r.path}`
      )
  })

  await section("2. 로그인 — 탈퇴 계정", async () => {
    const r = await tryLogin("sora@example.com")
    if (
      !r.text.includes("탈퇴한 계정입니다") ||
      !r.text.includes("다시 가입") ||
      !r.links.includes("가입하기=/signup") ||
      r.links.some((l) => l.includes("password-reset")) ||
      r.me !== 401
    )
      failures.push(
        `탈퇴 로그인 — 글 「${r.text.slice(0, 60)}」 · 링크 ${r.links.join(", ")} · /me ${r.me}`
      )
  })

  await section("3. 정지 계정 세션 — 거래 화면마다 정지 안내", async () => {
    const { ctx, page } = await open("acc-gaon")
    for (const path of [
      "/",
      "/products",
      "/products/bx-0101",
      "/cart",
      "/my",
      "/my/orders",
      "/my/account",
    ]) {
      await openPage(page, `${base}${path}`, { waitUntil: "load" })
      const block = page.locator("[data-slot=suspended-block]")
      await block.waitFor({ timeout: 8000 }).catch(() => {})
      const n = await block.count()
      const text = n ? (await block.innerText()).replace(/\s+/g, " ") : ""
      const logout = n
        ? await block.locator("[data-slot=suspended-logout]").count()
        : 0
      const support = n ? await block.locator('a[href="/support"]').count() : 0
      // 화면 내용(상품 카드 · 주문 줄 · 계정 폼)은 그리지 않는다 — 안내만
      const content = await page
        .locator(
          "main [data-slot=product-card], main form[data-form], main [data-slot=reauth]"
        )
        .count()
      if (
        n !== 1 ||
        !text.includes("거래가 정지된 계정입니다") ||
        !logout ||
        !support ||
        content
      )
        failures.push(
          `${path} — 정지 안내 ${n} · 글 「${text.slice(0, 40)}」 · 로그아웃 ${logout} · 고객센터 ${support} · 화면 내용 ${content}`
        )
    }
    // 문의 길 — 고객센터(FAQ) · 공지 · 약관은 그대로
    for (const path of ["/faq", "/notices", "/terms"]) {
      await openPage(page, `${base}${path}`, { waitUntil: "load" })
      const n = await page.locator("[data-slot=suspended-block]").count()
      const h1 = (await page.locator("main h1").first().innerText()).trim()
      if (n) failures.push(`${path} — 정지 안내가 문의 길을 막음(${h1})`)
    }
    // 안내의 로그아웃 → 첫 화면 손님
    await openPage(page, `${base}/cart`, { waitUntil: "load" })
    await press(page.locator("[data-slot=suspended-logout]"))
    await page.waitForURL((u) => u.pathname === "/", { timeout: 8000 })
    await page.waitForTimeout(300)
    const me = (await ctx.request.get(`${base}/api/me`)).status()
    const still = await page.locator("[data-slot=suspended-block]").count()
    await ctx.close()
    if (me !== 401 || still)
      failures.push(`정지 안내 로그아웃 — /me ${me} · 안내 ${still}`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "정지 · 탈퇴 로그인 글 · 정지 안내(거래 화면 7 · 문의 길 3) · 로그아웃"
}
