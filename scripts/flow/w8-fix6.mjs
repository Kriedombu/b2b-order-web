// 동작 시험 — 6차 고침 사이클 ① 결함(사용자 웹 · 2026-11-14 — 6차 고침 번호). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 15 (6차 #6에서 머리글 검색 칸을 빼 지움) 머리글 검색칸: 스크롤을 내린 채 마우스로 누르거나 Tab으로 들어가 입력해도 scrollY가 그대로(크롬 마우스 글자마다 −85 · 크롬 Tab 1060 → 184 · 웹킷 Tab −86 이었다)
//    마우스는 page.mouse(좌표 — Playwright click은 누르기 전에 스스로 스크롤해 사람 손과 다르다) · Tab은 앞 요소에 preventScroll 초점 뒤 Tab
//    폭 1280(1084 내림) · 390(60 내림 — 좁은 폭 검색칸은 64px 넘게 내리면 접혀 닿지 않는다)
// 4+ 주문 상세 「취소 요청」 · 「담당자 취소」 칸: 이름 칸이 5.5rem 고정이라 두 글자 이름 뒤로 값이 약 80px 떨어졌다 → 이름 폭(그 칸에서 가장 긴 이름)
//    · 이름 글 끝 → 값 글 시작이 가장 가까운 줄에서 12px(±1) — 360 · 1280 · 카드 반품 요청 or-11(요청 · 사유) · 담당자 취소(state=staff-canceled)
// 10 메일 받는 주소(백엔드 레포와 같은 규칙): 거래 알림(가입 신청 접수 · 승인 · 주문 접수 · 입금 확인 · 견적서 도착) = 담당자 이메일(「알림 받을 이메일」) ·
//    비밀번호 재설정 = 로그인 이메일. 목 데이터는 두 주소가 같아 판정 표(잠금)로는 가르지 못한다 — 여기서 담당자 이메일을 다르게 두고 잰다
// 11 로그인 거절 알림 밑 링크(「비밀번호 재설정」 · 정지 「고객센터」 · 탈퇴 「가입하기」): 알림 제목과 같은 크기(14px) · 굵기는 글 링크 한 꼴 600(6차 결과 #3 — 그 전 「제목보다 굵지 않음」 · 처음 16px · 600)
// 16 판매 중지 상품 상세(주소로 바로 들어와도): 들어온 길과 상관없는 글 「현재 판매하지 않는 상품입니다」 + 「같은 카테고리의 다른 상품을 찾아 주십시오」 + 「(카테고리) 상품 보기」 링크
// 29 송장번호 복사: 버튼 옆 글(flex-wrap으로 줄바꿈) 대신 알림(토스트) 「송장번호를 복사했습니다」 · 버튼 옆 글 칸 없음
// 18 저장 알림: /my/account 회사 연락처 저장 — 폼 위 성공 알림 대신 알림(토스트) · 저장 버튼 자리가 움직이지 않음
import { AGREED } from "../lib/agreements.mjs"
import { logIn } from "../lib/login.mjs"
import { openPage, press, editSection } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

/** dl 안 이름 · 값 줄마다 「이름 글 끝 → 값 글 시작」(px) — 글자 자체의 끝을 잰다(칸 폭이 아니라) */
export const nameGaps = (dl) =>
  dl.evaluate((el) => {
    const textBox = (node) => {
      const r = document.createRange()
      r.selectNodeContents(node)
      return r.getBoundingClientRect()
    }
    return [...el.querySelectorAll(":scope > dt")].map((dt) => {
      let dd = dt.nextElementSibling
      while (dd && dd.tagName !== "DD") dd = dd.nextElementSibling
      return {
        name: dt.textContent.trim(),
        gap: Math.round((textBox(dd).left - textBox(dt).right) * 10) / 10,
      }
    })
  })

export const name = "6차 고침 ① 결함(사용자 웹)"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }

  // 15 머리글 검색칸 스크롤 — 6차 #6(2026-11-15)에서 머리글 검색 칸을 빼 잴 칸이 없다(머리글 검색 칸 없음은 w8-review4 「5」 · header 「4」 · w8-111-search 「S1」)

  for (const width of [360, 1280])
    for (const [label, path] of [
      ["반품 요청 or-11", "/my/orders/or-11"],
      [
        ko.appMyOrdersIdPage.damdangjaChwiso,
        "/my/orders/or-11?state=staff-canceled",
      ],
      ["취소 요청 or-10", "/my/orders/or-10"],
    ])
      await section(`4+ ${label} ${width}`, async () => {
        const ctx = await browser.newContext({
          viewport: { width, height: 900 },
          locale: "ko-KR",
        })
        try {
          if (!(await logIn(ctx, base, "acc-hanbit")))
            throw new Error("시험 로그인이 404 — 검토 빌드인가")
          const page = await ctx.newPage()
          await openPage(page, `${base}${path}`, { waitUntil: "load" })
          const gaps = await nameGaps(page.locator("[data-slot=claim] dl"))
          const min = Math.min(...gaps.map((g) => g.gap))
          if (Math.abs(min - 12) > 1)
            throw new Error(
              `가장 가까운 줄 ${min}px(기대 12) — ${gaps.map((g) => `${g.name} ${g.gap}`).join(" · ")}`
            )
        } finally {
          await ctx.close()
        }
      })

  await section("10 메일 받는 주소", async () => {
    const ctx = await browser.newContext({ locale: "ko-KR" })
    try {
      if (!(await logIn(ctx, base, "acc-hanbit")))
        throw new Error("시험 로그인이 404 — 검토 빌드인가")
      const req = ctx.request
      const post = async (path, data, want = [200, 201, 202, 204]) => {
        const r = await req.post(`${base}${path}`, { data })
        if (!want.includes(r.status()))
          throw new Error(
            `${path} → ${r.status()} ${(await r.text()).slice(0, 120)}`
          )
        return r.status() === 204 ? null : r.json().catch(() => null)
      }
      const mails = async () =>
        (await (await req.get(`${base}/api/review/mails`)).json()).map(
          (m) => `${m.to} | ${m.subject}`
        )
      const ALERT = "alert-hanbit@example.com"
      const LOGIN = "hanbit@example.com"
      // 담당자 이메일만 바꾼다(계정 정보 — 비밀번호 다시 확인 뒤)
      await post("/api/me/reauth", { password: "test1234" })
      const me = await (await req.get(`${base}/api/me`)).json()
      await post("/api/me/profile", {
        manager: { ...me.manager, email: ALERT },
      })
      // 주문 접수(무통장) → 담당자 입금 확인(장바구니는 이 품목만)
      for (const l of (await (await req.get(`${base}/api/cart`)).json()).lines)
        await post(`/api/cart/lines/${l.product.id}/remove`, {})
      await post("/api/cart/lines", {
        lines: [{ productId: "bx-0101", quantity: 2 }],
      })
      const cart = await (await req.get(`${base}/api/cart`)).json()
      const order = await post("/api/orders", {
        source: { kind: "cart" },
        agreements: AGREED,
        shipping: {
          receiver: "김하나",
          phone: "010-0000-0001",
          zip: "10010",
          address: "경기도 김포시 견본로 12",
          detail: null,
        },
        payMethod: "transfer",
        expectedTotal: cart.totals.total,
        expectedLines: cart.lines.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          packPrice: l.product.price?.packPrice ?? 0,
        })),
      })
      await post(`/api/review/staff/orders/${order.id}/confirm-transfer`, {})
      // 견적서 도착(요청 상태 qt-01)
      const q = await (await req.get(`${base}/api/quotes/qt-01`)).json()
      await post("/api/review/staff/quotes/qt-01/offer", {
        lines: q.lines.map((l) => ({
          productId: l.product?.id ?? l.productId,
          quotedPackPrice: 10000,
        })),
        validUntil: new Date(Date.now() + 7 * 864e5).toISOString(),
      })
      // 비밀번호 재설정 — 로그인 이메일로
      await post("/api/password-reset/request", { email: LOGIN })
      const got = await mails()
      const want = [
        [ALERT, "주문을 받았습니다"],
        [ALERT, "입금을 확인했습니다"],
        [ALERT, "견적서가 도착했습니다"],
        [LOGIN, ko.common.bimilbeonhoJaeseoljeong],
      ]
      const miss = want.filter(
        ([to, w]) => !got.some((m) => m.startsWith(`${to} |`) && m.includes(w))
      )
      const wrong = got.filter(
        (m) =>
          (m.startsWith(`${LOGIN} |`) &&
            !m.includes(ko.common.bimilbeonhoJaeseoljeong)) ||
          (m.startsWith(`${ALERT} |`) &&
            m.includes(ko.common.bimilbeonhoJaeseoljeong))
      )
      if (miss.length || wrong.length)
        throw new Error(
          `없음 ${miss.map((x) => x.join(" ← ")).join(" · ") || "0"} / 잘못 간 메일 ${wrong.join(" · ") || "0"}`
        )
    } finally {
      await ctx.close()
    }
  })

  await section("10 가입 신청 접수 · 승인 메일", async () => {
    const ctx = await browser.newContext({ locale: "ko-KR" })
    try {
      const req = ctx.request
      const bytes = Buffer.alloc(2048)
      bytes.set([0xff, 0xd8, 0xff, 0xe0])
      const up = await req.post(`${base}/api/uploads`, {
        multipart: {
          file: {
            name: "사업자등록증.jpg",
            mimeType: "image/jpeg",
            buffer: bytes,
          },
        },
      })
      if (up.status() !== 201 && up.status() !== 200)
        throw new Error(`올리기 ${up.status()}`)
      // 체크섬 맞는 새 사업자번호(가중치 1 3 7 1 3 7 1 3 5)
      const head = "99986012"
      const d = [...head, "3"].map(Number)
      const w = [1, 3, 7, 1, 3, 7, 1, 3, 5]
      let sum = d.reduce((a, x, i) => a + x * w[i], 0)
      sum += Math.floor((d[8] * 5) / 10)
      const bizNo = `${head}3${(10 - (sum % 10)) % 10}`
      const signup = await req.post(`${base}/api/signup`, {
        data: {
          email: "mailto-login@example.com",
          password: "newpass123",
          company: {
            name: "메일상사",
            bizNo,
            ceo: "오메일",
            address: "서울특별시 견본구 견본로 2",
            phone: "02-000-0006",
            zip: "04500",
          },
          manager: {
            name: "오메일",
            phone: "010-0000-0006",
            email: "mailto-alert@example.com",
          },
          bizCertFileId: (await up.json()).id,
          agreements: AGREED,
        },
      })
      if (signup.status() !== 201)
        throw new Error(
          `가입 ${signup.status()} ${(await signup.text()).slice(0, 120)}`
        )
      const id = (await signup.json()).id
      const ok = await req.post(
        `${base}/api/review/staff/signups/${id}/decide`,
        { data: { approve: true } }
      )
      if (ok.status() >= 300) throw new Error(`승인 ${ok.status()}`)
      const got = (await (await req.get(`${base}/api/review/mails`)).json())
        .filter((m) => m.to.startsWith("mailto-"))
        .map((m) => `${m.to} | ${m.subject}`)
      const fine =
        got.some(
          (m) =>
            m.startsWith("mailto-alert@") &&
            m.includes("가입 신청을 받았습니다")
        ) &&
        got.some(
          (m) => m.startsWith("mailto-alert@") && m.includes("가입이 승인")
        ) &&
        !got.some((m) => m.startsWith("mailto-login@"))
      if (!fine) throw new Error(`받은 메일 ${got.join(" · ")}`)
    } finally {
      await ctx.close()
    }
  })

  for (const [label, email] of [
    ["틀린 비밀번호", "hanbit@example.com"],
    [ko.appLayout.jeongji, "gaon@example.com"],
    [ko.appLayout.taltoe, "sora@example.com"],
  ])
    await section(`11 로그인 거절 링크 ${label}`, async () => {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 900 },
        locale: "ko-KR",
      })
      try {
        const page = await ctx.newPage()
        await openPage(page, `${base}/login`, { waitUntil: "load" })
        await page.locator("input[name=email]").fill(email)
        await page
          .locator("input[name=password]")
          .fill(label === "틀린 비밀번호" ? "wrong-pass-1" : "test1234")
        await page.locator("form button[type=submit]").first().click()
        const alert = page.locator("[data-slot=form-alert]")
        await alert.locator("a").first().waitFor({ timeout: 8000 })
        const m = await alert.evaluate((el) => {
          const px = (e) => getComputedStyle(e)
          const t = px(el.querySelector(".alert__title"))
          const a = px(el.querySelector("a"))
          return {
            title: `${t.fontSize}/${t.fontWeight}`,
            link: `${a.fontSize}/${a.fontWeight}`,
            // 6차 결과 #3(2026-11-15): 알림 안 링크도 글 링크 한 꼴(TextLink — 14px · 600)로 — 크기는 제목과 같게(14px) · 굵기는 글 링크 600(그 전 「제목보다 굵지 않음」 500)
            ok: a.fontSize === t.fontSize && a.fontWeight === "600",
          }
        })
        if (!m.ok)
          throw new Error(`제목 ${m.title} · 링크 ${m.link}(크기/굵기)`)
      } finally {
        await ctx.close()
      }
    })

  await section("16 판매 중지 상품 안내", async () => {
    const ctx = await browser.newContext({ locale: "ko-KR" })
    try {
      const page = await ctx.newPage()
      await openPage(page, `${base}/products/tp-0299`, { waitUntil: "load" })
      const box = page.locator("[data-slot=discontinued]")
      const t = (await box.count()) ? (await box.innerText()).trim() : ""
      const link = box.locator("a")
      const href = (await link.count()) ? await link.getAttribute("href") : ""
      const name = (await link.count()) ? (await link.innerText()).trim() : ""
      const cats = await (
        await ctx.request.get(`${base}/api/categories`)
      ).json()
      const cat = (cats.items ?? cats).find((c) => c.id === "tape")
      if (
        /지난 주문 기록/.test(t) ||
        !t.includes(ko.appProductsIdPage.hyeonjaePanmaehajiAnneun) ||
        !t.includes("같은 카테고리의 다른 상품을 찾아 주십시오") ||
        href !== "/products?category=tape" ||
        name !== `${cat?.name} 상품 보기`
      )
        throw new Error(
          `안내 「${t.replace(/\s+/g, " ")}」 · 링크 ${href} 「${name}」`
        )
    } finally {
      await ctx.close()
    }
  })

  await section("29 송장번호 복사 알림", async () => {
    const ctx = await browser.newContext({
      viewport: { width: 360, height: 800 },
      locale: "ko-KR",
    })
    try {
      if (!(await logIn(ctx, base, "acc-hanbit")))
        throw new Error("시험 로그인이 404 — 검토 빌드인가")
      const page = await ctx.newPage()
      await openPage(page, `${base}/my/orders/or-06`, { waitUntil: "load" })
      const copy = page.locator("[data-command=copy]")
      // 실패 — 클립보드 API · execCommand 둘 다 막힘 → 직접 복사 안내(닫을 때까지 남음)
      await page.evaluate(() => {
        window.__clip = navigator.clipboard.writeText
        navigator.clipboard.writeText = () => Promise.reject(new Error("막힘"))
        window.__exec = document.execCommand
        document.execCommand = () => false
      })
      await press(copy)
      const bad = page.locator(".toast-region .toast").filter({
        hasText: ko.componentsKitCopyButton.boksahajiMothaetseupnida,
      })
      if (
        !(await bad.waitFor({ timeout: 5000 }).then(
          () => true,
          () => false
        ))
      )
        throw new Error("실패 알림 없음")
      await page.evaluate(() => {
        navigator.clipboard.writeText = window.__clip
        document.execCommand = window.__exec
      })
      await press(copy)
      const toast = page
        .locator(".toast-region .toast")
        .filter({ hasText: "송장번호를 복사했습니다" })
      const shown = await toast
        .waitFor({ timeout: 5000 })
        .then(() => true)
        .catch(() => false)
      const side = await page.locator("[data-slot=copy-status]").count()
      if (!shown || side)
        throw new Error(
          `알림 ${shown} · 버튼 옆 글 칸 ${side}개 · 뜬 알림 「${(
            await page
              .locator(".toast-region")
              .innerText()
              .catch(() => "")
          ).replace(/\s+/g, " ")}」`
        )
    } finally {
      await ctx.close()
    }
  })

  for (const width of [360, 1280])
    await section(`18 저장 알림 ${width}`, async () => {
      const ctx = await browser.newContext({
        viewport: { width, height: 900 },
        locale: "ko-KR",
      })
      try {
        if (!(await logIn(ctx, base, "acc-hanbit")))
          throw new Error("시험 로그인이 404 — 검토 빌드인가")
        await ctx.request.post(`${base}/api/me/reauth`, {
          data: { password: "test1234" },
        })
        const page = await ctx.newPage()
        await openPage(page, `${base}/my/account`, { waitUntil: "load" })
        const form = await editSection(page, "company")
        const save = form.locator("[data-slot=company-save]")
        await form.locator("input[name=phone]").fill("031-000-0098")
        // 1.11.0 바 ②: 저장하면 구역이 보기로 돌아가 저장 단추가 사라진다 — 위치는 그 구역(회사 연락처) 머리로 잰다(폼 위 알림이 밀면 구역도 밀린다)
        const sec = page.locator("[data-section=company]")
        const y = async () =>
          sec.evaluate((e) =>
            Math.round(e.getBoundingClientRect().top + scrollY)
          )
        // 먼저 내려 둔다(누르기가 스스로 내리면 머리글이 얇아져 문서 높이가 24 · 60px 줄어든다 — 그건 알림과 무관)
        await save.scrollIntoViewIfNeeded()
        await page.waitForTimeout(500)
        const before = await y()
        await press(save)
        const toast = page.locator(".toast-region .toast").filter({
          hasText: ko.componentsAccountSettingsForms.hoesaYeonrakcheoreul,
        })
        const shown = await toast.waitFor({ timeout: 8000 }).then(
          () => true,
          () => false
        )
        await page.waitForTimeout(300)
        const inline = await page
          .locator("[data-slot=form-result][data-result=success]")
          .count()
        const after = await y()
        if (!shown || inline || before !== after)
          throw new Error(
            `알림 ${shown} · 폼 위 성공 알림 ${inline} · 회사 연락처 구역 위치 ${before} → ${after}`
          )
      } finally {
        await ctx.close()
      }
    })

  if (failures.length) throw new Error(failures.join(" / "))
  return "6차 고침 ① — 머리글 검색 스크롤 · 요청 칸 이름 폭 · 메일 받는 주소 · 알림 링크 크기"
}
