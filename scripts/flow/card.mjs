// 동작 시험 — 카드 전체 누르기 (backlog 16 · B7 · B15). check:flow가 scripts/flow/*.mjs를 모두 읽어 돌린다
// 1. 카드의 제목이 아닌 곳(설명 글)을 눌러도 제목 링크 주소로 간다 — 제목 링크의 ::after가 카드를 덮는다
// 2. 행동 칸은 그 덮개 위(relative z-10) — 칸의 쌓임을 보고, 단추를 누르면 단추가 일하고(알림) 카드 링크로 가지 않는다
// 사람이 누르듯 화면 좌표로 누른다(덮개 아래 요소를 직접 누르면 브라우저 도구가 「다른 요소가 가린다」며 멈춘다)
// 견본 화면(/kit/card)이 없으면(이 레포처럼 견본을 지웠으면) 건너뛴다
import { openPage, press } from "../lib/flow-ui.mjs"
export const name = "카드 전체 누르기"

const PATH = "/kit/card"

async function center(locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error("요소가 화면에 없다")
  return [box.x + box.width / 2, box.y + box.height / 2]
}

export async function run({ browser, base }) {
  const failures = []
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  try {
    const res = await openPage(page, base + PATH, { waitUntil: "load" })
    if (res?.status() === 404) return "견본 없음 — 건너뜀"

    // 1. 설명 글을 눌러 상세로
    const card = page.locator("[data-slot=item-card]").first()
    const link = card.getByRole("link").first()
    const href = new URL(await link.getAttribute("href"), base).pathname
    const [x, y] = await center(card.locator("p").first())
    await press(page.mouse, x, y)
    const went = await page
      .waitForURL((u) => u.pathname === href, { timeout: 5000 })
      .then(() => true)
      .catch(() => false)
    if (!went)
      failures.push(
        `카드 설명을 눌렀는데 ${href}로 가지 않았다 — 제목 링크가 카드를 덮지 않는다(after:inset-0 · 카드 relative)`
      )

    // 2. 행동 칸은 덮개 위 — 쌓임(position · z-index)을 보고, 단추를 눌러 본다
    //    HeroUI 단추는 스스로 relative라 z-10이 빠져도 눌린다 — 일반 링크 · 글을 위해 칸의 쌓임을 따로 본다
    await openPage(page, base + PATH, { waitUntil: "load" })
    const stack = await page
      .locator("[data-slot=item-card-actions]")
      .first()
      .evaluate((el) => {
        const s = getComputedStyle(el)
        return { position: s.position, z: s.zIndex }
      })
    if (stack.position === "static" || !(Number(stack.z) > 0))
      failures.push(
        `행동 칸이 덮개 위가 아니다(position ${stack.position} · z-index ${stack.z}) — relative z-10이어야 링크 · 글이 눌린다`
      )
    const button = page
      .locator("[data-slot=item-card]")
      .getByRole("button")
      .first()
    const [bx, by] = await center(button)
    await press(page.mouse, bx, by)
    const toast = await page
      .locator("[data-slot=toast]")
      .first()
      .waitFor({ state: "visible", timeout: 3000 })
      .then(() => true)
      .catch(() => false)
    const here = new URL(page.url()).pathname === PATH
    if (!here || !toast)
      failures.push(
        `행동 칸 단추를 눌렀는데 ${here ? "단추가 일하지 않았다" : `카드 링크로 갔다(${new URL(page.url()).pathname})`} — 행동 칸이 덮개 위(relative z-10)여야 한다`
      )
  } finally {
    await page.close()
  }
  if (failures.length) throw new Error(failures.join(" / "))
}
