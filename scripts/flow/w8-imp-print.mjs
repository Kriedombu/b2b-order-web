// 동작 시험 — W8 개선 묶음 X-7 인쇄 · 거래 명세서(처음-17 · ⑩ 무통장). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 처음-17 인쇄할 때만 보이는 칸(data-slot=print-parties)에 공급자(lib/site.ts business 상호)와 받는 회사(me.company 이름) — 화면에서는 숨음 ·
//         내부 문구 · 메모는 인쇄에서 숨김(주문: 배송 메모 · 진행 이력 · 「단가는 주문한 때 고정된 값」 / 견적: 요청 메모 · 상태 안내)
// ⑩ 무통장 주문 상세의 인쇄 단추는 「거래 명세서 인쇄」(카드 주문은 「주문서 인쇄」 그대로 — 카드 영수증 링크는 계약 1.10.0 뒤)
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W8 개선 X-7 인쇄 · 거래 명세서"

const SUPPLIER = "대런패키징(가상 회사)"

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
  if (!(await logIn(ctx, base, "acc-hanbit")))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  const get = async (p) => (await ctx.request.get(base + p)).json()
  const me = await get("/api/me")
  const visible = (loc) =>
    loc
      .first()
      .isVisible()
      .catch(() => false)

  // 화면 · 인쇄에서 같은 칸을 잰다
  const check = async (label, path, hiddenTexts) => {
    await page.emulateMedia({ media: "screen" })
    await openPage(page, base + path, { waitUntil: "load" })
    const parties = page.locator("[data-slot=print-parties]")
    if (await visible(parties)) failures.push(`${label} 화면에 인쇄 칸이 보임`)
    for (const t of hiddenTexts)
      if (!(await visible(page.getByText(t, { exact: false }))))
        failures.push(`${label} 화면에 「${t}」 없음(시험 전제)`)
    await page.emulateMedia({ media: "print" })
    if (!(await visible(parties))) {
      failures.push(`${label} 인쇄에 공급자 · 받는 회사 칸 없음`)
    } else {
      const t = (await parties.innerText()).replace(/\s+/g, " ")
      if (!t.includes(SUPPLIER))
        failures.push(`${label} 인쇄 칸에 공급자 「${SUPPLIER}」 없음`)
      if (!t.includes(me.company.name))
        failures.push(
          `${label} 인쇄 칸에 받는 회사 「${me.company.name}」 없음`
        )
    }
    for (const t of hiddenTexts)
      if (await visible(page.getByText(t, { exact: false })))
        failures.push(`${label} 인쇄에 「${t}」가 보임`)
    await page.emulateMedia({ media: "screen" })
  }

  await section("⑩ · 처음-17 무통장 주문 상세", async () => {
    const o = (await get("/api/orders?size=48")).items.find(
      (x) => x.payment.method === "transfer"
    )
    const d = await get(`/api/orders/${o.id}`)
    await openPage(page, `${base}/my/orders/${o.id}`, { waitUntil: "load" })
    const label = (await page.locator("[data-slot=print]").innerText()).trim()
    if (label !== "거래 명세서 인쇄")
      failures.push(
        `무통장 주문 인쇄 단추 「${label}」(기대 「거래 명세서 인쇄」)`
      )
    // 메모가 있는 무통장 주문으로 숨김을 잰다
    let withMemo = null
    for (const x of (await get("/api/orders?size=48")).items) {
      const dd = await get(`/api/orders/${x.id}`)
      if (dd.memo && dd.payment.method === "transfer") {
        withMemo = dd
        break
      }
    }
    void d
    if (!withMemo) throw new Error("메모가 있는 무통장 주문이 없음")
    await check("주문 상세", `/my/orders/${withMemo.id}`, [
      withMemo.memo,
      ko.appMyOrdersIdPage.jinhaengIryeok,
      "단가는 주문한 때 고정된 값",
    ])
  })

  await section("카드 주문 인쇄 단추 그대로", async () => {
    const o = (await get("/api/orders?size=48")).items.find(
      (x) => x.payment.method === "card"
    )
    await openPage(page, `${base}/my/orders/${o.id}`, { waitUntil: "load" })
    const label = (await page.locator("[data-slot=print]").innerText()).trim()
    if (label !== "주문서 인쇄")
      failures.push(`카드 주문 인쇄 단추 「${label}」(기대 「주문서 인쇄」)`)
  })

  await section("처음-17 견적서", async () => {
    let q = null
    for (const x of (await get("/api/quotes?size=48")).items) {
      const d = await get(`/api/quotes/${x.id}`)
      if (d.totals && d.memo) {
        q = d
        break
      }
    }
    if (!q) throw new Error("견적서가 온 · 메모가 있는 견적이 없음")
    await check("견적 상세", `/my/quotes/${q.id}`, [
      q.memo,
      ko.appMyQuotesIdPage.yocheongMemo,
    ])
  })

  await ctx.close()
  if (failures.length) throw new Error(failures.join(" / "))
  return "인쇄 — 공급자 · 받는 회사 칸 · 내부 문구 숨김 · 거래 명세서 인쇄 단추"
}
