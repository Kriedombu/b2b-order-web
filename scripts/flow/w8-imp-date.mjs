// 동작 시험 — W8 개선 다-15 · 마-08 · N-11 날짜에 연도(W8 개선 목록 — 해가 바뀌면 지난 주문을 가를 수 없다). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 주문 내역 · 주문 완료(입금 기한) · 문의 내역 · 공지 — 날짜가 「2026년 11월 7일 (토)」 꼴(components/order/format.ts 한 곳)
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"

export const name = "W8 개선 다-15 날짜에 연도"

const YEAR_DAY = /\d{4}년 \d{1,2}월 \d{1,2}일 \([월화수목금토일]\)/

export async function run({ browser, base }) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (!(await logIn(ctx, base, "acc-hanbit")))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  const bad = []
  for (const [path, where] of [
    ["/my/orders", "main table tbody tr"],
    ["/orders/or-01/complete", "[data-slot=deposit-deadline]"],
    ["/my/inquiries", "main"],
    ["/notices", "main [data-slot=notices]"],
  ]) {
    await openPage(page, `${base}${path}`, { waitUntil: "load" })
    const t = await page.locator(where).first().innerText()
    if (!YEAR_DAY.test(t))
      bad.push(`${path} 「${t.replace(/\s+/g, " ").slice(0, 60)}」`)
  }
  await ctx.close()
  if (bad.length) throw new Error(`연도 없음: ${bad.join(" · ")}`)
  return "주문 내역 · 입금 기한 · 문의 · 공지 날짜에 연도"
}
