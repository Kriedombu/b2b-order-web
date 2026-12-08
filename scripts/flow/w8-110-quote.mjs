// 동작 시험 — 계약 1.10.0 견적 화면(UW-22 · 계약 1.10.0 변경안 4절 · 결정 ⑧). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// Q1 견적 거절(qt-06): 상태 칩 「견적 거절」 · 거절 사유(API rejectReason 그대로) · 전환 버튼 없음 · 다시 요청 안내(견적함)
// Q2 요청 취소(qt-08): 칩 「요청 취소」 · 안내 · 전환 · 거두기 버튼 없음
// Q3 다시 보낸 견적서(qt-07): 담당자 답(API reply) · 차수 「2차」 · 견적서 발행 시각 · 「지난 견적서보다 29,700원 내려갔어요」(앞 판 552,200 → 522,500)
// Q4 견적 내역: 거절 · 요청 취소 칩 · 거르기 링크(?status=rejected → qt-06만) · 견적서 없이 끝난 견적의 합계 칸은 「견적 대기」가 아님 · 2차 견적은 「2차」
// Q5 요청 거두기(qt-01 — 견적 요청만): 버튼 이름 「요청 거두기(견적 ○○)」 → 확인 창 → 거두기 → 칩 「요청 취소」 · 결과 알림 · 버튼 사라짐 /
//    견적서가 발행된 견적(qt-02)에는 버튼 없음
// Q6 QUOTE_CLOSED: 화면을 연 뒤 담당자가 견적서를 보내면(시험 약속) 거두기 → 「이미 처리된 견적이에요」 알림 · 화면이 새로 받아 「견적서 발행」
// Q7 결정 ⑧: 견적(qt-07)에서 온 무통장 주문을 바로 취소 → 주문 상세에 「같은 견적으로 다시 주문」(/checkout?quote=qt-07) ·
//    견적 상세는 「주문으로 전환」 · 안내에 다시 주문할 수 있다는 말
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "계약 1.10.0 견적 화면(거절 · 요청 거두기 · 담당자 답 · 차수 · 다시 주문)"

const SHIP = {
  receiver: "김하나",
  phone: "010-0000-0001",
  zip: "10010",
  address: "경기도 김포시 견본로 12",
  detail: null,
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
  let keyNo = 0
  const post = async (ctx, path, data) => {
    const r = await ctx.request.post(`${base}${path}`, {
      data,
      headers: { "Idempotency-Key": `w8-110-quote-${Date.now()}-${++keyNo}` },
    })
    return { status: r.status(), body: await r.json().catch(() => null) }
  }
  const get = async (ctx, path) =>
    (await ctx.request.get(`${base}${path}`)).json()
  const main = (page) => page.locator("main")
  const chip = (page) => main(page).locator("[data-mark^=status-]").first()

  await section("Q1 견적 거절", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    const q = await get(s.ctx, "/api/quotes/qt-06")
    await openPage(s.page, `${base}/my/quotes/qt-06`, { waitUntil: "load" })
    if ((await chip(s.page).getAttribute("data-mark")) !== "status-rejected")
      bad.push(`칩 ${await chip(s.page).getAttribute("data-mark")}`)
    if (
      (await chip(s.page).innerText()).trim() !==
      ko.componentsOrderFormat.gyeonjeokGeojeol
    )
      bad.push(`칩 글 「${(await chip(s.page).innerText()).trim()}」`)
    const reason = main(s.page).locator("[data-slot=quote-reject-reason]")
    if (!(await reason.count())) bad.push("거절 사유 칸 없음")
    else if (!(await reason.innerText()).includes(q.rejectReason))
      bad.push(`거절 사유 글 「${await reason.innerText()}」`)
    if (await main(s.page).locator("[data-slot=convert]").count())
      bad.push("전환 버튼이 보임")
    if (!(await main(s.page).locator('a[href="/quote-basket"]').count()))
      bad.push("견적함으로 다시 요청 링크 없음")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("Q2 요청 취소", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/my/quotes/qt-08`, { waitUntil: "load" })
    if (
      (await chip(s.page).innerText()).trim() !==
      ko.componentsOrderFormat.yocheongChwiso
    )
      bad.push(`칩 글 「${(await chip(s.page).innerText()).trim()}」`)
    const note = main(s.page).locator("[data-slot=quote-note]")
    if (!(await note.count()) || !/요청을 거둔/.test(await note.innerText()))
      bad.push(
        `안내 「${(await note.count()) ? await note.innerText() : "없음"}」`
      )
    if (await main(s.page).locator("[data-slot=convert]").count())
      bad.push("전환 버튼이 보임")
    if (await main(s.page).locator("[data-slot=quote-withdraw]").count())
      bad.push("거두기 버튼이 보임")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("Q3 다시 보낸 견적서", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    const q = await get(s.ctx, "/api/quotes/qt-07")
    await openPage(s.page, `${base}/my/quotes/qt-07`, { waitUntil: "load" })
    const reply = main(s.page).locator("[data-slot=quote-reply]")
    if (!(await reply.count())) bad.push("담당자 답 칸 없음")
    else if (!(await reply.innerText()).includes(q.reply))
      bad.push(`답 글 「${await reply.innerText()}」`)
    const rev = main(s.page).locator("[data-slot=quote-revision]")
    if (!(await rev.count()) || !(await rev.innerText()).includes("2차"))
      bad.push(
        `차수 「${(await rev.count()) ? await rev.innerText() : "없음"}」`
      )
    if (!/견적서 발행 \d{4}년/.test(await main(s.page).innerText()))
      bad.push("발행 시각(「견적서 발행 ○년 …」) 없음")
    const diff = main(s.page).locator("[data-slot=quote-diff]")
    if (!(await diff.count())) bad.push("앞 판 비교 없음")
    else if (
      !(await diff.innerText()).includes(
        "지난 견적서보다 29,700원 내려갔습니다"
      )
    )
      bad.push(`앞 판 비교 「${await diff.innerText()}」`)
    const prev = main(s.page).locator("[data-slot=quote-previous-total]")
    if (!(await prev.count()) || !(await prev.innerText()).includes("552,200"))
      bad.push(
        `지난 합계 「${(await prev.count()) ? await prev.innerText() : "없음"}」`
      )
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("Q4 견적 내역", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    await openPage(s.page, `${base}/my/quotes`, { waitUntil: "load" })
    const row = (number) =>
      main(s.page).locator("tr, li").filter({ hasText: number }).first()
    const q6 = await get(s.ctx, "/api/quotes/qt-06")
    const q7 = await get(s.ctx, "/api/quotes/qt-07")
    const q8 = await get(s.ctx, "/api/quotes/qt-08")
    for (const [q, label] of [
      [q6, ko.componentsOrderFormat.gyeonjeokGeojeol],
      [q8, ko.componentsOrderFormat.yocheongChwiso],
    ]) {
      const t = await row(q.number).innerText()
      if (!t.includes(label)) bad.push(`${q.id} 줄에 「${label}」 없음`)
      if (t.includes(ko.appMyQuotesPage.gyeonjeokDaegi))
        bad.push(`${q.id} 합계가 「견적 대기」`)
    }
    if (!(await row(q7.number).innerText()).includes("2차"))
      bad.push("qt-07 줄에 「2차」 없음")
    const link = main(s.page).locator('nav a[href*="status=rejected"]')
    if (
      (await link.innerText()).trim() !==
      ko.componentsOrderFormat.gyeonjeokGeojeol
    )
      bad.push(`거르기 링크 「${(await link.innerText()).trim()}」`)
    await press(link)
    await s.page.waitForURL(/status=rejected/, { timeout: 8000 })
    const marks = await main(s.page)
      .locator("[data-mark^=status-]")
      .evaluateAll((els) => [...new Set(els.map((e) => e.dataset.mark))])
    if (marks.join() !== "status-rejected") bad.push(`거른 칩 ${marks}`)
    if (/불러오지 못했습니다/.test(await main(s.page).innerText()))
      bad.push("거른 목록이 오류")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("Q5 요청 거두기", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    const q = await get(s.ctx, "/api/quotes/qt-01")
    await openPage(s.page, `${base}/my/quotes/qt-02`, { waitUntil: "load" })
    if (await main(s.page).locator("[data-slot=quote-withdraw]").count())
      bad.push("견적서가 발행된 견적에 거두기 버튼")
    await openPage(s.page, `${base}/my/quotes/qt-01`, { waitUntil: "load" })
    const btn = s.page.getByRole("button", {
      name: `요청 거두기(견적 ${q.number})`,
      exact: true,
    })
    if (!(await btn.count()))
      throw new Error("「요청 거두기(견적 ○○)」 버튼 없음")
    await press(btn)
    const dialog = s.page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    if (!/견적 요청을 거두시겠습니까/.test(await dialog.innerText()))
      bad.push(`확인 창 「${(await dialog.innerText()).slice(0, 40)}」`)
    await press(
      dialog.getByRole("button", {
        name: ko.componentsOrdersOrderActions.yocheongGeodugi,
      })
    )
    await main(s.page)
      .locator("[data-mark=status-withdrawn]")
      .waitFor({ timeout: 8000 })
    const result = await main(s.page).innerText()
    if (
      !result.includes(ko.componentsQuotesWithdrawQuote.gyeonjeokYocheongeul3)
    )
      bad.push("결과 알림 없음")
    if (await main(s.page).locator("[data-slot=quote-withdraw]").count())
      bad.push("거둔 뒤에도 버튼이 보임")
    if ((await get(s.ctx, "/api/quotes/qt-01")).status !== "withdrawn")
      bad.push("API 상태가 withdrawn이 아님")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("Q6 이미 처리된 견적", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    // 견적함(목 데이터 — fm-0502 · ml-0310)으로 새 견적 요청
    const made = await post(s.ctx, "/api/quotes", { memo: null })
    if (made.status !== 201) throw new Error(`견적 요청 ${made.status}`)
    const q = made.body
    await openPage(s.page, `${base}/my/quotes/${q.id}`, { waitUntil: "load" })
    const btn = main(s.page).locator(
      "[data-slot=quote-withdraw] [data-command=irreversible]"
    )
    await btn.waitFor({ timeout: 8000 })
    // 그사이 담당자가 견적서를 보냄(시험 약속)
    const offer = await s.ctx.request.post(
      `${base}/api/review/staff/quotes/${q.id}/offer`,
      {
        data: {
          lines: q.lines.map((l) => ({
            productId: l.productId,
            quotedPackPrice: 20000,
          })),
          validUntil: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        },
      }
    )
    if (offer.status() !== 204)
      throw new Error(`견적서 보내기 ${offer.status()}`)
    await press(btn)
    const dialog = s.page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    await press(
      dialog.getByRole("button", {
        name: ko.componentsOrdersOrderActions.yocheongGeodugi,
      })
    )
    await main(s.page)
      .locator("[data-mark=status-offered]")
      .waitFor({ timeout: 8000 })
    if (!(await main(s.page).innerText()).includes("이미 처리된 견적입니다"))
      bad.push("「이미 처리된 견적입니다」 알림 없음")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  await section("Q7 취소된 견적 주문 뒤 다시 주문", async () => {
    const bad = []
    const s = await open("acc-hanbit")
    const q = await get(s.ctx, "/api/quotes/qt-07")
    const docs = (await get(s.ctx, "/api/settings")).documents
    const placed = await post(s.ctx, "/api/orders", {
      source: { kind: "quote", quoteId: "qt-07" },
      shipping: SHIP,
      payMethod: "transfer",
      expectedTotal: q.totals.total,
      expectedLines: q.lines.map((l) => ({
        productId: l.productId,
        quantity: l.quantity,
        packPrice: l.quotedPackPrice,
      })),
      agreements: docs.map((d) => ({ doc: d.doc, version: d.version })),
    })
    if (placed.status !== 201)
      throw new Error(`주문 ${placed.status} ${placed.body?.code}`)
    const id = placed.body.id
    const c = await post(s.ctx, `/api/orders/${id}/cancel`)
    if (c.status !== 200) throw new Error(`바로 취소 ${c.status}`)
    await openPage(s.page, `${base}/my/orders/${id}`, { waitUntil: "load" })
    const again = main(s.page).locator('a[href="/checkout?quote=qt-07"]')
    if (!(await again.count()))
      bad.push("주문 상세에 같은 견적으로 다시 주문 링크 없음")
    else if (
      !(await again.first().innerText()).includes(
        ko.componentsQuotesRequoteLink.gateunGyeonjeokeuroDasi
      )
    )
      bad.push(`링크 글 「${await again.first().innerText()}」`)
    await openPage(s.page, `${base}/my/quotes/qt-07`, { waitUntil: "load" })
    if (!(await main(s.page).locator("[data-slot=convert]").count()))
      bad.push("견적 상세에 「주문으로 전환」 없음")
    const note = await main(s.page)
      .locator("[data-slot=quote-note]")
      .innerText()
    if (!/다시 주문할 수 있/.test(note))
      bad.push(`안내 「${note.slice(0, 60)}」`)
    if (/한 번만/.test(note)) bad.push("안내가 「한 번만」")
    await s.ctx.close()
    if (bad.length) throw new Error(bad.join(" · "))
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "Q1 거절 · Q2 요청 취소 · Q3 답 · 차수 · 앞 판 · Q4 목록 · Q5 거두기 · Q6 QUOTE_CLOSED · Q7 다시 주문"
}
