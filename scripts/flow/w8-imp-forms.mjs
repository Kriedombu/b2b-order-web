// 동작 시험 — W8 개선 묶음 Y · 폼(F가-09 · N2-4 · F가-12 · F가-20 · D23 · N2-3). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// F가-09: 로그인 · 가입이 서버에서 거절되면 비밀번호 칸을 비운다(이메일 · 다른 칸은 그대로)
// N2-4 · F가-12 · F가-20: 가입 때 이메일 · 사업자번호가 이미 있으면 칸 밑 글에 설명(detail)과 「로그인 · 비밀번호 재설정」 링크
//   사업자번호 설명에 「이미 가입했거나 반려됐다면 로그인해 다시 신청」 뜻(lib/api/messages.ts BIZNO_TAKEN)
// D23: 로그인 화면에 「가입한 이메일이 기억나지 않으면 고객센터(전화)」 한 줄
// N2-3: 탈퇴 확인 창에 「개인정보 처리방침의 보유 기간이 지나면 파기」 한 줄
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { pickAddress } from "../lib/postcode.mjs"

export const name =
  "W8 개선 Y · 폼(비밀번호 비움 · 중복 안내 · 고객센터 · 파기)"

const PW = "test1234"
const CERT = {
  name: "사업자등록증.png",
  mimeType: "image/png",
  buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]),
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
  const open = async (user) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    if (user && !(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }

  await section("F가-09 로그인 실패 · D23 고객센터", async () => {
    const { ctx, page } = await open(null)
    await openPage(page, `${base}/login`, { waitUntil: "load" })
    const text = (await page.locator("main").innerText()).replace(/\s+/g, " ")
    await page
      .locator("[data-slot=login-submit]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await page.locator("input[name=email]").fill("hanbit@example.com")
    await page.locator("input[name=password]").fill("wrong-pass")
    await press(page.locator("[data-slot=login-submit]"))
    await page.locator("[data-slot=form-alert]").waitFor({ timeout: 8000 })
    const pw = await page.locator("input[name=password]").inputValue()
    const email = await page.locator("input[name=email]").inputValue()
    await ctx.close()
    if (pw !== "" || email !== "hanbit@example.com")
      failures.push(`로그인 실패 뒤 비밀번호 「${pw}」 · 이메일 「${email}」`)
    if (!/가입한 이메일이 기억나지 않으면[^.]*고객센터/.test(text))
      failures.push("로그인 화면에 고객센터 안내 줄 없음")
  })

  await section("F가-09 · N2-4 · F가-12 · F가-20 가입 중복", async () => {
    const { ctx, page } = await open(null)
    await openPage(page, `${base}/signup`, { waitUntil: "load" })
    await page
      .locator("[data-slot=signup-submit]:not([disabled])")
      .waitFor({ timeout: 8000 })
    const fill = (n, v) => page.locator(`[name=${n}]`).fill(v)
    const pws = async () =>
      `${await page.locator("[name=password]").inputValue()}/${await page.locator("[name=again]").inputValue()}`
    await fill("email", "hanbit@example.com")
    await fill("password", "newpass123")
    await fill("again", "newpass123")
    await fill("companyName", "중복상사")
    await fill("bizNo", "999-85-03456")
    await fill("ceo", "오중복")
    await fill("companyPhone", "02-000-0009")
    // 우편번호(계약 1.10.0 · 정책 ⑪ — 필수) · 읽기 전용이라 우편번호 찾기로(6차 고침 17)
    await pickAddress(page, page.locator("form:has(input[name=zip])"), {
      zip: "04500",
      address: "서울특별시 견본구 견본로 9",
    })
    await page.locator("input[type=file][name=bizCert]").setInputFiles(CERT)
    await fill("managerName", "오중복")
    await fill("managerPhone", "010-0000-0009")
    await fill("managerEmail", "dup@example.com")
    for (const box of await page
      .locator("[data-slot=agree]")
      .getByText(/에 동의합니다/)
      .all())
      await press(box)
    await press(page.locator("[data-slot=signup-submit]"))
    // 이메일 중복 — 칸 밑 글
    const emailField = page.locator("[name=email]")
    await page
      .getByText("이미 가입된 이메일", { exact: false })
      .first()
      .waitFor({ timeout: 8000 })
    const ed = await emailField.getAttribute("aria-describedby")
    const eText = ed
      ? (
          await page
            .locator(
              ed
                .split(" ")
                .map((i) => `[id="${i}"]`)
                .join(",")
            )
            .allInnerTexts()
        ).join(" ")
      : ""
    const eLinks = ed
      ? await page
          .locator(
            ed
              .split(" ")
              .map((i) => `[id="${i}"] a`)
              .join(",")
          )
          .evaluateAll((as) => as.map((a) => a.getAttribute("href")))
      : []
    const pwAfterEmail = await pws()
    // 사업자번호 중복
    await fill("email", "dup-new@example.com")
    await fill("password", "newpass123")
    await fill("again", "newpass123")
    const { ctx: hb } = await open("acc-hanbit")
    const bizNo = (await (await hb.request.get(`${base}/api/me`)).json())
      .company.bizNo
    await hb.close()
    await fill("bizNo", bizNo)
    await press(page.locator("[data-slot=signup-submit]"))
    await page
      .getByText("이미 가입된 사업자등록번호", { exact: false })
      .first()
      .waitFor({ timeout: 8000 })
    const bd = await page
      .locator("[name=bizNo]")
      .getAttribute("aria-describedby")
    const bText = bd
      ? (
          await page
            .locator(
              bd
                .split(" ")
                .map((i) => `[id="${i}"]`)
                .join(",")
            )
            .allInnerTexts()
        ).join(" ")
      : ""
    const bLinks = bd
      ? await page
          .locator(
            bd
              .split(" ")
              .map((i) => `[id="${i}"] a`)
              .join(",")
          )
          .evaluateAll((as) => as.map((a) => a.getAttribute("href")))
      : []
    const pwAfterBiz = await pws()
    await ctx.close()
    const bad = []
    if (pwAfterEmail !== "/")
      bad.push(`이메일 거절 뒤 비밀번호 「${pwAfterEmail}」`)
    if (pwAfterBiz !== "/")
      bad.push(`사업자번호 거절 뒤 비밀번호 「${pwAfterBiz}」`)
    if (!/로그인하거나/.test(eText))
      bad.push(`이메일 칸 글에 설명 없음(「${eText}」)`)
    if (!eLinks.includes("/login") || !eLinks.includes("/password-reset"))
      bad.push(`이메일 칸 링크 ${JSON.stringify(eLinks)}`)
    if (!/이미 가입했거나 반려됐다면 로그인해 다시 신청/.test(bText))
      bad.push(`사업자번호 칸 글에 설명 없음(「${bText}」)`)
    if (!bLinks.includes("/login") || !bLinks.includes("/password-reset"))
      bad.push(`사업자번호 칸 링크 ${JSON.stringify(bLinks)}`)
    if (bad.length) failures.push(bad.join(" · "))
  })

  await section("N2-3 탈퇴 창 파기 안내", async () => {
    const { ctx, page } = await open("acc-dawon")
    await openPage(page, `${base}/my/withdraw`, { waitUntil: "load" })
    await page
      .locator("[data-slot=withdraw-start]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await page.locator("input[name=password]").fill(PW)
    await press(page.locator("[data-slot=withdraw-start]"))
    const dialog = (await page.getByRole("alertdialog").innerText()).replace(
      /\s+/g,
      " "
    )
    await ctx.close()
    if (!/개인정보 처리방침의 보유 기간이 지나면 파기합니다/.test(dialog))
      failures.push(`탈퇴 창에 파기 안내 없음(「${dialog.slice(0, 80)}」)`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "로그인 · 가입 거절 뒤 비밀번호 비움 · 중복 안내 링크 · 고객센터 줄 · 파기 줄"
}
