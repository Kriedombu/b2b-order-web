// 동작 시험 — 계정 정보 비밀번호 다시 확인(계약 1.9.0 · 손 시험 ⑤) · 바로 취소의 결제 대행사 응답 없음(1.8.0 구현 판단 ②). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// ⑤-1 확인 화면: 들어가면 확인 화면만(폼 · 값 없음) · 틀린 비밀번호 글 · 맞으면 계정 정보 · 새로고침해도 그대로(10분 안) · 다시 로그인한 다른 맥락은 다시 확인 화면
// ⑤-2 비밀번호 칸 줄임: 칸 둘(새 · 확인) · 저장 · 새 비밀번호로 로그인
// ⑤-3 지남: 시험 시계를 11분 옮긴 뒤 저장 → 서버 글 + 확인 화면 → 시계 되돌림
// ② 결제사 응답 없음: 카드 입금 대기 주문 + testSetPg down → 바로 취소 → 새 글 · 다시 누를 수 있음 → down 끔 → 다시(같은 키) → 취소됨
import { AGREED } from "../lib/agreements.mjs"
import { logIn } from "../lib/login.mjs"
import { openPage, press, editSection } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "계정 정보 비밀번호 다시 확인 · 바로 취소 결제사 응답 없음(계약 1.9.0)"

const PW = "test1234"
const MINUTE = 60_000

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
  const clock = (ctx, data) =>
    ctx.request.post(`${base}/api/review/clock`, { data })
  const confirmScreen = (page) => page.locator("[data-slot=reauth]")

  await section("⑤-1 확인 화면", async () => {
    const { ctx, page } = await open("acc-hanbit")
    await openPage(page, `${base}/my/account`, { waitUntil: "load" })
    await confirmScreen(page).waitFor({ timeout: 8000 })
    const formsBefore = await page.locator("[data-section=manager]").count()
    const field = confirmScreen(page).locator("input[name=password]")
    await field.fill("wrong")
    await press(confirmScreen(page).locator("[data-slot=reauth-submit]"))
    const err = confirmScreen(page).locator(
      "[data-slot=form-result][data-result=error]"
    )
    await err.waitFor({ timeout: 8000 })
    const wrong = await err.innerText()
    await field.fill(PW)
    await press(confirmScreen(page).locator("[data-slot=reauth-submit]"))
    // 1.11.0 바 ②: 확인 뒤에는 보기 → 수정 구역(폼은 「수정」을 눌러야)
    await page.locator("[data-section=manager]").waitFor({ timeout: 8000 })
    await page.reload({ waitUntil: "load" })
    const afterReload = await page.locator("[data-section=manager]").count()
    await ctx.close()
    // 다시 로그인한 다른 맥락(새 세션)은 확인되지 않은 상태
    const other = await open("acc-hanbit")
    await openPage(other.page, `${base}/my/account`, { waitUntil: "load" })
    const again = await confirmScreen(other.page)
      .waitFor({ timeout: 8000 })
      .then(() => true)
      .catch(() => false)
    await other.ctx.close()
    if (
      formsBefore ||
      !wrong.includes("현재 비밀번호가 맞지 않습니다") ||
      !afterReload ||
      !again
    )
      failures.push(
        `⑤-1: 확인 전 폼 ${formsBefore}(0) · 틀림 「${wrong.replace(/\s+/g, " ")}」 · 새로고침 뒤 폼 ${afterReload} · 다른 세션 확인 화면 ${again}`
      )
  })

  await section("⑤-2 비밀번호 칸 줄임", async () => {
    const { ctx, page } = await open("acc-hanbit")
    const me = await (await ctx.request.get(`${base}/api/me`)).json()
    await ctx.request.post(`${base}/api/me/reauth`, { data: { password: PW } })
    await openPage(page, `${base}/my/account`, { waitUntil: "load" })
    // 6차 #1: 비밀번호 구역은 「수정」을 눌러야 칸이 나온다
    const pw = await editSection(page, "password")
    const names = await pw
      .locator("input[type=password]")
      .evaluateAll((xs) => xs.map((x) => x.name))
    await pw.locator("input[name=next]").fill("newpass789")
    await pw.locator("input[name=again]").fill("newpass789")
    await press(
      pw.getByRole("button", { name: ko.common.bimilbeonhoByeongyeong })
    )
    const ok = await page
      .locator(".toast-region .toast")
      .filter({ hasText: ko.componentsAccountSettingsForms.bimilbeonhoreul })
      .waitFor({ timeout: 8000 })
      .then(() => true)
      .catch(() => false)
    const fresh = await browser.newContext()
    const relogin = (
      await fresh.request.post(`${base}/api/auth/login`, {
        data: { email: me.email, password: "newpass789" },
      })
    ).status()
    await fresh.close()
    await ctx.close()
    if (JSON.stringify(names) !== '["next","again"]' || !ok || relogin !== 200)
      failures.push(
        `⑤-2: 칸 ${JSON.stringify(names)}(next · again) · 저장 ${ok} · 새 비밀번호 로그인 ${relogin}`
      )
  })

  await section("⑤-3 지남", async () => {
    const { ctx, page } = await open("acc-dawon")
    await ctx.request.post(`${base}/api/me/reauth`, { data: { password: PW } })
    await openPage(page, `${base}/my/account`, { waitUntil: "load" })
    const manager = await editSection(page, "manager")
    await clock(ctx, { at: new Date(Date.now() + 11 * MINUTE).toISOString() })
    await manager.locator("input[name=phone]").fill("010-7777-0001")
    await press(
      manager.getByRole("button", {
        name: ko.componentsAccountSettingsForms.damdangjaJeongboJeojang,
      })
    )
    const shown = await confirmScreen(page)
      .waitFor({ timeout: 8000 })
      .then(() => true)
      .catch(() => false)
    const text = shown ? await confirmScreen(page).innerText() : ""
    await clock(ctx, {})
    const phone = (await (await ctx.request.get(`${base}/api/me`)).json())
      .manager?.phone
    await ctx.close()
    if (
      !shown ||
      !text.includes("비밀번호를 다시 확인해 주십시오") ||
      phone === "010-7777-0001"
    )
      failures.push(
        `⑤-3: 확인 화면 ${shown} · 글 「${text.replace(/\s+/g, " ").slice(0, 80)}」 · 연락처 ${phone}(바뀌지 않아야)`
      )
  })

  await section("② 결제사 응답 없음", async () => {
    const { ctx, page } = await open("acc-hanbit")
    const get = async (p) => (await ctx.request.get(base + p)).json()
    for (const l of (await get("/api/cart")).lines)
      await ctx.request.post(`${base}/api/cart/lines/${l.product.id}/remove`)
    await ctx.request.post(`${base}/api/cart/lines`, {
      data: { lines: [{ productId: "bx-0101", quantity: 2 }] },
    })
    const cart = await get("/api/cart")
    const placed = await ctx.request.post(`${base}/api/orders`, {
      data: {
        source: { kind: "cart" },
        agreements: AGREED, // 계약 1.10.0 R07 — 주문 약관 동의 필수
        shipping: {
          receiver: "김하나",
          phone: "010-0000-0001",
          zip: "10010",
          address: "경기도 김포시 견본로 12",
          detail: null,
        },
        payMethod: "card",
        expectedTotal: cart.totals.total,
        expectedLines: cart.lines.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          packPrice: l.product.price?.packPrice ?? 0,
        })),
      },
    })
    if (placed.status() !== 201) throw new Error(`카드 주문 ${placed.status()}`)
    const id = (await placed.json()).id
    const keys = []
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().endsWith(`/api/orders/${id}/cancel`))
        keys.push(r.headers()["idempotency-key"])
    })
    await ctx.request.post(`${base}/api/review/pg`, { data: { down: true } })
    await openPage(page, `${base}/my/orders/${id}`, { waitUntil: "load" })
    const cancel = async () => {
      await press(page.locator("[data-command=irreversible]"))
      await press(
        page
          .getByRole("alertdialog")
          .locator("[data-command=irreversible-confirm]")
      )
    }
    await cancel()
    const err = page.locator("[data-command=result][data-result=error]")
    await err.waitFor({ timeout: 8000 })
    const text = await err.innerText()
    const still = await page.locator("[data-command=irreversible]").count()
    await ctx.request.post(`${base}/api/review/pg`, { data: { down: false } })
    await cancel()
    await page
      .locator("[data-command=result][data-result=success]")
      .waitFor({ timeout: 8000 })
    const after = await get(`/api/orders/${id}`)
    await ctx.close()
    if (
      !text.includes("결제 상태를 확인하지 못했습니다") ||
      !still ||
      after.status !== "canceled" ||
      keys.length !== 2 ||
      keys[0] !== keys[1]
    )
      failures.push(
        `②: 글 「${text.replace(/\s+/g, " ")}」 · 다시 누를 버튼 ${still} · 뒤 ${after.status} · 키 ${keys.join(" / ")}(같아야)`
      )
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "다시 확인 화면 · 비밀번호 칸 둘 · 지남 · 결제사 응답 없음"
}
