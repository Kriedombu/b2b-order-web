// 동작 시험 — 계약 1.10.0 장바구니 · 주문서(D21 · R05 · R09 · R07). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1. 장바구니 줄 알림 qty_rule — 담은 뒤 MOQ · 주문 단위가 바뀐 줄에 「최소 ○묶음 · ○묶음 단위」 알림 · 수량 안내 · 주문서 작성 막힘 → 수량을 맞추면 풀림
// 2. 주문서 줄 알림 — 같은 줄이 주문서에서도 「수량이 주문 기준에 맞지 않아요」 · 주문하기 막힘
// 3. 약관 동의 필수(R07) — 이용약관 · 개인정보 처리방침 칸 둘(지금 판 · 각각 보기 링크) · 하나라도 빠지면 화면이 막고 요청을 보내지 않음 ·
//    둘 다 동의하면 주문됨(요청 본문에 두 판) · 서버 409 AGREEMENT_REQUIRED는 글로(문구 원본)
// 4. 검토 도구 「상품 주문 단위」 — 알림 없는 첫 줄의 최소 · 주문 단위를 지금 수량 + 1로 → 그 줄 qty_rule
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"

export const name = "1.10.0 장바구니 · 주문서(qty_rule · 약관 동의)"

const H = "acc-hanbit"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (!(await logIn(ctx, base, H)))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  const get = async (p) => (await ctx.request.get(base + p)).json()
  const post = (p, data) =>
    ctx.request.post(base + p, {
      data,
      headers: { "idempotency-key": crypto.randomUUID() },
    })
  const staff = (p, data) =>
    ctx.request.post(`${base}/api/review/${p}`, { data })
  const emptyCart = async () => {
    for (const l of (await get("/api/cart")).lines)
      await post(`/api/cart/lines/${l.product.id}/remove`)
  }

  await section("1 장바구니 줄 알림 qty_rule", async () => {
    await emptyCart()
    await post("/api/cart/lines", {
      lines: [
        { productId: "bx-0101", quantity: 2 },
        { productId: "tp-0305", quantity: 1 },
      ],
    })
    await staff("staff/products", { productId: "tp-0305", moq: 2, step: 2 })
    await openPage(page, `${base}/cart`, { waitUntil: "load" })
    const line = page.locator("[data-line=tp-0305]")
    const n = (await line.getAttribute("data-notice")) ?? ""
    if (n !== "qty_rule") failures.push(`줄 data-notice ${n}(기대 qty_rule)`)
    const text = (await line.locator("[data-slot=line-notice]").count())
      ? await line.locator("[data-slot=line-notice]").innerText()
      : ""
    if (
      !/주문 기준/.test(text) ||
      !/최소 2묶음/.test(text) ||
      !/2묶음 단위/.test(text)
    )
      failures.push(`줄 알림 글 「${text}」(최소 2묶음 · 2묶음 단위)`)
    const alert = page.locator("[data-slot=qty-rule-alert]")
    if (!(await alert.count()))
      failures.push("수량을 바꿔야 하는 줄 안내(qty-rule-alert) 없음")
    const toCheckout = page.locator("[data-slot=to-checkout]")
    if ((await toCheckout.getAttribute("href")) !== null)
      failures.push("주문서 작성이 막히지 않음")
    // 2. 주문서에서도 같은 줄 알림
    await openPage(page, `${base}/checkout`, { waitUntil: "load" })
    const note = page.locator("[data-line=tp-0305] [data-slot=line-note]")
    const nt = (await note.count()) ? await note.innerText() : ""
    if (!/주문 기준/.test(nt))
      failures.push(
        `주문서 줄 알림 「${nt}」(수량이 주문 기준에 맞지 않습니다)`
      )
    // 수량을 맞추면 풀린다
    await post("/api/cart/lines/tp-0305/quantity", { quantity: 2 })
    await openPage(page, `${base}/cart`, { waitUntil: "load" })
    const after = await page
      .locator("[data-line=tp-0305]")
      .getAttribute("data-notice")
    if (after !== "none") failures.push(`수량을 맞춘 뒤 알림 ${after}`)
    if (
      (await page.locator("[data-slot=to-checkout]").getAttribute("href")) ===
      null
    )
      failures.push("수량을 맞춘 뒤에도 주문서 작성이 막힘")
    await staff("staff/products", { productId: "tp-0305", moq: 1, step: 1 })
  })

  await section("3 약관 동의 필수(R07)", async () => {
    await emptyCart()
    await post("/api/cart/lines", {
      lines: [{ productId: "bx-0101", quantity: 2 }],
    })
    await openPage(page, `${base}/checkout`, { waitUntil: "load" })
    // 동의 묶음(agreements) — 「모두 동의」(data-slot=agree — 옛 흐름 모듈이 누르는 칸) + 이용약관 · 개인정보 처리방침 칸 하나씩
    const agree = page.locator("[data-slot=agreements]")
    const termsBox = agree.getByRole("checkbox", { name: /이용약관/ })
    const privacyBox = agree.getByRole("checkbox", {
      name: /개인정보 처리방침/,
    })
    if ((await termsBox.count()) !== 1 || (await privacyBox.count()) !== 1) {
      failures.push(
        `동의 칸 — 이용약관 ${await termsBox.count()} · 개인정보 처리방침 ${await privacyBox.count()}(각각 하나)`
      )
      return
    }
    // HeroUI 체크박스의 진짜 input은 감춰져 있다 — 칸(글)을 누른다
    const terms = agree.locator("[data-slot=agree-terms]")
    const privacy = agree.locator("[data-slot=agree-privacy]")
    for (const [label, href] of [
      ["이용약관", "/terms"],
      ["개인정보 처리방침", "/privacy"],
    ])
      if (!(await agree.locator(`a[href="${href}"]`).count()))
        failures.push(`${label} 보기 링크 없음`)
    let sent = 0
    page.on("request", (r) => {
      if (r.method() === "POST" && new URL(r.url()).pathname === "/api/orders")
        sent++
    })
    const submit = page.locator("[data-slot=place-order]")
    // 이용약관만 → 막힘(요청 없음)
    await press(terms)
    await press(submit)
    await page.waitForTimeout(400)
    const err = page.locator("[data-slot=agree-error]")
    if (!(await err.count()) || !/동의/.test(await err.innerText()))
      failures.push("하나만 동의했는데 안내가 없음")
    if (sent) failures.push(`하나만 동의했는데 주문 요청 ${sent}번`)
    // 서버 409 AGREEMENT_REQUIRED는 글로 — 응답을 바꿔 본다
    await press(privacy)
    await page.route("**/api/orders", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({
            status: 409,
            contentType: "application/problem+json",
            body: JSON.stringify({
              type: "/problems/order-rejected",
              title: "필수 약관에 동의해 주십시오",
              status: 409,
              code: "AGREEMENT_REQUIRED",
              detail:
                "이용약관과 개인정보 처리방침에 모두 동의해야 주문할 수 있습니다. 약관이 바뀌었으면 새 판을 확인한 뒤 다시 동의해 주십시오.",
            }),
          })
        : route.continue()
    )
    await press(submit)
    const outcome = page.getByText("필수 약관에 동의해 주십시오").first()
    await outcome.waitFor({ timeout: 8000 }).catch(() => {})
    if (!(await outcome.count()))
      failures.push("서버 409 AGREEMENT_REQUIRED 글 없음")
    await page.unroute("**/api/orders")
    // 둘 다 동의 → 주문(요청 본문에 두 판)
    let body = null
    page.on("request", (r) => {
      if (r.method() === "POST" && new URL(r.url()).pathname === "/api/orders")
        body = r.postDataJSON()
    })
    if (!(await termsBox.isChecked())) await press(terms)
    if (!(await privacyBox.isChecked())) await press(privacy)
    await press(submit)
    const went = await page
      .waitForURL(/\/orders\/[^/]+\/complete/, { timeout: 10000 })
      .then(() => true)
      .catch(() => false)
    const docs = (body?.agreements ?? [])
      .map((a) => a.doc)
      .sort()
      .join(",")
    if (docs !== "privacy,terms")
      failures.push(`보낸 동의 ${docs}(privacy,terms)`)
    if (!went) failures.push("둘 다 동의했는데 주문 완료로 가지 않음")
  })

  // 4. 검토 도구(W1 방식 — 목에서 보이게): 장바구니 아래 「상품 주문 단위」 단추가 알림 없는 첫 줄을 qty_rule로 만든다
  //    (목 데이터 한빛 장바구니에는 그 줄이 없다 — 판정 표 합계 · 주문 줄이 기대어 · scripts/check-fixtures.mjs)
  await section("4 검토 도구 — 주문 단위 바꾸기", async () => {
    await emptyCart()
    await post("/api/cart/lines", {
      lines: [{ productId: "bx-0103", quantity: 4 }],
    })
    await openPage(page, `${base}/cart`, { waitUntil: "load" })
    const tool = page
      .locator("[data-slot=staff-actions]")
      .getByRole("button", { name: /최소 · 주문 단위를 5묶음으로/ })
    if (!(await tool.count())) {
      failures.push("4: 검토 도구 단추 없음")
      return
    }
    await press(tool.first())
    const line = page.locator("[data-line=bx-0103]")
    await line
      .and(page.locator("[data-notice=qty_rule]"))
      .waitFor({ timeout: 10000 })
      .catch(() => {})
    const n = await line.getAttribute("data-notice")
    if (n !== "qty_rule") failures.push(`4: 줄 data-notice ${n}(기대 qty_rule)`)
  })

  await ctx.close()
  if (failures.length) throw new Error(failures.join(" / "))
  return "1.10.0 장바구니 qty_rule · 주문서 약관 동의"
}
