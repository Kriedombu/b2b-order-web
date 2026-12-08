// 동작 시험 — U02 상품 목록 · 주소(W1 단위 4). check:flow가 scripts/flow/*.mjs를 모두 읽어 돌린다
// 1. 주소 조건: ?category=cushion → 제목 「완충재」 · 결과 수 = API total
// 2. 왼쪽 칸 분류 링크 → 주소 · 제목이 바뀌고, 뒤로 가기면 앞 주소 · 제목, 새로고침해도 그대로(브라우저 점검 1 · 2)
// 3. 자바스크립트 없이: 분류 링크 · 쪽 번호 링크로 간다(브라우저 점검 14)
// 4. 손님: 수량 칸 없음 · 정렬에 가격순 없음(손님 가격순 — 사용자 결정 2026-10-24)
// 5. 다온: 왼쪽 칸 분류는 보이는 상품이 있는 셋만(+ 전체)
// 6. 끝 쪽보다 큰 ?page=는 끝 쪽으로(쪽 수는 응답의 쪽 크기로)
// 7. 좁은 폭(360): 왼쪽 칸은 숨고 거르기 서랍 단추가 보인다
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "U02 상품 목록 · 주소"

async function open(browser, base, user, opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
    ...opts,
  })
  if (user && !(await logIn(ctx, base, user)))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  return { ctx, page: await ctx.newPage() }
}

const h1 = (page) => page.locator("main h1").innerText()
const count = (page) => page.locator("[data-slot=result-count]").innerText()

export async function run({ browser, base }) {
  const failures = []

  // 1 · 2 · 4 — 손님
  {
    const { ctx, page } = await open(browser, base, null)
    await openPage(page, `${base}/products?category=cushion`, {
      waitUntil: "load",
    })
    const api = await (
      await ctx.request.get(`${base}/api/products?category=cushion`)
    ).json()
    if (
      (await h1(page)) !== "완충재" ||
      (await count(page)) !== `${api.total}개`
    )
      failures.push(
        `주소 조건: 제목 ${await h1(page)} · 수 ${await count(page)}(기대 완충재 · ${api.total}개)`
      )

    await openPage(page, `${base}/products`, { waitUntil: "load" })
    await press(
      page.locator("aside").getByRole("link", { name: "골판지 박스" })
    )
    await page.waitForURL(/category=box/)
    await page.locator("main h1", { hasText: "골판지 박스" }).waitFor()
    await page.goBack()
    await page.waitForURL((u) => !u.search.includes("category"))
    await page
      .locator("main h1", { hasText: ko.appProductsIdPage.jeoncheSangpum })
      .waitFor({ timeout: 5000 })
      .catch(() => {})
    if ((await h1(page)) !== ko.appProductsIdPage.jeoncheSangpum)
      failures.push(`뒤로 가기: 제목 ${await h1(page)}(기대 전체 상품)`)
    // 앞으로로 돌아온 쪽은 다시 받는다(BackForwardRefresh — router.refresh). 다시 받기가 화면에 들기 전(실측 앞으로 뒤 50ms 안) 새로고침하면
    // 파이어폭스는 문서 요청을 끊는다(NS_BINDING_ABORTED · 이미지 새 검토 IR-15 — 다시 받기를 빼면 없음 · 크롬 · 웹킷은 0ms도 됨 · 응답만 기다려도 끊김 —
    // 받은 것을 적용할 때로 본다(추정)). 사람이 누를 틈이 아니라 응답 + 300ms 뒤 새로고침
    const refreshed = page
      .waitForResponse(
        (r) =>
          /category=box/.test(r.url()) &&
          r.request().headers()["rsc"] &&
          !r.request().headers()["next-router-prefetch"],
        { timeout: 5000 }
      )
      .catch(() => {})
    await page.goForward()
    await page.waitForURL(/category=box/)
    await refreshed
    await page.waitForTimeout(300)
    await page.reload({ waitUntil: "load" })
    if ((await h1(page)) !== "골판지 박스")
      failures.push(
        `앞으로 · 새로고침: 제목 ${await h1(page)}(기대 골판지 박스)`
      )

    const pickers = await page.locator("[data-slot=qty-picker]").count()
    if (pickers) failures.push(`손님: 수량 칸 ${pickers}개(기대 0)`)
    await press(page.getByRole("button", { name: /정렬/ }))
    const options = await page
      .getByRole("listbox")
      .getByRole("option")
      .allInnerTexts()
    await page.keyboard.press("Escape")
    if (
      !options.length ||
      options.some((o) => o.includes(ko.componentsHomeHomeSections.gagyeok))
    )
      failures.push(`손님 정렬 고르기: ${options.join(",")}(가격순이 없어야)`)
    await ctx.close()
  }

  // 3 — 자바스크립트 없이
  {
    const { ctx, page } = await open(browser, base, null, {
      javaScriptEnabled: false,
    })
    await openPage(page, `${base}/products`, { waitUntil: "load" })
    await press(page.locator("aside").getByRole("link", { name: "택배 봉투" }))
    await page.waitForURL(/category=mailer/)
    if ((await h1(page)) !== "택배 봉투")
      failures.push(`자바스크립트 없이 분류 링크: 제목 ${await h1(page)}`)
    await openPage(page, `${base}/products`, { waitUntil: "load" })
    await press(page.getByRole("link", { name: "2페이지", exact: true }))
    await page.waitForURL(/page=2/)
    if (!(await page.locator("[data-slot=product-card]").count()))
      failures.push("자바스크립트 없이 쪽 번호: 둘째 쪽에 카드가 없다")
    await ctx.close()
  }

  // 5 · 6 — 다온
  {
    const { ctx, page } = await open(browser, base, "acc-dawon")
    await openPage(page, `${base}/products`, { waitUntil: "load" })
    const links = await page
      .locator("aside section")
      .first()
      .getByRole("link")
      .allInnerTexts()
    if (links.join(",") !== "전체,골판지 박스,택배 봉투,포장 테이프")
      failures.push(`다온 왼쪽 칸 분류: ${links.join(",")}`)
    await openPage(page, `${base}/products?page=99`, { waitUntil: "load" })
    const cards = await page.locator("[data-slot=product-card]").count()
    if (!cards)
      failures.push("끝 쪽 넘김: ?page=99에 카드가 없다(끝 쪽으로 가야)")
    await ctx.close()
  }

  // 7 — 좁은 폭
  {
    const { ctx, page } = await open(browser, base, null, {
      viewport: { width: 360, height: 800 },
    })
    await openPage(page, `${base}/products`, { waitUntil: "load" })
    const aside = await page.locator("aside").isVisible()
    const drawer = await page
      .locator("[data-slot=filter-drawer-trigger]")
      .isVisible()
    if (aside || !drawer)
      failures.push(
        `360: 왼쪽 칸 ${aside} · 서랍 단추 ${drawer}(기대 false · true)`
      )
    await ctx.close()
  }

  if (failures.length) throw new Error(failures.join(" / "))
  return "주소 조건 · 뒤로 · 앞으로 · 새로고침 · 자바스크립트 없이 · 손님 정렬 · 다온 분류 · 끝 쪽 · 360 서랍"
}
