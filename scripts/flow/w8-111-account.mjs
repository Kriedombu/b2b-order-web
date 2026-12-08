// 동작 시험 — 1.11.0 바 ② 계정 정보 보기 → 수정 구역(어드민 components/kit/detail-section.tsx 기준 · 웹 components/kit/detail-section.tsx). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// A1 처음은 보기(폼 없음) · 값은 API 그대로 · 「수정」(접근 이름 「담당자 정보 수정」) → 폼 · 첫 칸 초점 · 다른 구역 「수정」 잠김
// A2 보기 값과 입력 칸의 높이 · 너비가 같다(이름 · 연락처 · 알림 받을 이메일 — 1280 · 360 · 1px 안)
// A3 취소 → 보기 · 초점이 「수정」으로 / 연락처 바꿔 저장 → 알림 · 보기로 · 보기 값이 새 값
import { logIn } from "../lib/login.mjs"
import { editSection, openPage, press } from "../lib/flow-ui.mjs"

export const name = "1.11.0 계정 정보 보기 → 수정 구역"

const PW = "test1234"

export async function run({ browser, base }) {
  const failures = []
  for (const width of [1280, 360]) {
    const bad = []
    const ctx = await browser.newContext({
      viewport: { width, height: 900 },
      locale: "ko-KR",
    })
    if (!(await logIn(ctx, base, "acc-hanbit")))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    await ctx.request.post(`${base}/api/me/reauth`, { data: { password: PW } })
    const me = await (await ctx.request.get(`${base}/api/me`)).json()
    const page = await ctx.newPage()
    await openPage(page, `${base}/my/account`, { waitUntil: "load" })
    const sec = page.locator("[data-section=manager]")
    await sec.waitFor({ timeout: 8000 })
    if (await page.locator("form[data-form=manager]").count())
      bad.push("처음부터 폼")
    const view = {
      name: await sec.locator("[data-slot=view-name]"),
      phone: await sec.locator("[data-slot=view-phone]"),
      email: await sec.locator("[data-slot=view-email]"),
    }
    for (const [k, l] of Object.entries(view))
      if ((await l.innerText()).trim() !== me.manager[k])
        bad.push(`보기 ${k} 「${(await l.innerText()).trim()}」`)
    const boxes = {}
    for (const [k, l] of Object.entries(view)) boxes[k] = await l.boundingBox()
    const edit = sec.locator("[data-slot=section-edit]")
    if ((await edit.getAttribute("aria-label")) !== "담당자 정보 수정")
      bad.push(`수정 단추 이름 「${await edit.getAttribute("aria-label")}」`)
    const form = await editSection(page, "manager")
    await page.waitForTimeout(150)
    const focused = await page.evaluate(
      () => document.activeElement?.getAttribute("name") ?? ""
    )
    if (focused !== "name") bad.push(`첫 칸 초점 아님(${focused})`)
    const other = page.locator(
      "[data-section=company] [data-slot=section-edit]"
    )
    if (!(await other.isDisabled())) bad.push("다른 구역 수정이 잠기지 않음")
    for (const k of ["name", "phone", "email"]) {
      const b = await form.locator(`input[name=${k}]`).boundingBox()
      const v = boxes[k]
      if (
        !b ||
        !v ||
        Math.abs(b.height - v.height) > 1 ||
        Math.abs(b.width - v.width) > 1
      )
        bad.push(
          `${k} 보기 ${v && `${Math.round(v.width)}×${Math.round(v.height)}`} · 칸 ${b && `${Math.round(b.width)}×${Math.round(b.height)}`}`
        )
    }
    await press(form.locator("[data-slot=section-cancel]"))
    await form.waitFor({ state: "detached", timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(150)
    const back = await page.evaluate(
      () => document.activeElement?.getAttribute("data-slot") ?? ""
    )
    if (back !== "section-edit") bad.push(`취소 뒤 초점 「${back}」`)
    if (width === 1280) {
      const f2 = await editSection(page, "manager")
      await f2.locator("input[name=phone]").fill("010-3333-0001")
      await press(f2.locator("[data-slot=manager-save]"))
      await f2.waitFor({ state: "detached", timeout: 8000 }).catch(() => {})
      await page
        .locator("[data-slot=view-phone]", { hasText: "010-3333-0001" })
        .waitFor({ timeout: 8000 })
        .catch(() => bad.push("저장 뒤 보기 값이 새 값이 아님"))
    }
    await ctx.close()
    if (bad.length) failures.push(`${width}: ${bad.join(" · ")}`)
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return "A1 보기 · 수정 · 잠김 · A2 높이 · 너비 · A3 취소 · 저장"
}
