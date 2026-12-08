// 동작 시험 — 넘김 줄 (backlog 27 · B37). check:flow가 scripts/flow/*.mjs를 모두 읽어 돌린다
// 견본 /kit/rail의 첫 줄(카드 줄)에서, 360:
// 1. 처음: 「이전」 aria-disabled · 첫 점 aria-current · 줄(ul)은 relative
// 2. 「다음」 → 옮겨 가고 「이전」이 켜지고 둘째 점이 aria-current
// 3. 마지막 점 → 끝까지 · 「다음」 aria-disabled
// 4. 자동 넘김 없음 — 5.5초 그대로 두어도 처음 자리
// 5. 줄 폭이 0이 되었다 돌아와도 화면이 죽지 않는다(폭 0으로 나누면 쪽 수가 무한대 — 실측 결함: 360 전체 화면 캡처 중 Next 오류 화면)
// 6. 움직임 줄이기(reduced motion)면 「다음」이 미끄러지지 않고 바로 옮긴다
// 견본 화면이 없으면(이 레포처럼 견본을 지웠으면) 건너뛴다
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"
export const name = "넘김 줄"

const PATH = "/kit/rail"

export async function run({ browser, base }) {
  const failures = []
  const step = async (what, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${what}: ${e.message.split("\n")[0]}`)
    }
  }
  const parts = (page) => {
    const rail = page.locator("[data-slot=rail]").first()
    return {
      list: rail.locator("ul").first(),
      prev: rail.locator("[data-slot=rail-prev]"),
      next: rail.locator("[data-slot=rail-next]"),
      dots: rail.locator("[data-slot=rail-dots] button"),
    }
  }
  const left = (list) => list.evaluate((el) => Math.round(el.scrollLeft))
  // 미끄러짐이 멈출 때까지
  const settle = async (page, list) => {
    let a = await left(list)
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(80)
      const b = await left(list)
      if (b === a) return b
      a = b
    }
    return a
  }
  const disabled = (b) => b.getAttribute("aria-disabled")
  const current = (dots) =>
    dots.evaluateAll((bs) =>
      bs.findIndex((b) => b.getAttribute("aria-current") === "true")
    )

  const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message))
  try {
    const res = await openPage(page, base + PATH, { waitUntil: "load" })
    if (res?.status() === 404) return "견본 없음 — 건너뜀"
    const { list, prev, next, dots } = parts(page)
    await next.waitFor({ timeout: 5000 })

    await step("처음", async () => {
      if ((await disabled(prev)) !== "true")
        throw new Error("처음에 「이전」이 aria-disabled가 아니다")
      if ((await disabled(next)) === "true")
        throw new Error("처음에 「다음」이 꺼져 있다")
      if ((await dots.count()) < 2) throw new Error("점이 둘 이상이어야")
      if ((await current(dots)) !== 0)
        throw new Error("처음에 첫 점이 aria-current가 아니다")
      const pos = await list.evaluate((el) => getComputedStyle(el).position)
      if (pos !== "relative")
        throw new Error(`줄(ul)이 relative가 아니다 — ${pos}`)
    })

    await step(ko.componentsKitPageLinks.daeum, async () => {
      await press(next)
      const x = await settle(page, list)
      if (x <= 0) throw new Error("「다음」을 눌렀는데 줄이 옮겨 가지 않았다")
      if ((await disabled(prev)) === "true")
        throw new Error("옮긴 뒤에도 「이전」이 꺼져 있다")
      if ((await current(dots)) !== 1)
        throw new Error(
          `옮긴 뒤 aria-current 점이 ${(await current(dots)) + 1}번째 — 둘째여야`
        )
    })

    await step("마지막 점", async () => {
      await press(dots.last())
      await settle(page, list)
      const end = await list.evaluate(
        (el) => el.scrollLeft >= el.scrollWidth - el.clientWidth - 4
      )
      if (!end) throw new Error("마지막 점을 눌렀는데 끝까지 가지 않았다")
      if ((await disabled(next)) !== "true")
        throw new Error("끝에서 「다음」이 aria-disabled가 아니다")
    })

    await step("자동 넘김 없음", async () => {
      await page.reload({ waitUntil: "load" })
      await page.waitForTimeout(5500)
      const p = parts(page)
      if ((await left(p.list)) !== 0 || (await current(p.dots)) !== 0)
        throw new Error("5.5초 그대로 두었는데 줄이 저절로 넘어갔다")
    })

    await step("폭 0으로 줄였다 되돌리기", async () => {
      // 칸이 접히거나 다시 그려지는 동안 줄 폭이 0이 되어도(내용은 넘친 채) 화면이 죽지 않아야 한다
      // (display:none은 내용 폭도 0이라 이 결함을 못 잰다 — 줄 폭만 0으로)
      const list = parts(page).list
      await list.evaluate((el) => (el.style.width = "0px"))
      await page.waitForTimeout(200)
      if (errors.length)
        throw new Error(
          `줄 폭이 0일 때 화면이 죽었다 — ${errors[0].slice(0, 80)}`
        )
      await list.evaluate((el) => (el.style.width = ""), null, {
        timeout: 3000,
      })
      await page.waitForTimeout(300)
      if (errors.length)
        throw new Error(`화면 오류 — ${errors[0].slice(0, 80)}`)
      if ((await parts(page).dots.count()) < 2)
        throw new Error("되돌렸는데 점이 사라졌다")
    })
  } finally {
    await page.close()
  }

  await step("움직임 줄이기", async () => {
    const ctx = await browser.newContext({
      viewport: { width: 360, height: 800 },
      reducedMotion: "reduce",
    })
    try {
      const p = await ctx.newPage()
      await openPage(p, base + PATH, { waitUntil: "load" })
      const { list, next } = parts(p)
      await press(next)
      await p.waitForTimeout(30)
      const soon = await left(list)
      await p.waitForTimeout(700)
      const later = await left(list)
      if (later <= 0) throw new Error("「다음」을 눌렀는데 옮겨 가지 않았다")
      if (soon !== later)
        throw new Error(
          `움직임 줄이기인데 미끄러진다(30ms ${soon}px → 700ms ${later}px) — 바로 옮겨야`
        )
    } finally {
      await ctx.close()
    }
  })

  if (failures.length) throw new Error(failures.join(" / "))
}
