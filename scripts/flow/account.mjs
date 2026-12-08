// 동작 시험 — 계정 묶음(W1 단위 13): U21 로그인 · U19 가입 · U20 가입 상태 · U22 비밀번호 재설정 · U17 회사 정보 · U18 세금계산서 · U26 탈퇴 · 로그아웃
// check:flow가 scripts/flow/*.mjs를 읽어 돌린다. 목 계정 비밀번호는 모두 test1234
// 1. 로그인: 틀림 → 알림 · 맞으면 ?next=로(검수 2-3) · 머리글 보조 줄이 회사 이름 · 다른 사이트 주소(//…)는 첫 화면으로(열린 리디렉션 막기)
// 2. 가입: 화면이 붙기 전 적은 글이 남는다 · 사업자번호 검증 숫자 · 이미 있는 이메일 · 이미 가입된 사업자번호(서버 거절이 그 칸 밑에) → 고쳐 신청 → 가입 상태(대기) · API 대기
//    이미 가입된 사업자번호 제목은 백엔드 판이면 백엔드 사본을 읽는다 — 사본을 복사하기 전에도 돌게 앞부분만 본다(백엔드 src/messages.ts · check:copies가 사본을 본다)
// 3. 반려(미래): 사유 + 다시 신청(파일) → 대기
// 4. 비밀번호 재설정(새봄): 요청 → 메일 링크 → 새 비밀번호 → 그 비밀번호로 로그인
// 5. 회사 정보(한빛): 담당자 연락처 저장 = API · 지금 비밀번호 틀림 → 사유
// 6. 세금계산서(다온): 아직 없음 → 업태 · 종목을 적어 저장 = API
// 7. 탈퇴: 한빛은 진행 중 주문 → 사유 + 주문 내역 링크 / 2에서 가입한 계정은 확인 창 → 탈퇴 → 첫 화면 안내 · 세션 끝
// 8. 로그아웃(다온 · 머리글 계정 메뉴 — 어느 화면에서든) → 첫 화면 · 세션 끝
import { logIn } from "../lib/login.mjs"
import { openPage, press, editSection } from "../lib/flow-ui.mjs"
import { pickAddress } from "../lib/postcode.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "계정 묶음(로그인 · 가입 · 가입 상태 · 재설정 · 회사 정보 · 세금계산서 · 탈퇴 · 로그아웃)"

const PW = "test1234"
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
// 사업자등록증 견본 — PNG 서명 8바이트 + 몇 바이트(계약 1.6.0 — 이미지만 · 형식은 내용으로 판정)
const CERT = {
  name: "사업자등록증.png",
  mimeType: "image/png",
  buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]),
}
const ready = (page, slot) =>
  page.locator(`[data-slot=${slot}]:not([disabled])`).waitFor({ timeout: 8000 })

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const me = async (ctx) => {
    const r = await ctx.request.get(`${base}/api/me`)
    return r.ok() ? r.json() : { status: r.status() }
  }

  await section("1. 로그인", async () => {
    const { ctx, page } = await open(browser, base, null)
    await openPage(page, `${base}/login?next=/my/orders`, { waitUntil: "load" })
    await ready(page, "login-submit")
    await page.locator("input[name=email]").fill("hanbit@example.com")
    await page.locator("input[name=password]").fill("wrong-pass")
    await press(page.locator("[data-slot=login-submit]"))
    const alert = page.locator("[data-slot=form-alert]")
    await alert.waitFor({ timeout: 8000 })
    const wrong = await alert.innerText()
    await page.locator("input[name=password]").fill(PW)
    await press(page.locator("[data-slot=login-submit]"))
    await page.waitForURL(/\/my\/orders$/, { timeout: 8000 })
    // 옮긴 뒤 화면을 다시 읽어야 머리글이 바뀐다 — 계정 메뉴 단추 이름에 회사 이름이 나오기를 기다린다
    const trig = page
      .locator("header [data-slot=account-trigger]")
      .filter({ visible: true })
    await page
      .locator('header [data-slot=account-trigger][aria-label^="한빛물산 님"]')
      .first()
      .waitFor({ timeout: 8000 })
      .catch(() => {})
    const utility = (await trig.getAttribute("aria-label")) ?? ""
    await ctx.close()
    const { ctx: c2, page: p2 } = await open(browser, base, null)
    await openPage(p2, `${base}/login?next=//evil.example/x`, {
      waitUntil: "load",
    })
    await ready(p2, "login-submit")
    await p2.locator("input[name=email]").fill("dawon@example.com")
    await p2.locator("input[name=password]").fill(PW)
    await press(p2.locator("[data-slot=login-submit]"))
    await p2.waitForURL((u) => u.pathname === "/", { timeout: 8000 })
    const host = new URL(p2.url()).host
    await c2.close()
    if (
      !wrong.includes("로그인하지 못했습니다") ||
      !utility.startsWith("한빛물산 님") ||
      host !== new URL(base).host
    )
      failures.push(
        `로그인: 틀림 「${wrong.replace(/\s+/g, " ").slice(0, 40)}」 · 로그인 뒤 계정 메뉴 이름 「${utility}」 · 다른 사이트 next 뒤 ${host}`
      )
  })

  const { ctx: newCtx, page: np } = await open(browser, base, null)
  await section("2. 가입", async () => {
    // 화면이 붙기 전에 적은 글이 남는다(처음 값만 주는 칸 — components/kit/form-field.tsx)
    let release
    const gate = new Promise((r) => (release = r))
    await np.route(/\/_next\/static\/chunks\/.*\.js/, async (r) => {
      await gate
      await r.continue()
    })
    // openPage(하이드레이션 기다림 — scripts/lib/flow-ui.mjs)가 아니라 page.goto: 이 절은 JS 조각을 일부러 막고 하이드레이션 **전에** 칸에 쓴다.
    // openPage는 조각 자료(self.__next_f)가 생기면 하이드레이션을 기다리는데, 막힌 조각은 위 release()가 풀 때까지 안 와 30초 교착이 된다(W6 재검토 WR-03)
    await np.goto(`${base}/signup`, { waitUntil: "commit" })
    await np.locator("input[name=companyName]").waitFor({ timeout: 8000 })
    await np.locator("input[name=companyName]").fill("새길상사")
    release()
    await ready(np, "signup-submit")
    await np.unroute(/\/_next\/static\/chunks\/.*\.js/)
    await np.waitForTimeout(300)
    const kept = await np.locator("input[name=companyName]").inputValue()

    const fill = async (name, v) => np.locator(`[name=${name}]`).fill(v)
    await fill("email", "hanbit@example.com")
    await fill("password", "newpass123")
    await fill("again", "newpass123")
    await fill("bizNo", "999-85-03450") // 검증 숫자 틀림(맞는 값은 9998503456)
    await fill("ceo", "오새길")
    await fill("companyPhone", "02-000-0005")
    // 우편번호(계약 1.10.0 · 정책 ⑪ — 필수) · 읽기 전용이라 우편번호 찾기로(6차 고침 17)
    await pickAddress(np, np.locator("form:has(input[name=zip])"), {
      zip: "04500",
      address: "서울특별시 견본구 견본로 1",
    })
    await np.locator("input[type=file][name=bizCert]").setInputFiles(CERT)
    await fill("managerName", "오새길")
    await fill("managerPhone", "010-0000-0005")
    await fill("managerEmail", "newco@example.com")
    // HeroUI 체크박스의 진짜 input은 감춰져 있다 — 글을 누른다
    for (const box of await np
      .locator("[data-slot=agree]")
      .getByText(/에 동의합니다/)
      .all())
      await press(box)
    await press(np.locator("[data-slot=signup-submit]"))
    const bizErr = await np
      .getByText(ko.componentsAccountSignupForm.saeopjadeungrokbeonhoga)
      .count()
    await fill("bizNo", "999-85-03456")
    await press(np.locator("[data-slot=signup-submit]"))
    const emailErr = np.getByText("이미 가입된 이메일", { exact: false })
    await emailErr.waitFor({ timeout: 8000 })
    // 서버가 거절하면 비밀번호 두 칸이 비워진다(W8 개선 F가-09) — 다시 적는다
    await fill("email", "newco@example.com")
    await fill("password", "newpass123")
    await fill("again", "newpass123")
    const { ctx: hb } = await open(browser, base, "acc-hanbit")
    await fill("bizNo", (await me(hb)).company.bizNo)
    await hb.close()
    await press(np.locator("[data-slot=signup-submit]"))
    await np
      .getByText(
        process.env.API_BACKEND_URL
          ? /이미 가입된 사업자/
          : /^이미 가입된 사업자등록번호입니다$/
      )
      .waitFor({ timeout: 8000 })
    await fill("bizNo", "999-85-03456")
    await fill("password", "newpass123")
    await fill("again", "newpass123")
    await press(np.locator("[data-slot=signup-submit]"))
    await np.waitForURL(/\/my\/status$/, { timeout: 8000 })
    await np.locator("[data-slot=status-pending]").waitFor({ timeout: 8000 })
    const m = await me(newCtx)
    if (
      kept !== "새길상사" ||
      !bizErr ||
      m.status !== "pending" ||
      m.company?.bizNo !== "9998503456"
    )
      failures.push(
        `가입: 붙기 전 상호 「${kept}」 · 사업자번호 사유 ${bizErr} · API ${m.status} · ${m.company?.bizNo}`
      )
  })

  await section("3. 반려 → 다시 신청", async () => {
    const { ctx, page } = await open(browser, base, "acc-mirae")
    await openPage(page, `${base}/my/status`, { waitUntil: "load" })
    const reason = await page.locator("[data-slot=status-rejected]").innerText()
    await ready(page, "resubmit")
    await page.locator("input[type=file][name=bizCert]").setInputFiles(CERT)
    await press(page.locator("[data-slot=resubmit]"))
    await page.locator("[data-slot=status-pending]").waitFor({ timeout: 8000 })
    const m = await me(ctx)
    await ctx.close()
    if (!reason.includes(ko.appMyOrdersIdPage.sayu) || m.status !== "pending")
      failures.push(
        `다시 신청: 사유 「${reason.slice(0, 30)}」 · API ${m.status}`
      )
  })

  await section("4. 비밀번호 재설정", async () => {
    const { ctx, page } = await open(browser, base, null)
    await openPage(page, `${base}/password-reset`, { waitUntil: "load" })
    await page.locator("input[name=email]").fill("saebom@example.com")
    await press(
      page.getByRole("button", {
        name: ko.componentsAccountAuthForms.jaeseoljeongRingkeuBatgi,
      })
    )
    await page.locator("[data-slot=reset-sent]").waitFor({ timeout: 8000 })
    const mails = await (
      await ctx.request.get(`${base}/api/review/mails`)
    ).json()
    const link = mails
      .filter((m) => m.to === "saebom@example.com")
      .at(-1)
      ?.body.match(/\/password-reset\?token=[\w-]+/)?.[0]
    await openPage(page, base + link, { waitUntil: "load" })
    await page.locator("input[name=password]").fill("saebom-new1")
    await page.locator("input[name=again]").fill("saebom-new1")
    await press(
      page.getByRole("button", { name: ko.common.bimilbeonhoByeongyeong })
    )
    await page.locator("[data-slot=reset-done]").waitFor({ timeout: 8000 })
    const r = await ctx.request.post(`${base}/api/auth/login`, {
      data: { email: "saebom@example.com", password: "saebom-new1" },
    })
    await ctx.close()
    if (!link || r.status() !== 200)
      failures.push(
        `재설정: 메일 링크 ${link} · 새 비밀번호 로그인 ${r.status()}`
      )
  })

  await section("5. 회사 정보", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit")
    // 계약 1.9.0 — 담당자 정보 저장은 비밀번호 다시 확인 뒤 10분 안에만. 확인 화면은 다음 커밋(손 시험 ⑤-1) — 여기서는 API로 먼저 확인한다
    await ctx.request.post(`${base}/api/me/reauth`, { data: { password: PW } })
    await openPage(page, `${base}/my/account`, { waitUntil: "load" })
    const manager = await editSection(page, "manager")
    await manager.locator("input[name=phone]").fill("010-9999-0001")
    await press(
      manager.getByRole("button", {
        name: ko.componentsAccountSettingsForms.damdangjaJeongboJeojang,
      })
    )
    await page
      .locator(".toast-region .toast")
      .filter({
        hasText: ko.componentsAccountSettingsForms.damdangjaJeongboreul,
      })
      .waitFor({ timeout: 8000 })
    const m = await me(ctx)
    const company = await page.locator("[data-slot=company]").innerText()
    await ctx.close()
    if (m.manager?.phone !== "010-9999-0001" || !company.includes("한빛물산"))
      failures.push(
        `회사 정보: 연락처 ${m.manager?.phone} · 회사 칸 ${company.includes("한빛물산")}`
      )
  })

  await section("6. 세금계산서", async () => {
    const { ctx, page } = await open(browser, base, "acc-dawon")
    await openPage(page, `${base}/my/tax-info`, { waitUntil: "load" })
    const empty = await page.locator("[data-slot=tax-empty]").count()
    await page.locator("input[name=businessType]").fill("도소매")
    await page.locator("input[name=businessItem]").fill("포장재")
    await press(page.locator("[data-slot=tax-save]"))
    await page
      .locator(".toast-region .toast")
      .filter({
        hasText: ko.componentsAccountSettingsForms.segeumgyesanseoJeongboreul,
      })
      .waitFor({ timeout: 8000 })
    const saved = await (
      await ctx.request.get(`${base}/api/me/tax-info`)
    ).json()
    await ctx.close()
    if (
      !empty ||
      saved?.businessItem !== "포장재" ||
      saved?.companyName !== "다온유통"
    )
      failures.push(
        `세금계산서: 없음 안내 ${empty} · 저장 ${JSON.stringify(saved)}`
      )
  })

  await section("7. 탈퇴", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit")
    await openPage(page, `${base}/my/withdraw`, { waitUntil: "load" })
    await ready(page, "withdraw-start")
    await page.locator("input[name=password]").fill(PW)
    await press(page.locator("[data-slot=withdraw-start]"))
    await press(page.locator("[data-slot=withdraw-confirm]"))
    const err = page.locator("[data-slot=form-result]")
    await err.waitFor({ timeout: 8000 })
    const link = await err.locator('a[href="/my/orders"]').count()
    const still = (await me(ctx)).status
    await ctx.close()

    await openPage(np, `${base}/my/withdraw`, { waitUntil: "load" })
    await ready(np, "withdraw-start")
    await np.locator("input[name=password]").fill("newpass123")
    await press(np.locator("[data-slot=withdraw-start]"))
    const dialog = await np.getByRole("alertdialog").innerText()
    await press(np.locator("[data-slot=withdraw-confirm]"))
    await np.waitForURL(/\/\?withdrawn=1$/, { timeout: 8000 })
    const note = await np.locator("[data-slot=withdrawn]").count()
    const after = (await me(newCtx)).status
    if (
      !link ||
      still !== "approved" ||
      !dialog.includes("되돌릴 수 없습니다") ||
      !note ||
      after !== 401
    )
      failures.push(
        `탈퇴: 한빛 주문 링크 ${link} · 한빛 ${still} · 확인 창 「${dialog.replace(/\s+/g, " ").slice(0, 30)}」 · 첫 화면 안내 ${note} · 탈퇴 뒤 /me ${after}`
      )
  })
  await newCtx.close()

  await section("8. 로그아웃", async () => {
    const { ctx, page } = await open(browser, base, "acc-dawon")
    // 마이페이지에 가지 않고 어느 화면에서든 머리글 계정 메뉴로(W2 판정 1회차 4번)
    await openPage(page, `${base}/products`, { waitUntil: "load" })
    await press(
      page
        .locator("header [data-slot=account-trigger]")
        .filter({ visible: true })
    )
    await press(
      page.getByRole("menuitem", {
        name: ko.componentsAccountSettingsForms.rogeuaut,
      })
    )
    await page.waitForURL((u) => u.pathname === "/", { timeout: 8000 })
    const after = (await me(ctx)).status
    await ctx.close()
    if (after !== 401) failures.push(`로그아웃 뒤 /me ${after}`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "로그인 · next · 열린 리디렉션 막기 · 가입(붙기 전 입력 · 사업자번호 · 이메일 거절) · 다시 신청 · 재설정 · 회사 정보 · 세금계산서 · 탈퇴 · 로그아웃"
}
