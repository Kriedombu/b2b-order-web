// 동작 시험 — 상태 표시(칩) 한 줄(W2 판정 2회차 4번). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 768에서 주문 내역 · 견적 내역 표의 상태 열이 좁아 「결제 대기」 · 「취소 요청」 · 「주문으로 전환됨」이 두 줄로 꺾였다(높이 20 → 40px 실측)
// 1. 상태 칩이 있는 화면 × 360 · 768 · 1024 · 1280 — 보이는 칩마다 높이가 한 줄(24px 이하) · white-space nowrap(지금 화면에 좁은 칸이 없어도 꺾이지 않게)
// 2. 주문 내역 · 견적 내역은 1024부터 표 · 그 아래는 줄 목록(표가 768 폭에 7 · 6칸을 욱여넣지 않는다)
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"

export const name = "상태 칩 한 줄(W2 고치기)"

const PATHS = [
  "/my/orders",
  "/my/quotes",
  "/my/payments",
  "/my/inquiries",
  "/my/orders/or-06",
  "/my/quotes/qt-02",
]

export async function run({ browser, base }) {
  const tall = []
  const tables = []
  for (const width of [360, 768, 1024, 1280]) {
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "ko-KR",
    })
    if (!(await logIn(ctx, base, "acc-hanbit")))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    const page = await ctx.newPage()
    for (const path of PATHS) {
      await openPage(page, base + path, { waitUntil: "load" })
      const heights = await page
        .locator("main .chip")
        .evaluateAll((els) =>
          els
            .filter((e) => e.offsetParent !== null)
            .map((e) => [
              e.textContent.trim(),
              e.getBoundingClientRect().height,
              getComputedStyle(e).whiteSpace,
            ])
        )
      for (const [text, h, ws] of heights)
        if (h > 24 || ws !== "nowrap")
          tall.push(`${path} ${width}px 「${text}」 ${h}px ${ws}`)
      if (path === "/my/orders" || path === "/my/quotes") {
        const table = await page
          .locator("main table")
          .filter({ visible: true })
          .count()
        if (table !== (width >= 1024 ? 1 : 0))
          tables.push(`${path} ${width}px 표 ${table}`)
      }
    }
    await ctx.close()
  }
  const failures = []
  if (tall.length) failures.push(`두 줄 칩: ${tall.slice(0, 6).join(" · ")}`)
  if (tables.length) failures.push(`표 기준 폭: ${tables.join(" · ")}`)
  if (failures.length) throw new Error(failures.join(" / "))
  return "상태 칩 한 줄(6화면 × 360 · 768 · 1024 · 1280) · 주문 · 견적 내역 표는 1024부터"
}
