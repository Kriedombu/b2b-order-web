// 토스 결제창 쪽 화면 시험(W8 개선 X-4 — R39 · 단골-14 · R32) — 일반 빌드 + 목(백엔드 없음) + 가짜 토스 SDK(page.route — 외부에 기대지 않는다)
// 검토 모드는 목 결제 창이라 components/checkout/toss-pay-window.tsx를 그리지 않는다 — 그래서 흐름 모듈(scripts/flow)이 아니라 따로 둔다(게이트 밖).
//   R39 SDK를 못 불러오면 「새로고침」 단추(누르면 쪽을 다시 불러온다)
//   단골-14 사람이 결제창을 닫으면(SDK가 code USER_CANCEL로 거절 — 토스 문서 sdk/v2/error-codes) 토스 문구 대신
//          「결제창을 닫았어요. 주문 <번호>은/는 결제 대기로 남아 있어요 · ○월 ○일 (요일) 24:00까지 …」 + 「결제창 다시 열기」
//   R32 뒤로 가기로 다시 들어오면(navigation type back_forward) 결제창을 저절로 다시 띄우지 않는다 — 「결제창 다시 열기」만
//        (재현: 결제창을 띄운 쪽 → 다른 쪽 → 뒤로. 엔진이 쪽을 bfcache에서 되살리면 효과가 다시 돌지 않아 원래부터 안 띄운다 — 그 엔진은 「재현 안 됨」)
// 사용: `NEXT_PUBLIC_REVIEW=0 NEXT_PUBLIC_TOSS_CLIENT_KEY=test_ck_flow_fake pnpm exec next build` 뒤 `node scripts/check-toss-window.mjs`
//       (ENGINES=chromium,webkit,firefox 기본) — 끝나면 게이트용 빌드(pnpm build:review · pnpm build)를 다시 한다
import * as playwright from "playwright"

import { startServer } from "./lib/server.mjs"
import { ko } from "../lib/copy/ko.ts"

const ENGINES = (process.env.ENGINES ?? "chromium,webkit,firefox")
  .split(",")
  .map((e) => e.trim())
  .filter(Boolean)
const SDK = "https://js.tosspayments.com/**"
// 가짜 SDK — requestPayment 부른 수를 sessionStorage에 센다(같은 탭의 쪽 이동에도 남는다). mode: cancel(USER_CANCEL로 거절) · hang(끝나지 않음)
const fake = (mode) => `
window.TossPayments = Object.assign(function () {
  return { payment: function () { return { requestPayment: function () {
    sessionStorage.setItem("tossCalls", String(Number(sessionStorage.getItem("tossCalls") || 0) + 1))
    ${mode === "cancel" ? 'return Promise.reject(Object.assign(new Error("취소되었습니다."), { code: "USER_CANCEL" }))' : "return new Promise(function () {})"}
  } } } }
}, { ANONYMOUS: "ANONYMOUS" })`

const has = (w) => {
  const last = w.slice(-1)
  if (/\d/.test(last)) return "013678".includes(last)
  const c = last.charCodeAt(0) - 0xac00
  return c >= 0 && c <= 11171 && c % 28 !== 0
}
const dayOf = (iso) =>
  new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
  }).format(new Date(Date.parse(iso) - 1))

const server = await startServer("TOSS_WINDOW_PORT")
const base = server.base
const failures = []
const lines = []
try {
  const review = await fetch(`${base}/api/review/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ userId: "acc-hanbit" }),
  })
  if (review.status !== 404)
    throw new Error("검토 빌드다 — 일반 빌드(NEXT_PUBLIC_REVIEW=0) 뒤에 돈다")
  for (const engine of ENGINES) {
    const browser = await playwright[engine].launch()
    const notes = []
    const fail = (m) => failures.push(`[${engine}] ${m}`)
    try {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 900 },
        locale: "ko-KR",
      })
      const login = await ctx.request.post(`${base}/api/auth/login`, {
        data: { email: "hanbit@example.com", password: "test1234" },
        headers: { "idempotency-key": crypto.randomUUID() },
      })
      if (login.status() !== 200) throw new Error(`로그인 ${login.status()}`)
      const get = async (p) => (await ctx.request.get(base + p)).json()
      let order = null
      for (const o of (await get("/api/orders?size=48")).items) {
        const d = await get(`/api/orders/${o.id}`)
        if (d.payment.method === "card" && d.actions.includes("pay_card")) {
          order = d
          break
        }
      }
      if (!order) throw new Error("카드 결제 대기 주문이 없음")
      const payUrl = `${base}/checkout/pay/${order.id}`

      // R39 — SDK를 못 불러옴
      {
        const page = await ctx.newPage()
        await page.route(SDK, (r) => r.abort())
        await page.goto(payUrl, { waitUntil: "load" })
        const btn = page.locator("[data-slot=toss-reload]")
        const seen = await btn
          .waitFor({ timeout: 10000 })
          .then(() => true)
          .catch(() => false)
        if (!seen) {
          const main = (await page.locator("main").innerText()).replace(
            /\s+/g,
            " "
          )
          if (main.includes("결제 설정이 비어"))
            throw new Error(
              "클라이언트 키 없이 빌드됨 — NEXT_PUBLIC_TOSS_CLIENT_KEY를 주고 빌드"
            )
          fail(
            `R39 SDK 못 불러옴 — 「새로고침」 단추 없음(「${main.slice(0, 100)}」)`
          )
        } else {
          const name = (await btn.innerText()).trim()
          if (!name.includes(ko.componentsCheckoutTossPayWindow.saerogochim))
            fail(`R39 단추 이름 「${name}」`)
          const reloaded = page
            .waitForEvent("load", { timeout: 10000 })
            .then(() => true)
            .catch(() => false)
          await btn.click()
          if (!(await reloaded))
            fail("R39 「새로고침」을 눌러도 쪽을 다시 불러오지 않음")
        }
        await page.close()
      }

      // 단골-14 — 사람이 결제창을 닫음
      {
        const page = await ctx.newPage()
        await page.route(SDK, (r) =>
          r.fulfill({
            status: 200,
            contentType: "application/javascript",
            body: fake("cancel"),
          })
        )
        await page.goto(payUrl, { waitUntil: "load" })
        await page
          .locator("[data-slot=toss-reopen]")
          .waitFor({ timeout: 10000 })
          .catch(() => {})
        const t = (
          await page.locator("[data-slot=toss-pay]").innerText()
        ).replace(/\s+/g, " ")
        const head = `주문 ${order.number}${has(order.number) ? "은" : "는"} 결제 대기로 남아 있습니다`
        const day = order.payment.deadline
          ? dayOf(order.payment.deadline)
          : null
        if (
          !t.includes(ko.appCheckoutPayIdFailPage.gyeoljechangeul) ||
          !t.includes(head)
        )
          fail(
            `단골-14 닫음 문구 「${t.slice(0, 140)}」(기대 「결제창을 닫았습니다. ${head}」)`
          )
        if (day && (!t.includes(day) || !t.includes("24:00까지")))
          fail(
            `단골-14 기한 「${t.slice(0, 160)}」(기대 「${day} … 24:00까지」)`
          )
        if (t.includes("취소되었습니다"))
          fail("단골-14 토스 문구 「취소되었습니다」가 그대로")
        await page.close()
      }

      // R32 — 뒤로 가기로 다시 들어옴
      {
        const page = await ctx.newPage()
        await page.route(SDK, (r) =>
          r.fulfill({
            status: 200,
            contentType: "application/javascript",
            body: fake("hang"),
          })
        )
        await page.goto(payUrl, { waitUntil: "load" })
        await page.waitForFunction(
          () => sessionStorage.getItem("tossCalls") === "1",
          null,
          { timeout: 10000 }
        )
        await page.goto(`${base}/orders/${order.id}/complete`, {
          waitUntil: "load",
        })
        await page.goBack({ waitUntil: "load" })
        await page.waitForTimeout(2500)
        const n = await page.evaluate(() =>
          Number(sessionStorage.getItem("tossCalls") || 0)
        )
        const nav = await page.evaluate(
          () => performance.getEntriesByType("navigation")[0]?.type ?? "?"
        )
        const reopen = await page
          .locator("[data-slot=toss-reopen]")
          .isVisible()
          .catch(() => false)
        if (n > 1)
          fail(
            `R32 뒤로 가기(${nav})로 들어오니 결제창을 다시 띄움(부른 수 ${n})`
          )
        else if (nav !== "back_forward")
          notes.push(`R32 재현 안 됨(이 엔진은 쪽을 ${nav}로 되살림)`)
        else if (!reopen)
          fail("R32 뒤로 가기로 들어왔는데 「결제창 다시 열기」 단추 없음")
        await page.close()
      }
      await ctx.close()
    } catch (e) {
      fail(`실행 오류: ${e.message.split("\n")[0]}`)
    } finally {
      await browser.close()
    }
    lines.push(`${engine}${notes.length ? ` — ${notes.join(" · ")}` : ""}`)
  }
} catch (e) {
  failures.push(`실행 오류: ${e.message.split("\n")[0]}`)
} finally {
  server.stop()
}

if (failures.length) {
  console.error(
    `토스 결제창 쪽 시험 실패 ${failures.length}건\n${lines.join("\n")}\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `토스 결제창 쪽 시험 통과 — R39 · 단골-14 · R32\n${lines.join("\n")}`
)
