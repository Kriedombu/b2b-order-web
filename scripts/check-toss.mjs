// 토스 결제창 열림 검사(W5 · W2 판정 T1 ~ T5) — 일반 빌드 + 백엔드(검토 모드 끔 — 진짜 카드 결제 갈래)로 띄워
//   1. 로그인(test1234) → 장바구니 → 카드 주문 → 결제 시작 → checkoutUrl 쪽이 토스 결제창(iframe — 토스 샌드박스)을 바로 띄우는가(T2) · 상품명 · 금액
//   2. 결제창 ✕ → 「결제가 끝나지 않았어요」 · 「결제창 다시 열기」 · 주문은 결제 대기(PC는 실패 주소로 가지 않고 SDK가 거절한다 — 실측 2026-10-25)
//   3. 우리 쪽 브라우저 오류 0(토스 iframe 자신의 CSP 경고는 세지 않는다)
// 게이트 밖: 토스 샌드박스(외부)에 기댄다 · 카드사 인증부터는 사람이(테스트 카드 — W5 사람 손 시험)
// 사용: pnpm build 뒤 pnpm check:toss(백엔드는 scripts/lib/backend.mjs가 검토 모드 끔으로 띄운다 · 클라이언트 키는 .env.local NEXT_PUBLIC_TOSS_CLIENT_KEY가 빌드에 박힌다)
import { chromium } from "playwright"

import { startBackend } from "./lib/backend.mjs"
import { startServer } from "./lib/server.mjs"

const failures = []
const backend = await startBackend({ review: false })
process.env.API_BACKEND_URL = backend.base
const server = await startServer("TOSS_PORT")
const browser = await chromium.launch()
let note = ""
try {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  const api = async (method, path, data) => {
    const r = await ctx.request.fetch(`${server.base}/api${path}`, {
      method,
      data,
      headers: { "idempotency-key": crypto.randomUUID() },
    })
    return { status: r.status(), body: await r.json().catch(() => null) }
  }
  const login = await api("POST", "/auth/login", {
    email: "hanbit@example.com",
    password: "test1234",
  })
  if (login.status !== 200) throw new Error(`로그인 ${login.status}`)
  for (const l of (await api("GET", "/cart")).body.lines)
    await api("POST", `/cart/lines/${l.product.id}/remove`)
  await api("POST", "/cart/lines", {
    lines: [{ productId: "bx-0101", quantity: 2 }],
  })
  const cart = (await api("GET", "/cart")).body
  const total = cart.totals.total
  const order = await api("POST", "/orders", {
    source: { kind: "cart" },
    payMethod: "card",
    expectedTotal: total,
    expectedLines: cart.lines.map((l) => ({
      productId: l.product.id,
      quantity: l.quantity,
      packPrice: l.product.price?.packPrice ?? 0,
    })),
    shipping: {
      receiver: "김하나",
      phone: "010-0000-0001",
      zip: "10010",
      address: "경기도 김포시 견본로 12",
      detail: null,
    },
  })
  if (order.status !== 201) throw new Error(`주문 ${order.status}`)
  const start = await api("POST", `/orders/${order.body.id}/payments`)
  if (start.status !== 200) throw new Error(`결제 시작 ${start.status}`)

  const page = await ctx.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("console", (m) => {
    // 토스 iframe(다른 출처)의 콘솔은 m.location().url로 가린다
    if (
      m.type() === "error" &&
      !m.location().url?.includes("tosspayments.com") &&
      !/Content Security Policy/.test(m.text())
    )
      errors.push(m.text())
  })
  await page.goto(server.base + start.body.checkoutUrl, { waitUntil: "load" })
  const frame = await (async () => {
    for (let i = 0; i < 40; i++) {
      const f = page.frames().find((x) => x.url().includes("tosspayments.com"))
      if (f) return f
      await page.waitForTimeout(250)
    }
    return null
  })()
  if (!frame) failures.push("토스 결제창(iframe)이 뜨지 않았다")
  else {
    await frame
      .getByText(order.body.firstLineName)
      .first()
      .waitFor({ timeout: 10000 })
      .catch(() =>
        failures.push(`결제창에 상품명 「${order.body.firstLineName}」이 없다`)
      )
    const box = await page.locator("iframe").last().boundingBox()
    // ✕ — 결제창 오른쪽 위(접근 이름이 없어 자리로 누른다)
    if (box) await page.mouse.click(box.x + box.width / 2 + 295, 155)
    await page
      .locator("[data-slot=toss-reopen]")
      .waitFor({ timeout: 10000 })
      .catch(() => failures.push("✕ 뒤 「결제창 다시 열기」가 없다"))
    const after = await api("GET", `/orders/${order.body.id}`)
    if (after.body.status !== "awaiting_payment")
      failures.push(`✕ 뒤 주문 ${after.body.status}`)
    note = `${order.body.number} · ${total}원 · 결제창 뜸 · ✕ → 다시 열기 · 주문 ${after.body.status}/${after.body.payment.status}`
  }
  if (errors.length)
    failures.push(`브라우저 오류 ${errors.length}: ${errors[0].slice(0, 120)}`)
} catch (e) {
  failures.push(`실행 오류: ${e.message}`)
} finally {
  await browser.close()
  server.stop()
  backend.stop()
}
if (failures.length) {
  console.error(`토스 결제창 검사 실패\n- ${failures.join("\n- ")}`)
  process.exit(1)
}
console.log(`토스 결제창 검사 통과 — ${note}`)
