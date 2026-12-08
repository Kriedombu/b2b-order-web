// 동작 시험 — 데모 전환(백엔드 docs/데모-배포.md · 2026-11-17). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// U1 사업자등록증 상한 4MB(4,194,304바이트 — Vercel 함수 요청 본문 4.5MB 아래): 4MB + 1바이트 → 칸 아래 「4MB보다 큰 파일은 첨부할 수 없습니다」 · 딱 4MB → 오류 없음 ·
//    목 POST /api/uploads도 4MB + 1 → 409 FILE_INVALID
import { openPage } from "../lib/flow-ui.mjs"

export const name = "데모 전환(업로드 4MB)"

const MB4 = 4 * 1024 * 1024
const JPEG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00,
])
const jpeg = (size) => {
  const b = Buffer.alloc(size)
  JPEG.copy(b)
  return b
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

  await section("U1 사업자등록증 4MB", async () => {
    const ctx = await browser.newContext({ locale: "ko-KR" })
    try {
      const page = await ctx.newPage()
      await openPage(page, `${base}/signup`, { waitUntil: "load" })
      const input = page.locator("input[type=file][name=bizCert]")
      await input.setInputFiles({
        name: "big.jpg",
        mimeType: "image/jpeg",
        buffer: jpeg(MB4 + 1),
      })
      await page.waitForTimeout(300)
      const big = await input.evaluate((el) => el.validationMessage)
      await input.setInputFiles({
        name: "ok.jpg",
        mimeType: "image/jpeg",
        buffer: jpeg(MB4),
      })
      await page.waitForTimeout(300)
      const ok = await input.evaluate((el) => el.validationMessage)
      const r = await ctx.request.post(`${base}/api/uploads`, {
        multipart: {
          file: {
            name: "big.jpg",
            mimeType: "image/jpeg",
            buffer: jpeg(MB4 + 1),
          },
        },
      })
      const bad = []
      if (!/4(\.0)?MB보다 큰 파일/.test(big))
        bad.push(`4MB + 1 칸 오류 「${big}」`)
      if (ok) bad.push(`딱 4MB 칸 오류 「${ok}」`)
      if (r.status() !== 409) bad.push(`목 올리기 4MB + 1 → ${r.status()}`)
      if (bad.length) throw new Error(bad.join(" · "))
    } finally {
      await ctx.close()
    }
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return "업로드 4MB(칸 · 목)"
}
