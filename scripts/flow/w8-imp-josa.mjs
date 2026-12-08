// 동작 시험 — W8 개선 묶음 X-1 조사(D15 · 마-22). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 받침에 맞는 조사: 반품 요청 창 「반품을 요청할까요?」 · 끝 알림 「반품을 요청했어요」 · 취소 요청 창 「취소를 요청할까요?」 ·
// 바로 취소 확인 「주문 <번호>을/를」(번호 끝자리 소리로) · 주문서 가격 바뀜 「○원으로 바뀌었습니다」 · 로그인 · 가입 화면 「<회사>으로/로 로그인했어요」(「(으)로」 없음)
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"

export const name = "W8 개선 X-1 조사"

// 시험 쪽 기대값 — lib/josa.ts와 같은 규칙을 따로 적는다(같은 코드를 부르면 틀려도 초록이 된다)
const has = (w) => {
  const last = w.replace(/[』」)\]\s]+$/, "").slice(-1)
  if (/\d/.test(last))
    return { b: "013678".includes(last), r: "178".includes(last) }
  const c = last.charCodeAt(0) - 0xac00
  if (c < 0 || c > 11171) return { b: false, r: false }
  return { b: c % 28 !== 0, r: c % 28 === 8 }
}
const eul = (w) => w + (has(w).b ? "을" : "를")
const ro = (w) => w + (has(w).b && !has(w).r ? "으로" : "로")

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

  await section("반품 요청 창 · 끝 알림", async () => {
    const { ctx, page } = await open("acc-hanbit")
    const orders = (
      await (
        await ctx.request.get(`${base}/api/orders?status=shipped&size=48`)
      ).json()
    ).items
    let target = null
    for (const o of orders) {
      const d = await (
        await ctx.request.get(`${base}/api/orders/${o.id}`)
      ).json()
      if (d.actions.includes("request_return")) {
        target = d
        break
      }
    }
    if (!target) throw new Error("반품 요청할 수 있는 주문이 없음")
    await openPage(page, `${base}/my/orders/${target.id}`, {
      waitUntil: "load",
    })
    await press(page.locator("[data-command=request-return]"))
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    const heading = (
      await dialog.getByRole("heading").first().innerText()
    ).trim()
    if (heading !== "반품을 요청하시겠습니까?")
      failures.push(
        `반품 창 제목 「${heading}」(기대 「반품을 요청하시겠습니까?」)`
      )
    await dialog.locator("textarea[name=reason]").fill("포장이 찢어져 왔습니다")
    if (target.payment.method === "transfer") {
      // 은행은 설정 목록에서 선택(계약 1.10.0 · 결정 ⑭ — components/kit/bank-field.tsx)
      await press(dialog.getByRole("button", { name: /은행\*?$/ }))
      await press(page.getByRole("option", { name: "국민은행", exact: true }))
      await dialog.locator("input[name=holder]").fill("김하나")
      await dialog.locator("input[name=number]").fill("123-456-7890")
    }
    await press(dialog.locator("[data-command=claim-confirm]"))
    const done = page.getByText(/을 요청했습니다|를 요청했습니다/).first()
    await done.waitFor({ timeout: 8000 })
    const t = (await done.innerText()).trim()
    if (!t.includes("반품을 요청했습니다"))
      failures.push(`반품 끝 알림 「${t}」(기대 「반품을 요청했습니다」)`)
    await ctx.close()
  })

  await section("취소 요청 창", async () => {
    const { ctx, page } = await open("acc-hanbit")
    const list = (
      await (
        await ctx.request.get(`${base}/api/orders?status=paid&size=48`)
      ).json()
    ).items
    let target = null
    for (const o of list) {
      const d = await (
        await ctx.request.get(`${base}/api/orders/${o.id}`)
      ).json()
      if (d.actions.includes("request_cancel")) {
        target = d
        break
      }
    }
    if (!target) throw new Error("취소 요청할 수 있는 주문이 없음")
    await openPage(page, `${base}/my/orders/${target.id}`, {
      waitUntil: "load",
    })
    await press(page.locator("[data-command=request-cancel]"))
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    const heading = (
      await dialog.getByRole("heading").first().innerText()
    ).trim()
    if (heading !== "취소를 요청하시겠습니까?")
      failures.push(`취소 요청 창 제목 「${heading}」`)
    await ctx.close()
  })

  await section("바로 취소 확인 — 주문 번호 뒤 조사", async () => {
    const { ctx, page } = await open("acc-hanbit")
    const list = (
      await (
        await ctx.request.get(
          `${base}/api/orders?status=awaiting_payment&size=48`
        )
      ).json()
    ).items
    let target = null
    for (const o of list) {
      const d = await (
        await ctx.request.get(`${base}/api/orders/${o.id}`)
      ).json()
      if (d.actions.includes("cancel")) {
        target = d
        break
      }
    }
    if (!target) throw new Error("바로 취소할 수 있는 주문이 없음")
    await openPage(page, `${base}/my/orders/${target.id}`, {
      waitUntil: "load",
    })
    await press(page.locator("[data-command=irreversible]").first())
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    const text = (await dialog.innerText()).replace(/\s+/g, " ")
    const want = `${eul(`주문 ${target.number}`)} 취소합니다`
    if (!text.includes(want))
      failures.push(`바로 취소 확인 「${text.slice(0, 80)}」(기대 「${want}」)`)
    await ctx.close()
  })

  await section("주문서 가격 바뀜 — 원으로", async () => {
    const { ctx, page } = await open("acc-hanbit")
    const post = (p, data) => ctx.request.post(base + p, { data })
    const cart = await (await ctx.request.get(`${base}/api/cart`)).json()
    for (const l of cart.lines)
      await post(`/api/cart/lines/${l.product.id}/remove`)
    await post("/api/cart/lines", {
      lines: [{ productId: "bx-0101", quantity: 2 }],
    })
    await openPage(page, `${base}/checkout`, { waitUntil: "load" })
    await page
      .locator("[data-slot=place-order]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await post("/api/review/staff/prices", {
      productId: "bx-0101",
      accountId: "acc-hanbit",
      contractPrice: 23450,
    })
    await press(page.locator("[data-slot=agree]"))
    await press(page.locator("[data-slot=place-order]"))
    const alert = page.locator("[data-slot=price-changed]")
    await alert.waitFor({ timeout: 8000 })
    const text = (await alert.innerText()).replace(/\s+/g, " ")
    const m = text.match(/→ ([\d,]+원)(\S*) 바뀌었습니다/)
    if (!m || m[2] !== "으로")
      failures.push(
        `가격 바뀜 「${text.slice(0, 80)}」(기대 「…원으로 바뀌었습니다」)`
      )
    await ctx.close()
  })

  await section("로그인 · 가입 화면 — 회사 이름 뒤 조사", async () => {
    const { ctx, page } = await open("acc-hanbit")
    const me = await (await ctx.request.get(`${base}/api/me`)).json()
    const want = `${ro(me.company.name)} 로그인했습니다`
    for (const path of ["/login", "/signup"]) {
      await openPage(page, `${base}${path}`, { waitUntil: "load" })
      const t = (await page.locator("[data-slot=already]").innerText()).trim()
      if (t.includes("(으)로") || !t.includes(want))
        failures.push(`${path} 「${t}」(기대 「${want}」)`)
    }
    await ctx.close()
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "조사 — 반품 · 취소 요청 창 · 바로 취소 확인 · 가격 바뀜 · 로그인 · 가입 화면"
}
