// 동작 시험 — 목록 상태를 주소에 (backlog 17 · B4). check:flow가 scripts/flow/*.mjs를 모두 읽어 돌린다
// 견본 /kit/list에서: 고르기 · 라디오 · 체크 · 정렬을 바꾸면 주소가 바뀌고(쪽 번호 · 상태 스위치 지움) 결과가 따라오는지,
// 칩 · 걸린 조건 · 쪽 번호(링크)가 주소를 바꾸고 aria-current가 옮겨 가는지, 주소로 연 조건이 칸에 그대로 보이는지(새로고침 포함),
// 자바스크립트 없이 검색 폼이 다른 조건을 지닌 채 ?q=로 가는지
// 고르기 단추의 접근 이름은 「값 이름」 순서(react-aria: 고른 값 · 이름표 차례) — 이름으로 끝나는 것으로 찾는다
// 견본 화면이 없으면(이 레포처럼 견본을 지웠으면) 건너뛴다
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"
export const name = "목록 상태 주소"

const PATH = "/kit/list"

export async function run({ browser, base }) {
  const failures = []
  const step = async (what, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${what}: ${e.message.split("\n")[0]}`)
    }
  }

  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const search = () =>
    decodeURIComponent(new URL(page.url()).search) || "(조건 없음)"
  const waitParams = (pred, what) =>
    page
      .waitForURL((u) => pred(u.searchParams), { timeout: 10000 })
      .catch(() => {
        throw new Error(`${what} — 지금 주소 ${search()}`)
      })
  const cards = page.locator("[data-slot=item-card]")
  // 결과가 조건을 따라왔나 — 카드 글이 모두 맞을 때까지 기다린다
  const resultsMatch = async (text, what) => {
    for (let i = 0; i < 40; i++) {
      const all = await cards.allInnerTexts()
      if (all.length && all.every((t) => t.includes(text))) return
      await page.waitForTimeout(150)
    }
    throw new Error(`${what} — 결과 카드가 「${text}」로 바뀌지 않았다`)
  }

  try {
    const res = await openPage(page, `${base}${PATH}?page=2&state=empty`, {
      waitUntil: "load",
    })
    if (res?.status() === 404) return "견본 없음 — 건너뜀"

    await step("고르기", async () => {
      await press(page.getByRole("button", { name: /위치$/ }))
      await press(page.getByRole("option", { name: "부산" }))
      await waitParams(
        (p) => p.get("place") === "busan" && !p.has("page") && !p.has("state"),
        "위치 → 부산: place=busan이고 쪽 번호 · 상태 스위치가 지워져야"
      )
      await resultsMatch("부산", "위치 → 부산")
    })

    await step("라디오", async () => {
      await press(
        page
          .getByRole("radiogroup", { name: ko.common.sangtae })
          .locator("label")
          .filter({ hasText: "신청 가능" })
      )
      await waitParams(
        (p) => p.get("status") === "open" && p.get("place") === "busan",
        "상태 → 신청 가능: status=open(위치는 그대로)"
      )
      await resultsMatch("신청 가능", "상태 → 신청 가능")
    })

    await step("체크 · 스크롤 그대로", async () => {
      // 조금 내려 둔 채 바꾼다 — router.replace(…, { scroll: false })면 보던 자리에 머문다
      // (고르기 · 정렬로 재지 않는다 — 펼친 목록이 포커스를 받으며 화면을 스스로 옮긴다: 실측 240 → 300px)
      await page.evaluate(() => window.scrollTo(0, 240))
      const before = await page.evaluate(() => window.scrollY)
      await press(page.locator("label").filter({ hasText: "자리 남은 것만" }))
      await waitParams((p) => p.get("left") === "1", "자리 남은 것만: left=1")
      await page.waitForTimeout(400)
      const after = await page.evaluate(() => window.scrollY)
      if (Math.abs(after - before) > 8)
        throw new Error(
          `체크를 바꾸자 스크롤이 ${before} → ${after}px — 보던 자리에 머물러야(scroll: false)`
        )
    })

    await step(ko.componentsKitListFilters.jeongryeol, async () => {
      await press(page.getByRole("button", { name: /정렬$/ }))
      await press(page.getByRole("option", { name: "이름순" }))
      await waitParams(
        (p) => p.get("sort") === "title",
        "정렬 → 이름순: sort=title"
      )
    })

    await step("링크 칩", async () => {
      const chips = page.getByRole("navigation", { name: "분류" })
      await press(chips.getByRole("link", { name: "분류 나" }))
      await waitParams(
        (p) => p.get("category") === "b" && p.get("place") === "busan",
        "칩 분류 나: category=b(다른 조건은 그대로)"
      )
      await chips
        .locator('a[aria-current="true"]')
        .filter({ hasText: "분류 나" })
        .waitFor({ timeout: 5000 })
        .catch(() => {
          throw new Error('고른 칩 「분류 나」에 aria-current="true"가 없다')
        })
      const current = await chips.locator('a[aria-current="true"]').count()
      if (current !== 1)
        throw new Error(`aria-current="true" 칩이 ${current}개 — 하나여야`)
    })

    await step("걸린 조건", async () => {
      const list = page.locator("[data-slot=active-filters] ul")
      await list.waitFor({ timeout: 5000 })
      const n = await list.locator("li").count()
      if (n !== 4)
        throw new Error(
          `걸린 조건이 ${n}개 — 분류 · 위치 · 상태 · 자리 남은 것만 넷이어야`
        )
      await press(list.getByRole("link", { name: /위치: 부산/ }))
      await waitParams(
        (p) => !p.has("place") && p.get("category") === "b",
        "위치 조건 풀기: place만 지워져야"
      )
    })

    await step("링크 쪽 번호", async () => {
      await openPage(page, base + PATH, { waitUntil: "load" })
      const pager = page.getByRole("navigation", {
        name: ko.componentsKitPageLinks.peijiIdong,
      })
      await press(pager.getByRole("link", { name: "2페이지" }))
      await waitParams((p) => p.get("page") === "2", "2쪽: page=2")
      await pager
        .locator('a[aria-current="page"]')
        .filter({ hasText: "2" })
        .waitFor({ timeout: 5000 })
        .catch(() => {
          throw new Error('2쪽 링크에 aria-current="page"가 없다')
        })
    })

    await step("주소로 연 조건 · 새로고침", async () => {
      await openPage(
        page,
        `${base}${PATH}?place=busan&status=soon&sort=applied`,
        {
          waitUntil: "load",
        }
      )
      for (const round of ["처음", "새로고침 뒤"]) {
        if (round !== "처음") await page.reload({ waitUntil: "load" })
        const place = await page
          .getByRole("button", { name: /위치$/ })
          .innerText()
        const sort = await page
          .getByRole("button", { name: /정렬$/ })
          .innerText()
        const soon = await page
          .getByRole("radio", { name: "신청 예정" })
          .isChecked()
        if (!place.includes("부산") || !sort.includes("신청 많은 순") || !soon)
          throw new Error(
            `${round}: 칸이 주소와 다르다(위치 「${place.trim()}」 · 정렬 「${sort.trim()}」 · 신청 예정 ${soon})`
          )
      }
    })
  } finally {
    await page.close()
  }

  // 자바스크립트 없이 — 검색 폼이 다른 조건(hidden)을 지닌 채 간다
  await step("자바스크립트 없이 검색", async () => {
    const ctx = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1280, height: 900 },
    })
    try {
      const p = await ctx.newPage()
      await openPage(p, `${base}${PATH}?category=b&sort=title&page=2`, {
        waitUntil: "load",
      })
      const field = p.getByRole("searchbox", { name: "항목 검색" })
      await field.fill("항목 1")
      await field.press("Enter")
      await p
        .waitForURL(
          (u) =>
            u.searchParams.get("q") === "항목 1" &&
            u.searchParams.get("category") === "b" &&
            u.searchParams.get("sort") === "title" &&
            !u.searchParams.has("page"),
          { timeout: 10000 }
        )
        .catch(() => {
          throw new Error(
            `?q=항목 1 · category=b · sort=title(쪽 번호 없이)로 가야 — 지금 ${decodeURIComponent(new URL(p.url()).search)}`
          )
        })
    } finally {
      await ctx.close()
    }
  })

  if (failures.length) throw new Error(failures.join(" / "))
}
