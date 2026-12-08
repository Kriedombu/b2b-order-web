// 동작 시험 — 7차 결과 고침 #6 · #9(7차 결과 고침 1절). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// A1 사업장 주소 칸(가입 · 계정 정보 회사 연락처 — components/kit/address-fields.tsx): 읽기 전용 그대로 · Tab으로 닿지 않음(우편번호 칸에서 Tab 네 번) ·
//    마우스로 눌러도 초점 없음 · 글 커서 없음(caret transparent · cursor default) · 보낼 때 FormData에 값이 그대로(disabled가 아니다)
// C1 구역 카드(HeroUI Card — 계정 정보 DetailSection): 라이트 테두리 1px · 색 = --border(#dcdcdc) · 다크도 테두리(--border) — 둘레와 구분된다
import { logIn } from "../lib/login.mjs"
import { editSection, openPage, press } from "../lib/flow-ui.mjs"
import { pickAddress } from "../lib/postcode.mjs"

export const name = "7차 결과 고침 #6 사업장 주소 칸 · #9 구역 카드 테두리"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (user, colorScheme = "light") => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
      colorScheme,
    })
    if (user) {
      if (!(await logIn(ctx, base, user)))
        throw new Error("시험 로그인이 404 — 검토 빌드인가")
      await ctx.request.post(`${base}/api/me/reauth`, {
        data: { password: "test1234" },
      })
    }
    return { ctx, page: await ctx.newPage() }
  }
  const lockedField = async (page, form, where) => {
    const bad = []
    const addr = form.locator("input[name=address]")
    const zip = form.locator("input[name=zip]")
    const look = await addr.evaluate((el) => {
      const cs = getComputedStyle(el)
      return {
        readOnly: el.readOnly,
        tabIndex: el.tabIndex,
        caret: cs.caretColor,
        cursor: cs.cursor,
      }
    })
    if (
      !look.readOnly ||
      look.tabIndex !== -1 ||
      !/rgba\(0, 0, 0, 0\)|transparent/.test(look.caret) ||
      look.cursor !== "default"
    )
      bad.push(`모양 ${JSON.stringify(look)}`)
    // Tab — 우편번호 칸에서 네 번(우편번호 찾기 단추 → 상세 주소 …) 사업장 주소에 닿지 않음
    await zip.focus()
    const tabs = []
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Tab")
      tabs.push(
        await page.evaluate(
          () =>
            document.activeElement?.getAttribute("name") ??
            document.activeElement?.tagName
        )
      )
    }
    if (tabs.includes("address")) bad.push(`Tab ${tabs.join(" → ")}`)
    // 마우스로 누름(좌표 — 사람 손처럼)
    const b = await addr.boundingBox()
    await page.mouse.click(b.x + 20, b.y + b.height / 2)
    await page.waitForTimeout(200)
    const focused = await addr.evaluate((el) => document.activeElement === el)
    if (focused) bad.push("눌러서 초점이 감")
    const sent = await form.evaluate((f) => new FormData(f).get("address"))
    const shown = await addr.inputValue()
    if (!shown || sent !== shown)
      bad.push(`FormData 「${sent}」 · 칸 「${shown}」`)
    if (bad.length) failures.push(`A1 ${where}: ${bad.join(" · ")}`)
  }

  await section("A1 가입", async () => {
    const { ctx, page } = await open(null)
    try {
      await openPage(page, `${base}/signup`, { waitUntil: "load" })
      const form = page.locator("form:has(input[name=addressDetail])")
      await pickAddress(page, form, {
        zip: "06236",
        address: "서울 강남구 테헤란로 1",
      })
      await lockedField(page, form, "가입")
    } finally {
      await ctx.close()
    }
  })

  await section("A1 계정 정보", async () => {
    const { ctx, page } = await open("acc-hanbit")
    try {
      await openPage(page, `${base}/my/account`, { waitUntil: "load" })
      const form = await editSection(page, "company")
      await lockedField(page, form, "계정 정보")
      // 저장이 그대로 되는가(값이 보내진다)
      await press(form.locator("[data-slot=company-save]"))
      await page
        .locator(".toast-region .toast")
        .first()
        .waitFor({ timeout: 8000 })
    } finally {
      await ctx.close()
    }
  })

  for (const mode of ["light", "dark"])
    await section(`C1 구역 카드 ${mode}`, async () => {
      const { ctx, page } = await open("acc-hanbit", mode)
      try {
        await openPage(page, `${base}/my/account`, { waitUntil: "load" })
        const look = await page
          .locator("[data-slot=detail-section]")
          .first()
          .evaluate((el) => {
            const cs = getComputedStyle(el)
            const probe = document.createElement("div")
            probe.style.color = "var(--border)"
            document.body.append(probe)
            const border = getComputedStyle(probe).color
            probe.remove()
            return {
              width: cs.borderTopWidth,
              style: cs.borderTopStyle,
              color: cs.borderTopColor,
              token: border,
            }
          })
        if (
          look.width !== "1px" ||
          look.style !== "solid" ||
          look.color !== look.token
        )
          throw new Error(JSON.stringify(look))
      } finally {
        await ctx.close()
      }
    })

  if (failures.length) throw new Error(failures.join(" / "))
  return "사업장 주소 칸(Tab · 누름 초점 없음 · 커서 없음 · FormData 값) · 구역 카드 테두리(라이트 · 다크)"
}
