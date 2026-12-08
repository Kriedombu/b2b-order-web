// 동작 시험 — 거르기 서랍 (backlog 18 · B5). check:flow가 scripts/flow/*.mjs를 모두 읽어 돌린다
// 견본 /kit/list에서:
// 1. 360: 「거르기」 → 아래 서랍(화면 아래에 붙음) → 라디오를 바꾸면 주소가 바로 바뀌고 「결과 N개 보기」 글이 따라온다 →
//    「결과 보기」를 누르면 서랍이 닫히고 조건은 남는다 · 단추에 걸린 조건 수
// 2. 800: 오른쪽 서랍(화면 오른쪽에 붙음) → 닫기 단추로 닫힌다
// 3. 프리셋 견본 목록(360 아래 서랍): 닫는 단추 글이 목록 모델의 글(resultLabel — 견본은 「항목 N개 보기」)이다 —
//    공용 FilterDrawers가 단위를 박지 않는다(backlog 42). N = 견본 API의 전체 수
// 견본 화면이 없으면(이 레포처럼 견본을 지웠으면) 건너뛴다
import { presetSamples } from "../lib/paths.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "거르기 서랍"

const PATH = "/kit/list"

export async function run({ browser, base }) {
  const failures = []
  const step = async (what, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${what}: ${e.message.split("\n")[0]}`)
    }
  }
  const open = async (page) => {
    await press(
      page
        .locator("[data-slot=filter-drawer-trigger]")
        .filter({ visible: true })
        .first()
    )
    const dialog = page.getByRole("dialog", { name: ko.appProductsPage.pilteo })
    await dialog.waitFor({ state: "visible", timeout: 5000 })
    await page.waitForTimeout(350) // 들어오는 움직임(250ms)이 끝난 자리에서 잰다
    return dialog
  }

  // 1. 좁은 폭 — 아래 서랍 · 결과 보기
  const narrow = await browser.newPage({
    viewport: { width: 360, height: 800 },
  })
  try {
    const res = await openPage(narrow, base + PATH, { waitUntil: "load" })
    if (res?.status() === 404) return "견본 없음 — 건너뜀"
    await step("360 아래 서랍", async () => {
      const dialog = await open(narrow)
      const box = await dialog.boundingBox()
      if (!box || Math.abs(box.y + box.height - 800) > 2)
        throw new Error(
          `서랍이 화면 아래에 붙지 않았다(y ${box?.y} · 높이 ${box?.height})`
        )
      const result = dialog.getByRole("button", { name: /결과 \d+개 보기/ })
      const before = await result.innerText()
      await press(
        dialog
          .getByRole("radiogroup", { name: ko.common.sangtae })
          .locator("label")
          .filter({ hasText: "신청 예정" })
      )
      await narrow
        .waitForURL((u) => u.searchParams.get("status") === "soon", {
          timeout: 10000,
        })
        .catch(() => {
          throw new Error(
            "서랍 안 라디오를 바꿨는데 주소가 status=soon이 아니다"
          )
        })
      for (let i = 0; i < 40 && (await result.innerText()) === before; i++)
        await narrow.waitForTimeout(150)
      if ((await result.innerText()) === before)
        throw new Error(`조건을 바꿨는데 「${before}」 글이 그대로다`)
      await press(result)
      const closed = await dialog
        .waitFor({ state: "hidden", timeout: 3000 })
        .then(() => true)
        .catch(() => false)
      if (!closed) throw new Error("「결과 보기」를 눌렀는데 서랍이 열린 채다")
      if (new URL(narrow.url()).searchParams.get("status") !== "soon")
        throw new Error("서랍을 닫자 조건(status=soon)이 사라졌다")
      const trigger = await narrow
        .locator("[data-slot=filter-drawer-trigger]")
        .filter({ visible: true })
        .first()
        .innerText()
      if (!trigger.includes("1"))
        throw new Error(`단추에 걸린 조건 수(1)가 없다 — 「${trigger.trim()}」`)
    })
  } finally {
    await narrow.close()
  }

  // 2. 중간 폭 — 오른쪽 서랍 · 닫기 단추
  const mid = await browser.newPage({ viewport: { width: 800, height: 800 } })
  try {
    await openPage(mid, base + PATH, { waitUntil: "load" })
    await step("800 오른쪽 서랍", async () => {
      const dialog = await open(mid)
      const box = await dialog.boundingBox()
      if (!box || Math.abs(box.x + box.width - 800) > 2 || box.x < 100)
        throw new Error(
          `서랍이 화면 오른쪽에 붙지 않았다(x ${box?.x} · 폭 ${box?.width})`
        )
      await press(dialog.getByRole("button", { name: "필터 닫기" }))
      const closed = await dialog
        .waitFor({ state: "hidden", timeout: 3000 })
        .then(() => true)
        .catch(() => false)
      if (!closed) throw new Error("닫기 단추를 눌렀는데 서랍이 열린 채다")
    })
  } finally {
    await mid.close()
  }

  // 3. 프리셋 견본 목록 — 닫는 단추 글은 목록 모델의 글
  const lists = presetSamples().filter((s) => !s.template)
  if (lists.length) {
    const { total } = await (await fetch(`${base}/api/items?size=1`)).json()
    const want = `항목 ${total}개 보기` // 견본 목록 모델(lib/presets/samples/load.ts)의 resultLabel
    for (const s of lists) {
      const page = await browser.newPage({
        viewport: { width: 360, height: 800 },
      })
      try {
        await openPage(page, base + s.list, { waitUntil: "load" })
        await step(`${s.id} 360 닫는 단추 글`, async () => {
          const dialog = await open(page)
          const got = (
            await dialog.getByRole("button", { name: /보기$/ }).innerText()
          ).trim()
          if (got !== want)
            throw new Error(
              `「${got}」 — 목록 모델의 글 「${want}」이어야 한다`
            )
        })
      } finally {
        await page.close()
      }
    }
  }

  if (failures.length) throw new Error(failures.join(" / "))
}
