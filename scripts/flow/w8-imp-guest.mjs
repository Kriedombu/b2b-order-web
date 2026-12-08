// 동작 시험 — W8 개선 묶음 Y · 손님 · 승인 전 길(F가-01 · F가-02 · F가-04 · F가-05). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// F가-01 · 02: 카드 · 상세의 가격 자리 안내가 손님에게 「로그인 · 거래처 가입」 두 링크 · 로그인은 그 상품으로 돌아온다(next=/products/{id})
//   → 상세에서 로그인 링크 → 로그인 → 같은 상세
// F가-04: 대기 계정의 가입 상태 화면 제목에 「승인 대기」
// F가-05: 대기 · 반려 계정이 로그인하면(next가 기본 「/」) 가입 상태 화면(/my/status)으로 · 거래처는 그대로 첫 화면 · next가 있으면 next
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W8 개선 Y · 손님 · 승인 전 길"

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
  const open = async (user) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }
  const notice = async (scope) => {
    const n = scope.locator("[data-slot=price-notice]").first()
    return {
      login: await n
        .getByRole("link", { name: ko.common.rogeuin, exact: true })
        .getAttribute("href")
        .catch(() => null),
      signup: await n
        .getByRole("link", { name: ko.common.georaecheoGaip, exact: true })
        .getAttribute("href")
        .catch(() => null),
    }
  }
  const logInByForm = async (page, email) => {
    await page
      .locator("[data-slot=login-submit]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await page.locator("input[name=email]").fill(email)
    await page.locator("input[name=password]").fill(PW)
    await press(page.locator("[data-slot=login-submit]"))
  }

  await section("F가-01 카드 가격 자리", async () => {
    const { ctx, page } = await open(null)
    await openPage(page, `${base}/products?category=box`, { waitUntil: "load" })
    const card = page.locator("[data-slot=product-card]").first()
    const id = await card
      .locator("[data-slot=product-link]")
      .getAttribute("href")
    const n = await notice(card)
    await ctx.close()
    const want = `/login?next=${encodeURIComponent(id)}`
    if (n.login !== want || n.signup !== "/signup")
      failures.push(
        `카드: 로그인 ${n.login}(기대 ${want}) · 거래처 가입 ${n.signup}`
      )
  })

  await section("F가-02 상세 가격 자리 → 로그인 → 같은 상세", async () => {
    const { ctx, page } = await open(null)
    await openPage(page, `${base}/products/bx-0101`, { waitUntil: "load" })
    const n = await notice(page.locator("main"))
    const want = `/login?next=${encodeURIComponent("/products/bx-0101")}`
    if (n.login !== want || n.signup !== "/signup") {
      failures.push(
        `상세: 로그인 ${n.login}(기대 ${want}) · 거래처 가입 ${n.signup}`
      )
      return ctx.close()
    }
    await press(
      page
        .locator("main [data-slot=price-notice]")
        .first()
        .getByRole("link", { name: ko.common.rogeuin, exact: true })
    )
    await page.waitForURL(/\/login\?/, { timeout: 8000 })
    await logInByForm(page, "hanbit@example.com")
    const back = await page
      .waitForURL((u) => u.pathname === "/products/bx-0101", { timeout: 8000 })
      .then(() => true)
      .catch(() => false)
    const at = new URL(page.url()).pathname
    await ctx.close()
    if (!back) failures.push(`상세 로그인 뒤 ${at}(기대 /products/bx-0101)`)
  })

  await section("F가-04 가입 상태 제목", async () => {
    const { ctx, page } = await open("acc-saebom")
    await openPage(page, `${base}/my/status`, { waitUntil: "load" })
    const title = await page
      .locator("[data-slot=status-pending]")
      .innerText()
      .catch(() => "")
    await ctx.close()
    if (!title.includes("승인 대기"))
      failures.push(
        `가입 상태 제목 「${title.split("\n")[0]}」 — 「승인 대기」 없음`
      )
  })

  await section("F가-05 승인 전 로그인 → 가입 상태", async () => {
    const bad = []
    for (const [email, path, want] of [
      ["saebom@example.com", "/login", "/my/status"],
      ["mirae@example.com", "/login", "/my/status"],
      ["dawon@example.com", "/login", "/"],
      ["saebom@example.com", "/login?next=/products", "/products"],
    ]) {
      const { ctx, page } = await open(null)
      await openPage(page, base + path, { waitUntil: "load" })
      await logInByForm(page, email)
      const ok = await page
        .waitForURL((u) => u.pathname === want, { timeout: 8000 })
        .then(() => true)
        .catch(() => false)
      if (!ok)
        bad.push(
          `${email} ${path} → ${new URL(page.url()).pathname}(기대 ${want})`
        )
      await ctx.close()
    }
    if (bad.length) failures.push(bad.join(" · "))
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "카드 · 상세 가격 자리 두 링크 · 상세로 돌아옴 · 「승인 대기」 · 승인 전 로그인 → 가입 상태"
}
