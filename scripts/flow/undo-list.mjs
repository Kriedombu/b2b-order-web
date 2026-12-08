// 동작 시험 — 지우기 + 되돌리기 (backlog 24 · B11). check:flow가 scripts/flow/*.mjs를 모두 읽어 돌린다
// 견본 /kit/undo-list에서:
// 1. 둘째 줄을 지우면 줄 수가 하나 줄고, 알림 줄에 그 이름이 보이고, 포커스는 다음 줄의 지우기 단추로
// 2. 되돌리면 줄 수 · 순서가 처음과 같고, 포커스는 살린 줄의 지우기 단추로
// 3. 다 지우면 빈 상태가 보이고 포커스는 되돌리기 단추로 → 되돌리면 한 줄이 돌아온다
// 견본 화면이 없으면(이 레포처럼 견본을 지웠으면) 건너뛴다
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"
export const name = "지우기 + 되돌리기"

const PATH = "/kit/undo-list"

export async function run({ browser, base }) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  try {
    const res = await openPage(page, base + PATH, { waitUntil: "load" })
    if (res?.status() === 404) return "견본 없음 — 건너뜀"
    const root = page.locator("[data-slot=undo-list]").first()
    const removeButtons = root.locator("[data-slot=undo-remove]")
    const names = () =>
      removeButtons.evaluateAll((bs) =>
        bs.map((b) => b.getAttribute("aria-label"))
      )
    // 지금 포커스 — 단추면 접근 이름, 문서 바탕이면 「포커스 잃음」
    const focused = () =>
      page.evaluate(() => {
        const el = document.activeElement
        if (!el || el === document.body) return "(포커스 잃음 — 문서 바탕)"
        return (
          el.getAttribute("aria-label") ??
          el.textContent?.trim().slice(0, 40) ??
          el.tagName
        )
      })
    const status = root.locator("[role=status]")
    const undo = root.locator("[data-slot=undo-restore]")

    const start = await names()
    if (start.length < 3)
      throw new Error(`줄이 ${start.length}개 — 셋 이상이어야 잴 수 있다`)

    // 1. 둘째 줄 지우기
    await press(removeButtons.nth(1))
    await page.waitForTimeout(100)
    const afterRemove = await names()
    if (afterRemove.length !== start.length - 1)
      throw new Error(
        `지웠는데 줄이 ${start.length} → ${afterRemove.length}개 — 하나 줄어야`
      )
    const removedName = start[1].replace(/ 지우기$/, "")
    if (!(await status.innerText()).includes(removedName))
      throw new Error(`알림 줄에 지운 줄 이름(${removedName})이 없다`)
    if ((await focused()) !== start[2])
      throw new Error(
        `지운 뒤 포커스가 다음 줄의 지우기 단추(${start[2]})가 아니다 — ${await focused()}`
      )

    // 2. 되돌리기 — 줄 수 · 순서 · 포커스
    await press(undo)
    await page.waitForTimeout(100)
    const afterUndo = await names()
    if (JSON.stringify(afterUndo) !== JSON.stringify(start))
      throw new Error(
        `되돌렸는데 줄이 처음과 다르다(${afterUndo.length}개 · 순서 ${afterUndo.indexOf(start[1]) + 1}번째)`
      )
    if ((await focused()) !== start[1])
      throw new Error(
        `되돌린 뒤 포커스가 살린 줄의 지우기 단추가 아니다 — ${await focused()}`
      )

    // 3. 다 지우기 → 빈 상태 · 포커스는 되돌리기 → 한 줄 돌아옴
    for (let i = 0; i < start.length; i++) {
      await press(removeButtons.first())
      await page.waitForTimeout(60)
    }
    if (await removeButtons.count()) throw new Error("다 지웠는데 줄이 남았다")
    if (!(await root.locator("[data-slot=empty-state]").isVisible()))
      throw new Error("다 지웠는데 빈 상태가 보이지 않는다")
    if ((await focused()) !== ko.componentsKitUndoList.silhaengChwiso)
      throw new Error(
        `다 지운 뒤 포커스가 되돌리기 단추가 아니다 — ${await focused()}`
      )
    await press(undo)
    await page.waitForTimeout(100)
    if ((await removeButtons.count()) !== 1)
      throw new Error("다 지운 뒤 되돌렸는데 한 줄이 돌아오지 않았다")
  } finally {
    await page.close()
  }
}
