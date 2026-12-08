// 동작 시험 — 쪽 수는 요청 상수가 아니라 응답의 쪽 크기로 센다 (backlog 51). check:flow가 scripts/flow/*.mjs를 모두 읽어 돌린다
// 1. 셈(components/kit/list-query.ts pageCountOf — node로 바로 부른다): 응답 size가 요청과 다를 때 쪽 수 = ⌈total / 응답 size⌉ ·
//    크기 0이면 1쪽
// 2. 화면: 검토 도구로 견본 목이 쪽 크기를 깎아 답하게 하고(POST /api/review/page-size { cap: 5 } — 요청 8보다 작게) 프리셋 견본 목록
//    (쪽 번호 변형)의 「N쪽 중」 = 깎인 응답으로 센 쪽 수 · 끝 쪽보다 큰 ?page=는 그 끝 쪽으로. 목이 요청 그대로 답하면 화면이 요청 상수로
//    세도 같은 수가 나와 잡지 못한다(검증에서 찾은 틈) — 그래서 깎는다
// 견본 화면이 없으면(이 레포처럼 견본을 지웠으면) 2는 건너뛴다
import { pageCountOf } from "../../components/kit/list-query.ts"
import { presetSamples } from "../lib/paths.mjs"
import { openPage } from "../lib/flow-ui.mjs"

export const name = "쪽 수 = 응답의 쪽 크기"

const CAP = 5 // 화면 흐름에서 견본 목이 답할 쪽 크기 — 견본 목록의 요청(8)보다 작다

// [total, 응답 size, 기대 쪽 수] — 요청은 늘 8개씩이라고 친다(서버가 5로 깎아 답한 경우 · 그대로 답한 경우 · 빈 결과 · 크기 0)
const CASES = [
  [12, 5, 3],
  [12, 8, 2],
  [16, 8, 2],
  [0, 8, 1],
  [12, 0, 1],
]

export async function run({ browser, base }) {
  const failures = []
  for (const [total, size, want] of CASES) {
    const got = pageCountOf({ total, size })
    if (got !== want)
      failures.push(
        `셈: total ${total} · 응답 size ${size} → ${got}쪽(기대 ${want})`
      )
  }

  const lists = presetSamples().filter((s) => !s.template)
  let screens = 0
  if (lists.length) {
    const cap = (value) =>
      fetch(`${base}/api/review/page-size`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cap: value }),
      }).then((r) => r.status)
    try {
      const capped = await cap(CAP)
      if (capped !== 204) throw new Error(`쪽 크기 상한 → ${capped}(기대 204)`)
      const served = await (await fetch(`${base}/api/items?size=8`)).json()
      if (served.size !== CAP)
        throw new Error(
          `견본 목이 쪽 크기를 깎지 않았다(요청 8 · 응답 size ${served.size} — 기대 ${CAP})`
        )
      const want = pageCountOf(served)
      if (want === Math.ceil(served.total / 8))
        throw new Error(
          `total ${served.total}이면 요청 상수(8)로 세도 ${want}쪽 — 어긋남을 잴 수 없다(목 데이터 수를 확인)`
        )
      for (const s of lists) {
        const page = await browser.newPage({
          viewport: { width: 360, height: 900 },
        })
        try {
          await openPage(page, base + s.list, { waitUntil: "load" })
          const label = page.getByText(/^전체 \d+페이지 중\s*$/).first()
          if (!(await label.count())) continue // 「더 보기」 변형 — 쪽 번호가 없다
          screens++
          const got = Number((await label.innerText()).match(/\d+/)[0])
          if (got !== want)
            failures.push(
              `${s.id} 목록: ${got}쪽 — 응답(total ${served.total} · size ${served.size})으로 센 ${want}쪽이어야 한다`
            )
          // 끝 쪽보다 큰 쪽 번호 → 응답으로 센 끝 쪽(지금 쪽 aria-current)
          await openPage(page, `${base}${s.list}?page=99`, {
            waitUntil: "load",
          })
          const current =
            (await page
              .locator("main a[aria-current=page][data-active=true]")
              .first()
              .textContent({ timeout: 3000 })
              .catch(() => "")) ?? ""
          if (Number(current.match(/\d+/)?.[0]) !== want)
            failures.push(
              `${s.id} 목록 ?page=99: 지금 쪽 「${current.trim()}」 — 응답으로 센 끝 쪽 ${want}이어야 한다`
            )
        } catch (e) {
          failures.push(`${s.id} 목록: ${e.message.split("\n")[0]}`)
        } finally {
          await page.close()
        }
      }
    } catch (e) {
      failures.push(`화면: ${e.message.split("\n")[0]}`)
    } finally {
      await cap(null)
    }
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return `셈 ${CASES.length} · 목록 화면 ${screens}`
}
