// 동작 시험 — 6차 ④ 컴포넌트 통일(사용자 웹 · 2026-11-14). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 필수 * 접근 이름(어드민 ④ 발견 — 어드민 레포와 같은 결함): 필수 칸 이름표의 빨간 *(HeroUI label--required ::after)가 접근 이름에 붙었다
//   (실측 크롬 — 「받는 분*」 · 「결제 수단*」 · 환불 계좌 창 「은행 선택 은행*」 · 가입 「상호*」). 고침: app/globals.css 대체 글을 비운 *(보이기만)
//   a. 주문서 — 「받는 분」 · 「연락처」 칸 · 「결제 수단」 무리가 * 없는 이름으로 잡힘 + 이름표 끝 *는 그대로 보임(::after content에 「*」)
//   b. 가입 — 「상호」 · 「사업자등록번호」 칸
//   c. 환불 계좌 변경 창(or-12) — 은행 고르기 단추 「은행 선택 은행」 · 「예금주」 칸
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"

export const name = "6차 ④ 컴포넌트 통일 — 필수 * 접근 이름"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (user) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }
  /** 정확한 이름으로 잡히는가(* 붙으면 0개) */
  const exact = async (scope, role, names) => {
    const bad = []
    for (const n of names)
      if ((await scope.getByRole(role, { name: n, exact: true }).count()) !== 1)
        bad.push(`${role} 「${n}」`)
    return bad
  }

  await section("a 주문서", async () => {
    const { ctx, page } = await open("acc-hanbit")
    await openPage(page, `${base}/checkout`, { waitUntil: "load" })
    const bad = [
      ...(await exact(page, "textbox", ["받는 분", "연락처"])),
      ...(await exact(page, "radiogroup", ["결제 수단"])),
    ]
    const after = await page
      .locator("main .label--required")
      .first()
      .evaluate((l) => getComputedStyle(l, "::after").content)
    await ctx.close()
    if (!/\*/.test(after)) bad.push(`보이는 * 없음(${after})`)
    if (bad.length) throw new Error(`이름에 * 붙음 · ${bad.join(" · ")}`)
  })

  await section("b 가입", async () => {
    const { ctx, page } = await open(null)
    await openPage(page, `${base}/signup`, { waitUntil: "load" })
    const bad = await exact(page, "textbox", ["상호", "사업자등록번호"])
    await ctx.close()
    if (bad.length) throw new Error(`이름에 * 붙음 · ${bad.join(" · ")}`)
  })

  await section("c 환불 계좌 변경 창", async () => {
    const { ctx, page } = await open("acc-hanbit")
    await openPage(page, `${base}/my/orders/or-12`, { waitUntil: "load" })
    await press(page.locator("[data-command=refund-account]"))
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    const bad = [
      ...(await exact(dialog, "button", ["은행 선택 은행"])),
      ...(await exact(dialog, "textbox", ["예금주"])),
    ]
    await ctx.close()
    if (bad.length) throw new Error(`이름에 * 붙음 · ${bad.join(" · ")}`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "필수 * 접근 이름 — 주문서 · 가입 · 환불 계좌 창"
}
