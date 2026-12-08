// 동작 시험 — U16 마이페이지 · U14 결제 내역 · U15 배송 현황(W1 단위 12). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1. 마이페이지(한빛): 회사 · 등급 · 내 거래 수 넷 = API(GET /me/summary) · 최근 주문 셋 = API · 바로가기 여덟
// 2. 결제 내역: 줄 = API(첫 쪽) · 결제 상태 표시 = API · 주문번호 링크 → 주문 상세
// 3. 배송 현황: 출고 주문 = API(status=shipped) · 송장 · 조회 링크(새 창) = 주문 상세의 shipment
// 4. 다온: 내 거래 · 배송 1건 / 손님: 로그인 안내
// 5. 승인 전 /my(사용자 2026-11-06): 앞문이 아니라 가입 상태 내용 — 대기: 신청 내용 + 상품 보기(/my/status와 같은 글) / 반려: 사유 + 재신청 폼 → 그 자리에서 대기 / 승인된 /my에는 없음
// 6. 비밀번호 변경 묶음(사용자 2026-11-06 → 손 시험 ② 2026-11-08 바로가기에서 뺌): /my 바로가기에 없음 · /my/account#acc-password 주소로 바로 — 360 · 1280 모두 제목이 고정 머리글 밑에 숨지 않는다 · 화면 이름 계정 정보
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "U16 마이페이지 · U14 결제 내역 · U15 배송 현황"

async function open(browser, base, user) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (user && !(await logIn(ctx, base, user)))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  return { ctx, page: await ctx.newPage() }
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
  const { ctx, page } = await open(browser, base, "acc-hanbit")
  const get = async (path) => (await ctx.request.get(base + path)).json()

  await section("1. 마이페이지", async () => {
    await openPage(page, `${base}/my`, { waitUntil: "load" })
    const me = await get("/api/me")
    const sum = await get("/api/me/summary")
    const deals = await page
      .locator("[data-deal]")
      .evaluateAll((ds) =>
        Object.fromEntries(
          ds.map((d) => [
            d.dataset.deal,
            Number(d.textContent.replace(/[^\d]/g, "")),
          ])
        )
      )
    const recent = await page
      .locator("[data-slot=recent-orders] a")
      .evaluateAll((as) => as.map((a) => a.getAttribute("href")))
    const api = (await get("/api/orders?size=3")).items.map(
      (o) => `/my/orders/${o.id}`
    )
    const company = await page
      .getByRole("heading", { name: me.company.name })
      .count()
    const links = await page
      .getByRole("navigation", { name: ko.appMyPage.barogagi })
      .getByRole("listitem")
      .count()
    const same = Object.keys(sum).every((k) => deals[k] === sum[k])
    const statusBlocks = await page
      .locator(
        "main [data-slot=status-pending], main [data-slot=status-rejected]"
      )
      .count()
    if (
      !same ||
      JSON.stringify(recent) !== JSON.stringify(api) ||
      !company ||
      links !== 7 || // 손 시험 ②(2026-11-08) — 「비밀번호 변경」 뺌
      statusBlocks
    )
      failures.push(
        `마이페이지: 수 ${JSON.stringify(deals)}(API ${JSON.stringify(sum)}) · 최근 ${recent}(API ${api}) · 회사 ${company} · 바로가기 ${links}(7) · 가입 상태 칸 ${statusBlocks}(0)`
      )
  })

  await section("2. 결제 내역", async () => {
    await openPage(page, `${base}/my/payments`, { waitUntil: "load" })
    const api = await get("/api/payments?size=10")
    const marks = await page
      .locator("table [data-mark^=pay-]")
      .evaluateAll((ms) => ms.map((m) => m.dataset.mark))
    const expected = api.items.map((p) => `pay-${p.status}`)
    const href = await page
      .locator("table tbody tr")
      .first()
      .getByRole("link")
      .getAttribute("href")
    if (
      JSON.stringify(marks) !== JSON.stringify(expected) ||
      href !== `/my/orders/${api.items[0].orderId}`
    )
      failures.push(
        `결제 내역: 상태 ${marks}(API ${expected}) · 첫 줄 링크 ${href}`
      )
  })

  await section("3. 배송 현황", async () => {
    await openPage(page, `${base}/my/shipping`, { waitUntil: "load" })
    const api = await get("/api/orders?status=shipped&size=10")
    const shown = await page
      .locator("[data-slot=shipments] [data-order]")
      .evaluateAll((ls) => ls.map((l) => l.dataset.order))
    const first = await get(`/api/orders/${api.items[0].id}`)
    const link = page.locator(`[data-order="${first.id}"] a[target=_blank]`)
    const href = await link.getAttribute("href")
    const text = await page.locator(`[data-order="${first.id}"]`).innerText()
    if (
      JSON.stringify(shown) !== JSON.stringify(api.items.map((o) => o.id)) ||
      href !== first.shipment.trackingUrl ||
      !text.includes(first.shipment.trackingNo)
    )
      failures.push(
        `배송 현황: ${shown}(API ${api.items.map((o) => o.id)}) · 조회 ${href}(${first.shipment.trackingUrl}) · 송장 표시 ${text.includes(first.shipment.trackingNo)}`
      )
  })
  await ctx.close()

  await section("4. 다온 · 손님", async () => {
    const { ctx: d, page: dp } = await open(browser, base, "acc-dawon")
    await openPage(dp, `${base}/my/shipping`, { waitUntil: "load" })
    const dawonShip = await dp
      .locator("[data-slot=shipments] [data-order]")
      .count()
    await d.close()
    const { ctx: c, page: p } = await open(browser, base, null)
    await openPage(p, `${base}/my`, { waitUntil: "load" })
    const guest = await p.locator('main a[href^="/login"]').count()
    await c.close()
    if (dawonShip !== 1 || guest < 1)
      failures.push(`다온 배송 ${dawonShip}(1) · 손님 안내 ${guest}`)
  })

  await section("5. 승인 전 /my — 가입 상태 내용", async () => {
    const { ctx: s, page: sp } = await open(browser, base, "acc-saebom")
    await openPage(sp, `${base}/my`, { waitUntil: "load" })
    const pending = await sp.locator("main").innerText()
    const onMy = await sp.locator("main [data-slot=status-pending]").innerText()
    const h1 = await sp.getByRole("heading", { level: 1 }).innerText()
    await openPage(sp, `${base}/my/status`, { waitUntil: "load" })
    const onStatus = await sp
      .locator("main [data-slot=status-pending]")
      .innerText()
    await s.close()
    if (
      h1 !== ko.common.maipeiji ||
      onMy !== onStatus ||
      !pending.includes("새봄포장") ||
      !pending.includes(ko.componentsAccountSignupStatus.sangpumBogi) ||
      pending.includes("가입 승인 뒤에 이용")
    )
      failures.push(
        `승인 대기 /my: 제목 「${h1}」 · /my/status와 같은 글 ${onMy === onStatus} · 상호 ${pending.includes("새봄포장")} · 상품 보기 ${pending.includes(ko.componentsAccountSignupStatus.sangpumBogi)} · 앞문 ${pending.includes("가입 승인 뒤에 이용")}`
      )

    const { ctx: m, page: mp } = await open(browser, base, "acc-mirae")
    await openPage(mp, `${base}/my`, { waitUntil: "load" })
    const reason = await mp
      .locator("main [data-slot=status-rejected]")
      .innerText()
    const gate = await mp.getByText("가입 승인 뒤에 이용").count()
    const form = mp.locator("main [data-slot=resubmit]:not([disabled])")
    await form.waitFor({ timeout: 8000 })
    await mp.locator("input[type=file][name=bizCert]").setInputFiles({
      name: "사업자등록증.png",
      mimeType: "image/png",
      buffer: Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0,
      ]),
    })
    await press(form)
    await mp
      .locator("main [data-slot=status-pending]")
      .waitFor({ timeout: 8000 })
    const stayed = new URL(mp.url()).pathname
    await m.close()
    if (!reason.includes(ko.appMyOrdersIdPage.sayu) || gate || stayed !== "/my")
      failures.push(
        `반려 /my: 사유 「${reason.slice(0, 30)}」 · 앞문 ${gate} · 재신청 뒤 주소 ${stayed}`
      )
  })

  await section(
    "6. 비밀번호 변경 묶음 주소(바로가기는 손 시험 ②로 뺌)",
    async () => {
      // 제목이 머리글 아래 · 화면 안에 있는가(머리글이 얇아지는 전환까지 기다린 뒤)
      const seen = async (page) => {
        await page.waitForTimeout(400)
        return page.evaluate(() => {
          const h = document
            .getElementById("acc-password")
            ?.getBoundingClientRect()
          const head = document
            .querySelector("[data-slot=site-header]")
            ?.getBoundingClientRect()
          return {
            top: h ? Math.round(h.top) : null,
            headerBottom: head ? Math.round(head.bottom) : null,
            view: innerHeight,
          }
        })
      }
      const ok = (s) =>
        s.top !== null && s.top >= s.headerBottom && s.top < s.view
      for (const width of [360, 1280]) {
        const c = await browser.newContext({
          viewport: { width, height: 800 },
          locale: "ko-KR",
        })
        await logIn(c, base, "acc-hanbit")
        const p = await c.newPage()
        await openPage(p, `${base}/my`, { waitUntil: "load" })
        // 손 시험 ②(2026-11-08): 바로가기에 「비밀번호 변경」이 없다 — 계정 정보 한 화면 안에 있다
        const shortcut = await p
          .getByRole("navigation", { name: ko.appMyPage.barogagi })
          .getByRole("link", { name: ko.common.bimilbeonhoByeongyeong })
          .count()
        // 계정 정보는 비밀번호 다시 확인 뒤에 그려진다(계약 1.9.0 · 손 시험 ⑤-1)
        await c.request.post(`${base}/api/me/reauth`, {
          data: { password: "test1234" },
        })
        await openPage(p, `${base}/my/account#acc-password`, {
          waitUntil: "load",
        })
        const direct = await seen(p)
        const title = await p.title()
        const h1 = await p.getByRole("heading", { level: 1 }).innerText()
        await c.close()
        const clicked = { shortcut }
        if (
          shortcut ||
          !ok(direct) ||
          h1 !== ko.common.gyejeongJeongbo ||
          !title.includes(ko.common.gyejeongJeongbo)
        )
          failures.push(
            `#acc-password ${width}px: 눌러서 ${JSON.stringify(clicked)} · 바로 ${JSON.stringify(direct)} · 제목 「${h1}」 · 탭 「${title}」`
          )
      }
      // 승인 전 계정의 /my/account 앞문은 그대로
      const { ctx: s, page: sp } = await open(browser, base, "acc-saebom")
      await openPage(sp, `${base}/my/account`, { waitUntil: "load" })
      const gated = await sp.locator('main a[href="/my/status"]').count()
      const form = await sp.locator("form[data-form=password]").count()
      await s.close()
      if (!gated || form)
        failures.push(
          `승인 대기 /my/account: 앞문 ${gated} · 비밀번호 폼 ${form}`
        )
    }
  )

  if (failures.length) throw new Error(failures.join(" / "))
  return "마이페이지 수 · 최근 주문 · 바로가기 · 결제 내역 상태 · 배송 현황 송장 · 다온 · 손님 · 승인 전 /my(대기 · 반려 · 재신청) · 비밀번호 바로가기"
}
