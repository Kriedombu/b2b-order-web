// 동작 시험 — 계약 1.10.0 나 계정 · 화면 3: 계정 정보(회사 연락처 고치기 · 결정 ⑩ · 사업자번호 하이픈 F가-21 · 신청일 · 비밀번호 변경 다른 기기 안내 R21) · 탈퇴 건수(F가-17)
// check:flow가 scripts/flow/*.mjs를 읽어 돌린다. 계정 정보는 들어갈 때 비밀번호 다시 확인(계약 1.9.0) — API로 먼저 확인한다
// 1. 회사(사업자) 정보: 상호 · 사업자등록번호(000-00-00000) · 대표자 · 신청일은 읽기만 + 「바꾸려면 문의」 · 전화 · 우편번호 · 주소는 고치는 폼(우편번호 찾기)
// 2. 회사 연락처 저장 → 성공 알림 · API 같은 값 / 전화 꼴 틀림은 칸 밑 글 · 보내지 않음
// 3. 옛 계정(다온 — 우편번호 없음) — 우편번호 칸이 비어 있고 폼이 그려진다
// 4. 비밀번호 변경 — 「다른 기기에서는 로그아웃됩니다」 안내
// 5. 탈퇴(한빛 — 진행 중 주문) — 거절 알림에 진행 중 주문 건수(API 409 count와 같은 수)
import { logIn } from "../lib/login.mjs"
import { openPage, press, editSection } from "../lib/flow-ui.mjs"
import { pickAddress } from "../lib/postcode.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "1.10.0 계정 — 회사 연락처 · 사업자번호 · 신청일 · 다른 기기 안내 · 탈퇴 건수"

const PW = "test1234"
const ACTIVE = [
  "awaiting_payment",
  "paid",
  "preparing",
  "cancel_requested",
  "return_requested",
]

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (user, opts = {}) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
      ...opts,
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }
  const openAccount = async (user) => {
    const o = await open(user)
    await o.ctx.request.post(`${base}/api/me/reauth`, {
      data: { password: PW },
    })
    await openPage(o.page, `${base}/my/account`, { waitUntil: "load" })
    return o
  }

  await section("1 · 2. 한빛 — 회사 정보 · 연락처 고치기", async () => {
    const { ctx, page } = await openAccount("acc-hanbit")
    const me = await (await ctx.request.get(`${base}/api/me`)).json()
    const b = me.company.bizNo
    const dashed = `${b.slice(0, 3)}-${b.slice(3, 5)}-${b.slice(5)}`
    const year = new Date(me.appliedAt).getFullYear()
    const company = page.locator("[data-slot=company]")
    await company.waitFor({ timeout: 8000 })
    const text = (await company.innerText()).replace(/\s+/g, " ")
    const ask = (
      await page.locator("section[aria-labelledby=acc-company]").innerText()
    ).replace(/\s+/g, " ")
    const form = await editSection(page, "company")
    const values = {
      phone: await form.locator("input[name=phone]").inputValue(),
      zip: await form.locator("input[name=zip]").inputValue(),
      address: await form.locator("input[name=address]").inputValue(),
    }
    const find = await form.locator("[data-slot=postcode-find]").count()
    if (
      !text.includes(dashed) ||
      !text.includes(ko.appMyAccountPage.sincheongil) ||
      !text.includes(`${year}년`) ||
      !text.includes("한빛물산") ||
      !ask.includes("바꾸려면") ||
      values.phone !== me.company.phone ||
      values.zip !== "10010" ||
      values.address !== me.company.address ||
      !find
    )
      failures.push(
        `회사 정보 — 글 「${text.slice(0, 90)}」(사업자번호 ${dashed} · ${year}년) · 문의 안내 ${ask.includes("바꾸려면")} · 폼 ${JSON.stringify(values)} · 찾기 ${find}`
      )

    // 전화 꼴 틀림 — 칸 밑 글 · 보내지 않음
    let sent = 0
    page.on("request", (r) => {
      if (new URL(r.url()).pathname === "/api/me/company") sent++
    })
    await form.locator("input[name=phone]").fill("1234-5678")
    await press(form.locator("[data-slot=company-save]"))
    await page.waitForTimeout(500)
    const ids = await form
      .locator("input[name=phone]")
      .getAttribute("aria-describedby")
    const err = ids
      ? (
          await page
            .locator(
              ids
                .split(" ")
                .map((i) => `[id="${i}"]`)
                .join(",")
            )
            .allInnerTexts()
        ).join(" ")
      : ""
    if (!err.includes("0으로 시작") || sent)
      failures.push(`전화 꼴 — 칸 밑 「${err}」 · 보낸 요청 ${sent}`)

    // 저장
    await form.locator("input[name=phone]").fill("031-000-0099")
    await pickAddress(page, form, {
      zip: "10011",
      address: "경기도 김포시 견본로 13",
    })
    await press(form.locator("[data-slot=company-save]"))
    await page
      .locator(".toast-region .toast")
      .filter({
        hasText: ko.componentsAccountSettingsForms.hoesaYeonrakcheoreul,
      })
      .waitFor({ timeout: 8000 })
    const after = await (await ctx.request.get(`${base}/api/me`)).json()
    await ctx.close()
    if (
      after.company.phone !== "031-000-0099" ||
      after.company.zip !== "10011" ||
      after.company.address !== "경기도 김포시 견본로 13" ||
      after.company.name !== "한빛물산"
    )
      failures.push(`저장 — API ${JSON.stringify(after.company)}`)
  })

  await section("3. 다온(옛 계정 — 우편번호 없음)", async () => {
    const { ctx, page } = await openAccount("acc-dawon")
    const form = await editSection(page, "company")
    const zip = await form.locator("input[name=zip]").inputValue()
    await ctx.close()
    if (zip !== "") failures.push(`다온 우편번호 칸 「${zip}」(기대 빈 칸)`)
  })

  await section("4. 비밀번호 변경 — 다른 기기 안내", async () => {
    const { ctx, page } = await openAccount("acc-hanbit")
    const pw = page.locator("section[aria-labelledby=acc-password]")
    await pw.waitFor({ timeout: 8000 })
    const text = (await pw.innerText()).replace(/\s+/g, " ")
    // 6차 #1: 맨 아래 구역 · 처음엔 칸 없음 → 「수정」 → 칸 둘 → 「취소」 → 다시 칸 없음
    const last = await page.evaluate(() => {
      const all = [
        ...document.querySelectorAll("main section[aria-labelledby]"),
      ]
      return all.at(-1)?.getAttribute("aria-labelledby")
    })
    const before = await pw.locator("input[type=password]").count()
    const form = await editSection(page, "password")
    const opened = await form.locator("input[type=password]").count()
    await press(form.locator("[data-slot=section-cancel]"))
    await pw.locator("[data-slot=section-edit]").waitFor({ timeout: 8000 })
    const after = await pw.locator("input[type=password]").count()
    await ctx.close()
    if (!text.includes("다른 기기에서는 로그아웃됩니다"))
      failures.push(`비밀번호 변경 안내 없음 — 「${text.slice(0, 60)}」`)
    if (last !== "acc-password" || before || opened !== 2 || after)
      failures.push(
        `비밀번호 구역 — 맨 아래 「${last}」 · 처음 칸 ${before} · 수정 칸 ${opened} · 취소 뒤 칸 ${after}`
      )
  })

  await section("5. 탈퇴 — 진행 중 주문 건수", async () => {
    const { ctx, page } = await open("acc-hanbit")
    const list = await (
      await ctx.request.get(`${base}/api/orders?size=48`)
    ).json()
    const count = list.items.filter((o) => ACTIVE.includes(o.status)).length
    await openPage(page, `${base}/my/withdraw`, { waitUntil: "load" })
    await page
      .locator("[data-slot=withdraw-start]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await page.locator("input[name=password]").fill(PW)
    await press(page.locator("[data-slot=withdraw-start]"))
    await press(page.locator("[data-slot=withdraw-confirm]"))
    const result = page.locator("[data-slot=form-result]")
    await result.waitFor({ timeout: 8000 })
    const text = (await result.innerText()).replace(/\s+/g, " ")
    await ctx.close()
    if (!count || !text.includes(`진행 중인 주문 ${count}건`))
      failures.push(
        `탈퇴 건수 — 알림 「${text.slice(0, 80)}」(기대 ${count}건)`
      )
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "회사 정보(하이픈 · 신청일 · 문의 안내) · 연락처 고치기(전화 꼴 · 저장) · 옛 계정 · 다른 기기 안내 · 탈퇴 건수"
}
