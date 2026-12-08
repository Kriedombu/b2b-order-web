// 동작 시험 — 계약 1.10.0 은행 칸(결정 ⑭ · 왕복-21 · Settings.banks). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 취소 · 반품 요청 창의 환불 계좌 은행은 설정의 은행 목록에서 선택 + 「기타(직접 입력)」(고르면 은행 이름 칸이 열린다) — 공용 부품(components/kit/bank-field.tsx)
// 1. 목록 = Settings.banks + 기타 · 2. 목록 은행으로 요청 → 저장된 은행 이름 · 3. 기타 → 「기타: 이름」으로 저장 · 4. 기타인데 이름이 비면 화면이 막음
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "1.10.0 은행 칸(목록 선택 + 기타)"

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
  const banks = (await get("/api/settings")).banks ?? []

  // 무통장 결제 완료 주문(or-04 · or-15)의 취소 요청 창
  const openClaim = async (id) => {
    await openPage(page, `${base}/my/orders/${id}`, { waitUntil: "load" })
    await press(page.locator("[data-command=request-cancel]"))
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    return dialog
  }
  const pick = async (dialog, option) => {
    await press(dialog.getByRole("button", { name: /은행\*?$/ }))
    await press(page.getByRole("option", { name: option, exact: true }))
  }
  const fillRest = async (dialog) => {
    await dialog.locator("textarea[name=reason]").fill("은행 칸 시험")
    await dialog.locator("input[name=holder]").fill("한빛물산")
    await dialog.locator("input[name=number]").fill("555-666666-77777")
  }
  const confirm = async (dialog) => {
    await press(dialog.locator("[data-command=claim-confirm]"))
    await dialog.waitFor({ state: "hidden", timeout: 10000 })
  }

  await section("1 목록 = 설정 은행 + 기타", async () => {
    const dialog = await openClaim("or-04")
    const trigger = dialog.getByRole("button", { name: /은행\*?$/ })
    if (!(await trigger.count())) {
      failures.push("은행 선택(Select) 없음 — 글자 칸 그대로")
      return
    }
    await press(trigger)
    const options = await page
      .getByRole("listbox")
      .getByRole("option")
      .allInnerTexts()
    const names = options.map((o) => o.trim())
    if (names.length !== banks.length + 1)
      failures.push(`선택지 ${names.length}개(기대 ${banks.length + 1})`)
    if (
      !names.includes("국민은행") ||
      !names.includes(ko.componentsKitBankField.gitaJikjeopIpryeok)
    )
      failures.push(
        `선택지에 국민은행 · 기타(직접 입력) 없음: ${names.slice(0, 4)}…`
      )
    await page.keyboard.press("Escape")
    await page.keyboard.press("Escape")
  })

  await section("2 목록 은행으로 요청", async () => {
    const dialog = await openClaim("or-04")
    if (!(await dialog.getByRole("button", { name: /은행\*?$/ }).count()))
      throw new Error("은행 선택 없음")
    await pick(dialog, "신한은행")
    await fillRest(dialog)
    await confirm(dialog)
    const o = await get("/api/orders/or-04")
    if (o.claim?.refundAccount?.bank !== "신한은행")
      failures.push(`저장된 은행 ${o.claim?.refundAccount?.bank}(신한은행)`)
  })

  await section("3 · 4 기타(직접 입력)", async () => {
    const dialog = await openClaim("or-15")
    if (!(await dialog.getByRole("button", { name: /은행\*?$/ }).count()))
      throw new Error("은행 선택 없음")
    await pick(dialog, ko.componentsKitBankField.gitaJikjeopIpryeok)
    const other = dialog.getByRole("textbox", { name: /은행 이름/ })
    if (!(await other.count())) {
      failures.push("기타를 골라도 은행 이름 칸이 없음")
      return
    }
    await fillRest(dialog)
    // 이름이 비면 막는다(요청 없음)
    await press(dialog.locator("[data-command=claim-confirm]"))
    await page.waitForTimeout(400)
    if (!(await dialog.isVisible()))
      failures.push("은행 이름이 비었는데 창이 닫힘")
    else if (!/은행 이름/.test(await dialog.innerText()))
      failures.push("은행 이름이 비었다는 안내 없음")
    await other.fill("견본저축은행")
    await confirm(dialog)
    const o = await get("/api/orders/or-15")
    if (o.claim?.refundAccount?.bank !== "기타: 견본저축은행")
      failures.push(
        `저장된 은행 ${o.claim?.refundAccount?.bank}(기타: 견본저축은행)`
      )
  })

  await ctx.close()
  if (failures.length) throw new Error(failures.join(" / "))
  return "1.10.0 은행 칸 — 목록 · 기타"
}
