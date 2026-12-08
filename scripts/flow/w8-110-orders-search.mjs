// 동작 시험 — 계약 1.10.0 주문 내역 찾기(단골-06 · listOrders q). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// /my/orders에 찾기 칸(role=search 「주문 찾기」) — 품목 이름 · 품번 · 주문번호로 찾고 주소에 q가 남는다 · 상태 링크를 눌러도 q가 남는다 ·
// 맞는 주문이 없으면 「찾는 주문이 없어요」 + 「검색어 지우기」(누르면 q 없는 주소) · 폭 360 · 1280
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "1.10.0 주문 내역 찾기(q)"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  for (const width of [360, 1280]) {
    await section(`폭 ${width}`, async () => {
      const ctx = await browser.newContext({
        viewport: { width, height: 900 },
        locale: "ko-KR",
      })
      if (!(await logIn(ctx, base, "acc-hanbit")))
        throw new Error("시험 로그인이 404 — 검토 빌드인가")
      const page = await ctx.newPage()
      const or04 = await (
        await ctx.request.get(`${base}/api/orders/or-04`)
      ).json()
      await openPage(page, `${base}/my/orders`, { waitUntil: "load" })
      // 좁은 폭은 「찾기 · 기간」 접힘 안(단골-19 — 첫 주문이 첫 화면에) — 펼친다
      const fold = page.locator("main summary", {
        hasText: ko.appMyOrdersPage.chatgi,
      })
      if (await fold.isVisible()) await press(fold)
      const form = page.getByRole("search", {
        name: ko.appMyOrdersPage.jumunChatgi,
      })
      if (!(await form.count())) {
        failures.push(`${width}: 찾기 칸(role=search 「주문 찾기」) 없음`)
        await ctx.close()
        return
      }
      const box = form.getByRole("searchbox")
      // 품목 이름
      await box.fill("에어캡 롤 0.2")
      await box.press("Enter")
      await page.waitForURL(
        (u) => u.searchParams.get("q") === "에어캡 롤 0.2",
        {
          timeout: 8000,
        }
      )
      const table = page.locator("main")
      if (!(await table.getByText(or04.number, { exact: true }).count()))
        failures.push(
          `${width}: 품목 이름으로 찾았는데 주문 ${or04.number}이 없음`
        )
      // 상태 링크를 눌러도 q가 남는다
      const href = await page
        .getByRole("navigation", { name: ko.appMyOrdersPage.jumunSangtae })
        .getByRole("link")
        .nth(1)
        .getAttribute("href")
      if (!href || !new URL(href, base).searchParams.get("q"))
        failures.push(`${width}: 상태 링크에 q가 없음(${href})`)
      // 품번(하이픈 · 대소문자 없이)
      await openPage(page, `${base}/my/orders?q=cs0401`, { waitUntil: "load" })
      if (!(await table.getByText(or04.number, { exact: true }).count()))
        failures.push(
          `${width}: 품번 cs0401로 찾았는데 주문 ${or04.number}이 없음`
        )
      if ((await form.getByRole("searchbox").inputValue()) !== "cs0401")
        failures.push(`${width}: 찾기 칸에 주소의 q가 남지 않음`)
      // 없음 → 안내 + 검색어 지우기
      await openPage(
        page,
        `${base}/my/orders?q=${encodeURIComponent("없는품목이름")}`,
        { waitUntil: "load" }
      )
      if (
        !(await page
          .getByText(ko.appMyOrdersPage.chatneunJumuniEopseupnida)
          .count())
      )
        failures.push(`${width}: 빈 결과 안내 「찾는 주문이 없습니다」 없음`)
      const clear = page.getByRole("link", {
        name: ko.appMyOrdersPage.geomsaekeoJiugi,
      })
      if (!(await clear.count()))
        failures.push(`${width}: 「검색어 지우기」 링크 없음`)
      else {
        await press(clear)
        await page.waitForURL((u) => !u.searchParams.has("q"), {
          timeout: 8000,
        })
        if (!(await table.getByText(or04.number, { exact: true }).count()))
          failures.push(`${width}: 검색어를 지운 뒤 목록이 돌아오지 않음`)
      }
      await ctx.close()
    })
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return "1.10.0 주문 내역 찾기(품목 이름 · 품번 · 빈 결과 — 360 · 1280)"
}
