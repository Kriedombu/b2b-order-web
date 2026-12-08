// 동작 시험 — 계약 1.10.0 나 계정 · 화면 2: 가입 우편번호(정책 ⑪) · 전화 꼴 화면 검사(정책 ⑮) · 가입 상태 「신청 취소」(정책 ⑬ · cancelSignup)
// check:flow가 scripts/flow/*.mjs를 읽어 돌린다. 카카오 우편번호 스크립트는 page.route로 가로챈다(외부 네트워크에 기대지 않음 — w8-imp-postcode.mjs와 같은 가짜)
// 1. 가입 화면에 우편번호 칸 + 「우편번호 찾기」(주문서와 같은 부품) — 고르면 우편번호 · 사업장 주소가 채워진다
// 2. 회사 전화 · 담당자 연락처 · 우편번호를 화면에서 먼저 본다 — 틀리면 칸 밑 글 · 서버로 보내지 않는다
// 3. 우편번호까지 적어 가입 → 가입 상태 · API company.zip
// 4. 가입 상태(대기) 「가입 신청 취소」 → 확인 창 → 취소 → 로그아웃 · 가입 화면 안내 · /me 401
// 5. 반려 계정(미래) — 다시 신청 칸에 우편번호(지금 값) · 「가입 신청 취소」 단추
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { pickAddress } from "../lib/postcode.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "1.10.0 계정 — 가입 우편번호 · 전화 꼴 · 신청 취소"

const KAKAO = "https://t1.kakaocdn.net/**"
const FAKE = `window.daum = { Postcode: function (o) { this.open = function () { o.oncomplete({ zonecode: "06236", roadAddress: "서울 강남구 테헤란로 1", jibunAddress: "서울 강남구 역삼동 1", userSelectedType: "R", buildingName: "" }) } } }`
// 사업자등록증 견본 — PNG 서명 8바이트 + 몇 바이트(계약 1.6.0)
const CERT = {
  name: "사업자등록증.png",
  mimeType: "image/png",
  buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]),
}
/** 사업자등록번호 — 앞 9자리 + 검증 숫자(목 데이터 build.mjs와 같은 규칙) */
function bizNo(first9) {
  const d = first9.split("").map(Number)
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5]
  let sum = d.reduce((a, n, i) => a + n * w[i], 0)
  sum += Math.floor((d[8] * 5) / 10)
  return first9 + ((10 - (sum % 10)) % 10)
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
  const openSignup = async (page) => {
    await openPage(page, `${base}/signup`, { waitUntil: "load" })
    await page
      .locator("[data-slot=signup-submit]:not([disabled])")
      .waitFor({ timeout: 8000 })
  }
  /** 칸 밑 글(aria-describedby) */
  const describedBy = async (page, name) => {
    const ids = await page
      .locator(`[name=${name}]`)
      .getAttribute("aria-describedby")
    if (!ids) return ""
    return (
      await page
        .locator(
          ids
            .split(" ")
            .map((i) => `[id="${i}"]`)
            .join(",")
        )
        .allInnerTexts()
    ).join(" ")
  }

  await section("1. 가입 — 우편번호 칸 · 찾기 단추 · 칸 채움", async () => {
    const { ctx, page } = await open(null)
    await page.route(KAKAO, (r) =>
      r.fulfill({
        status: 200,
        contentType: "application/javascript",
        body: FAKE,
      })
    )
    await openSignup(page)
    const form = page.locator("form[aria-label='거래처 가입']")
    const zip = form.locator("input[name=zip]")
    if (!(await zip.count())) throw new Error("우편번호 칸 없음")
    const label = await zip.evaluate(
      (el) => el.labels?.[0]?.textContent.trim() ?? ""
    )
    const btn = form.locator("[data-slot=postcode-find]")
    if (!(await btn.count())) throw new Error("「우편번호 찾기」 단추 없음")
    await press(btn)
    await page
      .waitForFunction(
        () => document.querySelector("input[name=zip]")?.value === "06236",
        null,
        { timeout: 8000 }
      )
      .catch(() => {})
    const z = await zip.inputValue()
    const addr = await form.locator("input[name=address]").inputValue()
    await ctx.close()
    if (
      !label.startsWith(ko.componentsCheckoutCheckoutForm.upyeonbeonho) ||
      z !== "06236" ||
      !addr.startsWith("서울 강남구 테헤란로 1")
    )
      failures.push(
        `가입 우편번호 — 이름 「${label}」 · 채운 값 「${z}」 · 주소 「${addr}」`
      )
  })

  await section(
    "2. 가입 — 전화 · 우편번호 화면 검사(서버로 보내지 않음)",
    async () => {
      const { ctx, page } = await open(null)
      let sent = 0
      page.on("request", (r) => {
        if (new URL(r.url()).pathname === "/api/signup") sent++
      })
      await openSignup(page)
      const fill = (n, v) => page.locator(`[name=${n}]`).fill(v)
      await fill("email", "phoneco@example.com")
      await fill("password", "newpass123")
      await fill("again", "newpass123")
      await fill("companyName", "전화상사")
      await fill("bizNo", bizNo("999890567"))
      await fill("ceo", "오전화")
      await fill("companyPhone", "1588-0000")
      // 우편번호 · 주소는 비운 채(읽기 전용 — 6차 고침 17)
      await page.locator("input[type=file][name=bizCert]").setInputFiles(CERT)
      await fill("managerName", "오전화")
      await fill("managerPhone", "010-0000")
      await fill("managerEmail", "phoneco@example.com")
      for (const box of await page
        .locator("[data-slot=agree]")
        .getByText(/에 동의합니다/)
        .all())
        await press(box)
      await press(page.locator("[data-slot=signup-submit]"))
      await page.waitForTimeout(600)
      const company = await describedBy(page, "companyPhone")
      const manager = await describedBy(page, "managerPhone")
      const zip = await describedBy(page, "zip")
      await ctx.close()
      if (
        !company.includes("0으로 시작") ||
        !manager.includes("0으로 시작") ||
        !zip.includes(ko.componentsCheckoutCheckoutForm.upyeonbeonho) ||
        sent
      )
        failures.push(
          `화면 검사 — 회사 전화 「${company}」 · 담당자 「${manager}」 · 우편번호 「${zip}」 · 보낸 가입 ${sent}`
        )
    }
  )

  await section(
    "3 · 4. 우편번호까지 가입 → 가입 상태 → 신청 취소",
    async () => {
      const { ctx, page } = await open(null)
      await openSignup(page)
      const fill = (n, v) => page.locator(`[name=${n}]`).fill(v)
      await fill("email", "zipco@example.com")
      await fill("password", "newpass123")
      await fill("again", "newpass123")
      await fill("companyName", "우편상사")
      await fill("bizNo", bizNo("999890567"))
      await fill("ceo", "오우편")
      await fill("companyPhone", "0212345678")
      await pickAddress(page, page.locator("form[aria-label='거래처 가입']"), {
        zip: "04500",
        address: "서울특별시 견본구 견본로 4",
      })
      await page.locator("input[type=file][name=bizCert]").setInputFiles(CERT)
      await fill("managerName", "오우편")
      await fill("managerPhone", "01000000010")
      await fill("managerEmail", "zipco@example.com")
      for (const box of await page
        .locator("[data-slot=agree]")
        .getByText(/에 동의합니다/)
        .all())
        await press(box)
      await press(page.locator("[data-slot=signup-submit]"))
      await page.waitForURL(/\/my\/status$/, { timeout: 8000 })
      await page
        .locator("[data-slot=status-pending]")
        .waitFor({ timeout: 8000 })
      const me = await (await ctx.request.get(`${base}/api/me`)).json()
      if (me.company?.zip !== "04500" || me.status !== "pending")
        failures.push(`가입 — API zip ${me.company?.zip} · ${me.status}`)

      const cancel = page.locator("[data-slot=signup-cancel]")
      await cancel.waitFor({ timeout: 8000 })
      const cancelName = (await cancel.innerText()).trim()
      await press(cancel)
      const dialog = page.getByRole("alertdialog")
      await dialog.waitFor({ timeout: 8000 })
      const dialogText = (await dialog.innerText()).replace(/\s+/g, " ")
      await press(page.locator("[data-slot=signup-cancel-confirm]"))
      // 취소 뒤 첫 화면 + 알림(6차 고침 22 — 전: /signup?canceled=1 맨 위 한 줄)
      await page.waitForURL((u) => u.pathname === "/" && !u.search, {
        timeout: 8000,
      })
      const note = page
        .locator(".toast-region .toast")
        .filter({ hasText: "가입 신청을 취소했습니다" })
      await note.waitFor({ timeout: 8000 }).catch(() => {})
      const noteText = (await note.count()) ? await note.innerText() : ""
      const after = (await ctx.request.get(`${base}/api/me`)).status()
      await ctx.close()
      if (
        cancelName !== ko.componentsAccountSignupCancel.gaipSincheongChwiso ||
        !dialogText.includes("되돌릴 수 없습니다") ||
        !noteText.includes(
          "같은 이메일 · 사업자등록번호로 다시 가입할 수 있습니다"
        ) ||
        after !== 401
      )
        failures.push(
          `신청 취소 — 단추 「${cancelName}」 · 확인 창 「${dialogText.slice(0, 50)}」 · 안내 「${noteText}」 · 뒤 /me ${after}`
        )
    }
  )

  await section(
    "5. 반려 계정 — 다시 신청 우편번호 · 신청 취소 단추",
    async () => {
      const { ctx, page } = await open("acc-mirae")
      await openPage(page, `${base}/my/status`, { waitUntil: "load" })
      await page
        .locator("[data-slot=resubmit]:not([disabled])")
        .waitFor({ timeout: 8000 })
      const form = page.locator("form[aria-label='재신청']")
      const zip = (await form.locator("input[name=zip]").count())
        ? await form.locator("input[name=zip]").inputValue()
        : null
      const find = await form.locator("[data-slot=postcode-find]").count()
      const cancel = await page.locator("[data-slot=signup-cancel]").count()
      await ctx.close()
      if (zip !== "31100" || !find || !cancel)
        failures.push(
          `반려 — 다시 신청 우편번호 「${zip}」 · 찾기 ${find} · 신청 취소 ${cancel}`
        )
    }
  )

  if (failures.length) throw new Error(failures.join(" / "))
  return "가입 우편번호 칸 · 찾기 · 전화 꼴 화면 검사 · 우편번호 가입 · 신청 취소(대기) · 반려 다시 신청 우편번호"
}
