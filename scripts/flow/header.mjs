// 동작 시험 — 머리글(W2 판정 1 · 2회차 고치기). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1. 견적함 · 장바구니 · 계정 아이콘이 360 · 768 · 1280 모두 보인다(F4 — 1024 아래에서 견적함이 숨어 있었다)
// 2. 보조 줄 · 전체 분류 · 고객센터 아이콘 없음(W2 2회차) · 서랍 끝 순서 견적함 · 장바구니 · 마이페이지(손님은 로그인) · 고객센터(사용자 결정 2026-10-25)
//    승인 전 계정도 서랍의 그 줄은 마이페이지 · 주소 /my(사용자 2026-11-06)
// 3. 계정 메뉴: 계정마다 항목(바로가기 · 고객센터 · 화면 전환 한 줄 · 로그아웃 — 손님은 로그인 · 고객센터 · 화면) · 승인 전은 첫 줄 마이페이지 · 제목 옆 상태(승인 대기 · 반려 — 승인은 표시 없음) · 메뉴 상자 초점 테두리 없음 · 해 · 달 단추와 서랍 모드 줄 없음
// 5. 폰 서랍(360 — 6차 #14): 위 메뉴 · 아래 묶음 같은 높이 · 간격 0 · 구분선 · hover 바탕
// 4. 내릴 때 전환(360): 머리글 여백 · 높이 전환 · 움직임 줄이기면 전환 0s · 머리글에 검색 칸 없음(6차 #6 — 그 전: 좁은 폭 검색 칸이 접혀 invisible)
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "머리글(W2 고치기)"

async function open(browser, base, user, width) {
  const ctx = await browser.newContext({
    viewport: { width, height: 900 },
    locale: "ko-KR",
  })
  if (user && !(await logIn(ctx, base, user)))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  return { ctx, page: await ctx.newPage() }
}

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }

  await section("1. 아이콘 셋 — 모든 폭", async () => {
    const missing = []
    for (const width of [360, 768, 1280]) {
      const { ctx, page } = await open(browser, base, "acc-hanbit", width)
      await openPage(page, `${base}/products`, { waitUntil: "load" })
      if (
        !(await page
          .locator("header [data-slot=account-trigger]")
          .filter({ visible: true })
          .count())
      )
        missing.push(`${width}px 계정 메뉴`)
      for (const href of ["/quote-basket", "/cart"])
        // 같은 주소가 숨은 칸(보조 줄 등)에도 있을 수 있다 — 보이는 것만 센다
        if (
          !(await page
            .locator(`header a[href="${href}"]`)
            .filter({ visible: true })
            .count())
        )
          missing.push(`${width}px ${href}`)
      await ctx.close()
    }
    if (missing.length)
      failures.push(`안 보이는 아이콘: ${missing.join(" · ")}`)
  })

  await section(
    "2. 보조 줄 · 전체 분류 · 고객센터 아이콘 없음 · 서랍 순서",
    async () => {
      const out = []
      for (const [user, last] of [
        [null, ko.common.rogeuin],
        ["acc-hanbit", ko.common.maipeiji],
        ["acc-saebom", ko.common.maipeiji],
      ])
        for (const width of [360, 768, 1280]) {
          const { ctx, page } = await open(browser, base, user, width)
          await openPage(page, `${base}/`, { waitUntil: "load" })
          const extra = await page
            .locator(
              'header [data-slot=utility], header [data-slot=browse-trigger], header a[href="/faq"], header a[href="/support"]'
            )
            .filter({ visible: true })
            .count()
          const browse = await page
            .locator("header")
            .getByText("전체 분류")
            .filter({ visible: true })
            .count()
          let order = ""
          if (width < 1024) {
            await press(
              page
                .locator("[data-slot=site-nav-mobile-trigger]")
                .filter({ visible: true })
                .first()
            )
            const drawer = page.getByRole("dialog", {
              name: ko.componentsSiteNav.menyu,
            })
            await drawer.waitFor({ timeout: 8000 })
            const texts = (await drawer.getByRole("link").allInnerTexts()).map(
              (t) => t.trim()
            )
            order = texts.slice(-4).join(",")
            if (texts.includes("전체 분류"))
              out.push(`${width}px 서랍에 전체 분류`)
            if (user) {
              const my = await drawer
                .getByRole("link", { name: ko.common.maipeiji })
                .getAttribute("href")
              if (my !== "/my")
                out.push(`${user} ${width}px 서랍 마이페이지 주소 ${my}`)
            }
          }
          await ctx.close()
          if (extra || browse)
            out.push(`${user ?? "손님"} ${width}px 남은 것 ${extra + browse}`)
          if (width < 1024 && order !== `견적함,장바구니,${last},고객센터`)
            out.push(`${user ?? "손님"} ${width}px 서랍 끝 순서 ${order}`)
        }
      if (out.length) failures.push(`머리글 정리: ${out.join(" / ")}`)
    }
  )

  await section(
    "3. 계정 메뉴 — 계정마다 항목(바로가기 · 고객센터 · 한 줄 화면 전환 · 로그아웃)",
    async () => {
      const want = {
        "acc-hanbit": [
          "한빛물산 님",
          ko.common.maipeiji,
          ko.common.jumunNaeyeok,
          ko.common.gyeonjeokNaeyeok,
          ko.common.gogaeksenteo,
          ko.componentsPresetsDB3AccountMenu.dakeuModeu,
          ko.componentsAccountSettingsForms.rogeuaut,
        ],
        "acc-saebom": [
          "새봄포장 님 승인 대기",
          ko.common.maipeiji,
          ko.common.naeMunui,
          ko.common.gogaeksenteo,
          ko.componentsPresetsDB3AccountMenu.dakeuModeu,
          ko.componentsAccountSettingsForms.rogeuaut,
        ],
        "acc-mirae": [
          "미래소재 님 반려",
          ko.common.maipeiji,
          ko.common.naeMunui,
          ko.common.gogaeksenteo,
          ko.componentsPresetsDB3AccountMenu.dakeuModeu,
          ko.componentsAccountSettingsForms.rogeuaut,
        ],
        guest: [
          ko.common.rogeuin,
          ko.common.gogaeksenteo,
          ko.componentsPresetsDB3AccountMenu.dakeuModeu,
        ],
      }
      for (const [user, items] of Object.entries(want))
        for (const width of [360, 1280]) {
          const { ctx, page } = await open(
            browser,
            base,
            user === "guest" ? null : user,
            width
          )
          await openPage(page, `${base}/products`, { waitUntil: "load" })
          await press(
            page
              .locator("header [data-slot=account-trigger]")
              .filter({ visible: true })
          )
          const menu = page.getByRole("menu", {
            name: ko.componentsPresetsDB3AccountMenu.gyejeongMenyu2,
          })
          await menu.waitFor({ timeout: 8000 })
          const got = (
            await menu.locator("[role^=menuitem]").allInnerTexts()
          ).map((t) => t.replace(/\s+/g, " ").trim())
          // 메뉴 상자에 초점 테두리가 없다(2회차 지적 — 네 귀퉁이가 잘려 보였다)
          const outline = await menu.evaluate(
            (el) => getComputedStyle(el).outlineStyle
          )
          await ctx.close()
          if (
            JSON.stringify(got) !== JSON.stringify(items) ||
            outline !== "none"
          )
            failures.push(
              `계정 메뉴 ${user} ${width}px: ${got.join(",")}(기대 ${items.join(",")}) · 메뉴 테두리 ${outline}`
            )
        }
      const { ctx, page } = await open(browser, base, null, 360)
      await openPage(page, `${base}/`, { waitUntil: "load" })
      await press(
        page
          .locator("[data-slot=site-nav-mobile-trigger]")
          .filter({ visible: true })
          .first()
      )
      const drawer = page.getByRole("dialog", {
        name: ko.componentsSiteNav.menyu,
      })
      await drawer.waitFor({ timeout: 8000 })
      const row = await drawer.locator("[data-slot=theme-toggle-row]").count()
      const toggle = await page
        .locator("header [data-slot=theme-toggle]")
        .count()
      await ctx.close()
      if (row || toggle)
        failures.push(`서랍 모드 줄 ${row} · 머리글 해 · 달 ${toggle}(둘 다 0)`)
    }
  )

  await section("4. 내릴 때 전환 — 여백 · 머리글 검색 칸 없음", async () => {
    const look = async (reducedMotion) => {
      const ctx = await browser.newContext({
        viewport: { width: 360, height: 800 },
        locale: "ko-KR",
        reducedMotion,
      })
      const page = await ctx.newPage()
      await openPage(page, `${base}/products`, { waitUntil: "load" })
      const prop = await page
        .locator("[data-slot=site-header] > [data-slot=container]")
        .first()
        .evaluate((el) => {
          const cs = getComputedStyle(el)
          return {
            property: cs.transitionProperty,
            duration: cs.transitionDuration,
          }
        })
      await page.mouse.wheel(0, 600)
      await page.waitForTimeout(400)
      const search = await page
        .locator("header input, header [role=search]")
        .count()
      await ctx.close()
      return { ...prop, search }
    }
    const normal = await look("no-preference")
    const reduced = await look("reduce")
    if (
      !/padding-inline/.test(normal.property) ||
      normal.duration === "0s" ||
      normal.search ||
      reduced.search ||
      !/^0s(, 0s)*$/.test(reduced.duration)
    )
      failures.push(
        `전환: 보통 ${normal.property} ${normal.duration} · 머리글 검색 칸 ${normal.search}(기대 0) / 움직임 줄이기 ${reduced.duration}`
      )
  })

  // 6차 #14(2026-11-15): 폰 서랍 — 위 메뉴와 아래 묶음(견적함-고객센터)이 같은 꼴: 같은 높이 · 사이 간격 0(앞 줄 끝 = 다음 줄 시작) · 줄마다 아래 구분선 · 마우스를 올리면 바탕이 바뀜
  await section("5. 폰 서랍 줄 꼴", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit", 360)
    try {
      await openPage(page, `${base}/products`, { waitUntil: "load" })
      await press(page.locator("[data-slot=site-nav-mobile-trigger]").first())
      const dialog = page.getByRole("dialog")
      await dialog.waitFor({ state: "visible", timeout: 5000 })
      await page.waitForTimeout(400) // 서랍 여는 움직임
      const rows = dialog.locator("a[href]")
      const boxes = await rows.evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          return {
            text: el.textContent.trim(),
            top: Math.round(r.top),
            bottom: Math.round(r.bottom),
            h: Math.round(r.height),
            border: cs.borderBottomWidth,
          }
        })
      )
      const bad = []
      if (boxes.length < 6)
        bad.push(`줄 ${boxes.length}개(메뉴 3 + 아래 묶음 4)`)
      const h0 = boxes[0]?.h
      boxes.forEach((b, i) => {
        if (b.h !== h0) bad.push(`「${b.text}」 높이 ${b.h}(첫 줄 ${h0})`)
        if (b.border === "0px") bad.push(`「${b.text}」 구분선 없음`)
        if (i && Math.abs(b.top - boxes[i - 1].bottom) > 1)
          bad.push(
            `「${boxes[i - 1].text}」 → 「${b.text}」 간격 ${b.top - boxes[i - 1].bottom}`
          )
      })
      // 마우스를 올림 — 위 메뉴 한 줄 · 아래 묶음 한 줄
      for (const i of [0, boxes.length - 1]) {
        const row = rows.nth(i)
        const bg = () =>
          row.evaluate((el) => getComputedStyle(el).backgroundColor)
        const off = await bg()
        await row.hover()
        await page.waitForTimeout(250)
        const on = await bg()
        if (on === off)
          bad.push(`「${boxes[i].text}」 hover 바탕 그대로(${off})`)
        await page.mouse.move(0, 0)
      }
      if (bad.length) throw new Error(bad.join(" · "))
    } finally {
      await ctx.close()
    }
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "폰 서랍 줄 꼴 · 견적함 · 장바구니 · 계정(모든 폭) · 보조 줄 · 전체 분류 · 고객센터 아이콘 없음 · 서랍 순서 · 계정 메뉴(계정마다 · 테두리 없음) · 내릴 때 전환"
}
