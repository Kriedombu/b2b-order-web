// 동작 시험 — 판단 다(2026-11-10 계약 1.10.0 결정 16 · 웹 · 어드민 판단 여섯): 처리 중 버튼 안 진행 표시(어드민 BusyMark와 같은 꼴 —
// HeroUI Button isPending은 흐려짐 · 누를 수 없음뿐이라 눈에 보이는 도는 표시가 없었다). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// B1 견적함 「견적 요청하기」(응답을 3초 늦춤): 처리 중(data-pending) 동안 버튼 안에 도는 표시 하나(16px 안팎 · 글자색) · 접근 이름에 「처리하는 중」 ·
//    움직임 줄이기(prefers-reduced-motion)면 돌지 않음(표시는 남음) · 끝나면 표시가 사라짐
// B2 이미 표시가 있는 버튼(확인 창 「요청 거두기」 — 처리 중 글 + Spinner)에는 표시가 겹치지 않음(하나)
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"

export const name = "판단 다 — 처리 중 버튼 안 진행 표시"

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** 버튼 안 진행 표시 — 자식(HeroUI Spinner · [data-busy-mark])이나 ::before 가상 요소. 보이는 것만 센다 */
function marksIn(btn) {
  const out = []
  const visible = (cs, r) =>
    cs.display !== "none" &&
    cs.visibility !== "hidden" &&
    Number(cs.opacity) > 0 &&
    r.width >= 10 &&
    r.height >= 10
  for (const el of btn.querySelectorAll(".spinner, [data-busy-mark]")) {
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    if (visible(cs, r))
      out.push({ kind: "child", w: r.width, anim: cs.animationName })
  }
  for (const pseudo of ["::before", "::after"]) {
    const cs = getComputedStyle(btn, pseudo)
    if (!cs.content || cs.content === "none" || cs.content === "normal")
      continue
    const w = parseFloat(cs.width)
    const h = parseFloat(cs.height)
    if (cs.display !== "none" && w >= 10 && h >= 10)
      out.push({ kind: pseudo, w, anim: cs.animationName })
  }
  return out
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
  const open = async (opts = {}) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
      ...opts,
    })
    if (!(await logIn(ctx, base, "acc-hanbit")))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    return { ctx, page: await ctx.newPage() }
  }
  // POST 하나를 늦춘다(처리 중을 잴 틈)
  const slowPost = (page, glob) =>
    page.route(glob, async (r) => {
      if (r.request().method() === "POST") await sleep(3000)
      await r.continue()
    })

  for (const reduced of [false, true]) {
    await section(
      `B1 견적 요청하기${reduced ? "(움직임 줄이기)" : ""}`,
      async () => {
        const bad = []
        const s = await open(reduced ? { reducedMotion: "reduce" } : {})
        // 앞 구역이 견적을 요청해 견적함이 비었을 수 있다 — 한 줄 담는다
        await s.ctx.request.post(`${base}/api/quote-basket/lines`, {
          data: { lines: [{ productId: "bx-0101", quantity: 2 }] },
        })
        await openPage(s.page, `${base}/quote-basket`, { waitUntil: "load" })
        await slowPost(s.page, "**/api/quotes")
        const btn = s.page.locator("main [data-slot=request-quote]")
        await press(btn)
        await s.page
          .locator("main [data-slot=request-quote][data-pending]")
          .waitFor({ timeout: 2500 })
        const marks = await btn.evaluate(marksIn)
        if (marks.length !== 1) bad.push(`표시 ${marks.length}개`)
        else {
          if (marks[0].w > 24) bad.push(`표시 폭 ${marks[0].w}`)
          if (reduced && marks[0].anim !== "none")
            bad.push(`움직임 줄이기인데 돈다(${marks[0].anim})`)
          if (!reduced && marks[0].anim === "none") bad.push("돌지 않음")
        }
        const named = await s.page
          .getByRole("button", { name: /처리하는 중/ })
          .count()
        if (!named) bad.push("접근 이름에 「처리하는 중」 없음")
        await s.page.waitForURL(/\/my\/quotes\?new=/, { timeout: 10_000 })
        await s.ctx.close()
        if (bad.length) throw new Error(bad.join(" · "))
      }
    )
  }

  await section("B2 표시가 있는 버튼은 겹치지 않음", async () => {
    const s = await open()
    await openPage(s.page, `${base}/my/quotes/qt-01`, { waitUntil: "load" })
    const opener = s.page.locator(
      "main [data-slot=quote-withdraw] [data-command=irreversible]"
    )
    if (!(await opener.count())) throw new Error("「요청 거두기」 버튼 없음")
    await slowPost(s.page, "**/api/quotes/*/withdraw")
    await press(opener)
    const dialog = s.page.getByRole("alertdialog")
    await dialog.waitFor({ timeout: 8000 })
    const confirm = dialog.locator("[data-command=irreversible-confirm]")
    await press(confirm)
    await dialog
      .locator("[data-command=irreversible-confirm][data-pending]")
      .waitFor({ timeout: 2500 })
    const marks = await confirm.evaluate(marksIn)
    // 늦춘 요청이 끝날 때까지 — 맥락을 먼저 닫으면 요청이 다음 모듈의 목 리셋 뒤에 닿아 qt-01을 거둘 수 있다(웹킷 실측)
    await s.page
      .locator("main [data-mark=status-withdrawn]")
      .waitFor({ timeout: 10_000 })
    await s.ctx.close()
    if (marks.length !== 1)
      throw new Error(`표시 ${marks.length}개(${JSON.stringify(marks)})`)
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "B1 견적 요청하기(움직임 · 줄이기) · B2 겹침 없음"
}
