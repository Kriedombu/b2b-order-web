// 동작 시험 — 첫 화면 보조 칸의 오류는 그 칸에만 (backlog 43). check:flow가 scripts/flow/*.mjs를 모두 읽어 돌린다
// 프리셋 견본 첫 화면마다 ?state=aux-error(보조 조회 — 위치 — 만 실패한 모양)에서:
// 1. 첫 화면 전체 오류(「다시 시도」)가 아니다 — 본 조회의 칸(항목 카드)은 그대로 보인다
// 2. 묶음별 수 칸을 그리는 변형이면 그 칸에 오류 글([data-slot=directory-error])이 있고 그 칸의 줄은 없다
// 견본 화면이 없으면(이 레포처럼 견본을 지웠으면) 건너뛴다
import { presetSamples } from "../lib/paths.mjs"
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "첫 화면 보조 칸 오류"

export async function run({ browser, base }) {
  const homes = presetSamples().filter((s) => !s.template)
  if (!homes.length) return "견본 없음 — 건너뜀"
  const failures = []
  let directories = 0
  for (const s of homes) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    })
    try {
      await openPage(page, `${base}${s.home}?state=aux-error`, {
        waitUntil: "load",
      })
      const retry = await page
        .locator("main")
        .getByRole("link", { name: ko.common.dasiSido })
        .count()
      const cards = await page.locator(`main a[href^="${s.list}/"]`).count()
      if (retry || !cards)
        failures.push(
          `${s.id}: 보조 조회만 실패했는데 첫 화면이 전체 오류다(「다시 시도」 ${retry} · 항목 카드 ${cards})`
        )
      const section = page.locator("section[aria-labelledby=home-directory]")
      if (await section.count()) {
        directories++
        const error = await section
          .locator("[data-slot=directory-error]")
          .count()
        const rows = await section.locator(`a[href*="location="]`).count()
        if (error !== 1 || rows)
          failures.push(
            `${s.id}: 묶음별 수 칸 — 오류 글 ${error}(기대 1) · 줄 ${rows}(기대 0)`
          )
      }
    } catch (e) {
      failures.push(`${s.id}: ${e.message.split("\n")[0]}`)
    } finally {
      await page.close()
    }
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return `첫 화면 ${homes.length} · 묶음별 수 칸 ${directories}`
}
