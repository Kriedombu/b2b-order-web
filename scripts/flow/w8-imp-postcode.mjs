// 동작 시험 — 우편번호 찾기(⑪ · W8 개선 X-3 → 6차 고침 17 읽기 전용 칸). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 카카오 우편번호 서비스 스크립트(t1.kakaocdn.net)는 칸 · 단추를 쓸 때만 불러온다 — 시험은 외부 네트워크에 기대지 않는다(page.route로 가짜 · scripts/lib/postcode.mjs).
// 진짜 카카오 팝업에서 고른 값이 들어가는지는 scripts/check-postcode-popup.mjs(네트워크 필요 · 게이트 밖 — 6차 고침 17 실측)
// 1. 쪽을 열기만 해서는 스크립트를 부르지 않는다
// 2. 주문서 · 가입 · 계정 정보: 우편번호 · 기본 주소 칸은 읽기 전용 · 「눌러서 우편번호 찾기」 안내(aria-describedby) · 쳐도 값이 바뀌지 않는다 · 상세 주소는 입력 칸
// 3. 칸을 마우스로 누르면 팝업 → 우편번호 · 주소 채움 → 상세 주소 칸에 초점 — 가입 · 계정 정보의 「사업장 주소」 칸은 눌러도 팝업 없음(6차 고침 20 · 우편번호 칸 · 단추만)
// 4. 기본 주소 칸에서 Enter · 우편번호 칸에서 Space로도 팝업 — Enter가 폼을 보내지 않는다
// 5. 스크립트를 못 불러오면(abort) 그때만 칸을 풀고 단추 자리에 안내 · 손으로 적어 주문 제출까지 된다
import { logIn } from "../lib/login.mjs"
import { editSection, openPage, press } from "../lib/flow-ui.mjs"
import { KAKAO, fakePostcode } from "../lib/postcode.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "우편번호 찾기(읽기 전용 칸 · 누르면 팝업)"

const pick = (page, zonecode, road) =>
  page.evaluate(
    ([z, a]) => {
      window.__postcodePick = {
        zonecode: z,
        roadAddress: a,
        jibunAddress: a,
        userSelectedType: "R",
        buildingName: "",
      }
    },
    [zonecode, road]
  )

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (user = "acc-hanbit") => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    if (user === "acc-hanbit") {
      const cart = await (await ctx.request.get(`${base}/api/cart`)).json()
      for (const l of cart.lines)
        await ctx.request.post(`${base}/api/cart/lines/${l.product.id}/remove`)
      await ctx.request.post(`${base}/api/cart/lines`, {
        data: { lines: [{ productId: "bx-0101", quantity: 2 }] },
      })
      await ctx.request.post(`${base}/api/me/reauth`, {
        data: { password: "test1234" },
      })
    }
    return { ctx, page: await ctx.newPage() }
  }
  const openCheckout = async (page) => {
    await openPage(page, `${base}/checkout`, { waitUntil: "load" })
    await page
      .locator("[data-slot=place-order]:not([disabled])")
      .waitFor({ timeout: 8000 })
  }
  /** 읽기 전용 · 안내 · 쳐도 그대로 */
  const locked = async (page, form, detail, where, company = false) => {
    for (const n of ["zip", "address"]) {
      // 6차 고침 20: 회사 주소의 「사업장 주소」 칸은 팝업 없는 잠긴 칸 — 안내도 「우편번호 찾기로 채워집니다」
      const want =
        company && n === "address"
          ? ko.componentsKitAddressFields.upyeonbeonhoChatgiroChaewojim
          : ko.componentsKitPostcodeButton.nulreoseoUpyeonbeonho
      const f = form.locator(`input[name=${n}]`)
      const ro = await f.evaluate((e) => e.readOnly)
      const hint = await f.evaluate((e) =>
        (e.getAttribute("aria-describedby") ?? "")
          .split(" ")
          .map((id) => document.getElementById(id)?.textContent ?? "")
          .join(" ")
      )
      const before = await f.inputValue()
      await f.focus()
      await page.keyboard.type("12")
      const after = await f.inputValue()
      if (!ro || !hint.includes(want) || after !== before)
        failures.push(
          `${where} ${n}: 읽기 전용 ${ro} · 안내 「${hint}」 · 친 뒤 「${before}」 → 「${after}」`
        )
    }
    const d = form.locator(`input[name=${detail}]`)
    if (await d.evaluate((e) => e.readOnly))
      failures.push(`${where} 상세 주소 칸이 읽기 전용`)
  }

  await section("주문서 — 읽기 전용 · 마우스 · Enter · Space", async () => {
    const { ctx, page } = await open()
    let asked = 0
    page.on("request", (r) => {
      if (r.url().startsWith("https://t1.kakaocdn.net/")) asked++
    })
    await fakePostcode(page)
    await openCheckout(page)
    if (asked) failures.push(`쪽을 열기만 했는데 스크립트를 ${asked}번 부름`)
    const form = page.locator("form:has([data-slot=place-order])")
    await locked(page, form, "detail", ko.common.jumunseo)
    // 마우스로 우편번호 칸
    await pick(page, "06236", "서울 강남구 테헤란로 1")
    await press(form.locator("input[name=zip]"))
    await page
      .waitForFunction(
        () => document.querySelector("input[name=zip]")?.value === "06236",
        null,
        { timeout: 8000 }
      )
      .catch(() => {})
    const zip = await form.locator("input[name=zip]").inputValue()
    const addr = await form.locator("input[name=address]").inputValue()
    const focused = await page.evaluate(
      () => document.activeElement?.getAttribute("name") ?? ""
    )
    if (zip !== "06236" || addr !== "서울 강남구 테헤란로 1")
      failures.push(`마우스 — 우편번호 「${zip}」 · 주소 「${addr}」`)
    if (focused !== "detail")
      failures.push(`채운 뒤 초점 「${focused}」(기대 상세 주소)`)
    // 키보드 — 기본 주소 칸 Enter(폼을 보내지 않는다) · 우편번호 칸 Space
    let posted = 0
    page.on("request", (r) => {
      if (r.method() === "POST" && new URL(r.url()).pathname === "/api/orders")
        posted++
    })
    for (const [key, field, z, a] of [
      ["Enter", "address", "04500", "서울 중구 세종대로 110"],
      ["Space", "zip", "10010", "경기 김포시 견본로 12"],
    ]) {
      await pick(page, z, a)
      await form.locator(`input[name=${field}]`).focus()
      await page.keyboard.press(key)
      const ok = await page
        .waitForFunction(
          (want) => document.querySelector("input[name=zip]")?.value === want,
          z,
          { timeout: 8000 }
        )
        .then(
          () => true,
          () => false
        )
      const got = await form.locator("input[name=address]").inputValue()
      if (!ok || got !== a)
        failures.push(
          `${key}(${field}) — 우편번호 채움 ${ok} · 주소 「${got}」`
        )
    }
    await page.waitForTimeout(300)
    if (posted) failures.push(`Enter가 주문을 보냄 ${posted}번`)
    await ctx.close()
  })

  for (const [where, path, user, detail] of [
    [ko.appLayout.gaip, "/signup", null, "addressDetail"],
    [ko.common.gyejeongJeongbo, "/my/account", "acc-hanbit", "addressDetail"],
  ])
    await section(
      `${where} — 읽기 전용 · 누르면 채움 · 상세 주소 이어 붙임`,
      async () => {
        const { ctx, page } = await open(user)
        await fakePostcode(page)
        await openPage(page, `${base}${path}`, { waitUntil: "load" })
        // 계정 정보는 보기 → 수정 구역(1.11.0 바 ②) — 「수정」을 눌러 폼을 연다
        if (path === "/my/account") await editSection(page, "company")
        const form = page.locator("form:has(input[name=addressDetail])")
        await locked(page, form, detail, where, true)
        await pick(page, "06236", "서울 강남구 테헤란로 1")
        // 6차 고침 20: 사업장 주소 칸은 눌러도 팝업 없음(값 그대로) → 우편번호 칸을 눌러 고른다
        const zip0 = await form.locator("input[name=zip]").inputValue()
        await press(form.locator("input[name=address]"))
        await page.waitForTimeout(600)
        if ((await form.locator("input[name=zip]").inputValue()) !== zip0)
          failures.push(
            `${where} — 사업장 주소 칸을 누르니 팝업(우편번호가 바뀜)`
          )
        await press(form.locator("input[name=zip]"))
        await page
          .waitForFunction(
            () => document.querySelector("input[name=zip]")?.value === "06236",
            null,
            { timeout: 8000 }
          )
          .catch(() => {})
        const focused = await page.evaluate(
          () => document.activeElement?.getAttribute("name") ?? ""
        )
        const addr = await form.locator("input[name=address]").inputValue()
        if (addr !== "서울 강남구 테헤란로 1" || focused !== detail)
          failures.push(`${where} — 주소 「${addr}」 · 초점 「${focused}」`)
        if (where === ko.common.gyejeongJeongbo) {
          // 저장하면 기본 주소 + 상세 주소가 한 칸으로(계약 company.address)
          await form.locator("input[name=addressDetail]").fill("7층")
          await press(form.locator("[data-slot=company-save]"))
          await page
            .locator(".toast-region .toast")
            .first()
            .waitFor({ timeout: 8000 })
            .catch(() => {})
          const me = await (await ctx.request.get(`${base}/api/me`)).json()
          if (
            me.company.zip !== "06236" ||
            me.company.address !== "서울 강남구 테헤란로 1 7층"
          )
            failures.push(
              `계정 정보 저장 — ${me.company.zip} · 「${me.company.address}」`
            )
        }
        await ctx.close()
      }
    )

  await section("못 불러옴 — 칸을 풀고 안내 · 손으로 적어 주문", async () => {
    const { ctx, page } = await open()
    await page.route(KAKAO, (r) => r.abort())
    await openCheckout(page)
    const before = (
      await (await ctx.request.get(`${base}/api/orders?size=1`)).json()
    ).total
    const btn = page.locator("[data-slot=postcode-find]")
    if (!(await btn.count())) throw new Error("「우편번호 찾기」 단추 없음")
    await press(btn)
    const fail = page.locator("[data-slot=postcode-failed]")
    await fail.waitFor({ timeout: 12000 }).catch(() => {})
    const t = (await fail.count()) ? (await fail.innerText()).trim() : ""
    if (t !== ko.componentsKitPostcodeButton.upyeonbeonhoChatgireul)
      failures.push(`못 불러온 안내 「${t}」`)
    if (await btn.isVisible().catch(() => false))
      failures.push("못 불러온 뒤에도 단추가 보임(안내가 단추 자리에)")
    const ro = await page
      .locator("input[name=zip], input[name=address]")
      .evaluateAll((xs) => xs.map((x) => x.readOnly))
    if (ro.some(Boolean)) failures.push(`못 불러온 뒤 읽기 전용 ${ro}`)
    await page.locator("input[name=zip]").fill("06236")
    await page.locator("input[name=address]").fill("서울 강남구 테헤란로 1")
    await press(page.locator("[data-slot=agree]"))
    await press(page.locator("[data-slot=place-order]"))
    const done = await page
      .waitForURL((u) => /\/orders\/[^/]+\/complete$/.test(u.pathname), {
        timeout: 10000,
      })
      .then(() => true)
      .catch(() => false)
    const after = (
      await (await ctx.request.get(`${base}/api/orders?size=1`)).json()
    ).total
    if (!done || after !== before + 1)
      failures.push(
        `손으로 적어 주문 — 완료 화면 ${done} · 주문 ${before} → ${after}`
      )
    await ctx.close()
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "우편번호 찾기 — 읽기 전용 칸 · 누르면(Enter · Space) 팝업 · 칸 채움 · 못 불러오면 칸을 풀고 손으로 주문"
}
