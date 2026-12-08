// 우편번호 찾기 진짜 팝업(6차 고침 17 · 추정 말고 실측) — 게이트 밖 · 네트워크 필요(카카오 스크립트 · 검색 화면 · 검색 결과)
// 가입 · 다시 신청 · 계정 정보(회사 연락처) · 주문서 배송지마다: 읽기 전용 우편번호 칸을 사람처럼(좌표 마우스) 누르거나 Enter(주문서는 기본 주소 칸) →
// 6차 고침 20: 회사 주소의 「사업장 주소」 칸을 누르면 팝업 없음 · 팝업이 열린 채 한 번 더 누르면 창은 그대로 하나(open popupKey)
//   팝업 창 → 카카오 검색 화면(iframe)에 「테헤란로 152」 → 첫 결과의 도로명 주소 → 팝업이 닫히고 우편번호 06236 · 주소 「서울 강남구 테헤란로 152 …」가 칸에 들어가며 상세 주소 칸에 초점
// 흐름 시험(scripts/flow/w8-imp-postcode.mjs)은 가짜 스크립트로 같은 칸 동작을 게이트 안에서 본다 — 이것은 카카오 쪽이 바뀌었는지 · 팝업이 막히는지(CSP · 팝업 차단)를 본다
// 사용: pnpm build:review 뒤 `node scripts/check-postcode-popup.mjs`(ENGINES=chromium,firefox,webkit — 기본 크롬)
import * as playwright from "playwright"

import { editSection, openPage } from "./lib/flow-ui.mjs"
import { logIn } from "./lib/login.mjs"
import { startServer } from "./lib/server.mjs"
import { ko } from "../lib/copy/ko.ts"

const ENGINES = (process.env.ENGINES ?? "chromium").split(",")
const QUERY = "테헤란로 152"
const WANT_ZIP = "06236"
const WANT_ADDR = /^서울 강남구 테헤란로 152/

const SURFACES = [
  {
    name: ko.appLayout.gaip,
    path: "/signup",
    user: null,
    detail: "addressDetail",
    how: "mouse",
  },
  {
    name: "다시 신청",
    path: "/my/status",
    user: "acc-mirae",
    detail: "addressDetail",
    how: "enter-zip",
  },
  {
    name: ko.common.gyejeongJeongbo,
    path: "/my/account",
    user: "acc-hanbit",
    detail: "addressDetail",
    how: "mouse",
  },
  {
    name: ko.common.jumunseo,
    path: "/checkout",
    user: "acc-hanbit",
    detail: "detail",
    how: "enter",
  },
]

const failures = []
const lines = []
const server = await startServer("POSTCODE_PORT")
const base = server.base
try {
  for (const engine of ENGINES) {
    const browser = await playwright[engine].launch()
    try {
      for (const s of SURFACES) {
        await fetch(`${base}/api/review/reset`, { method: "POST" })
        const ctx = await browser.newContext({
          viewport: { width: 1280, height: 900 },
          locale: "ko-KR",
        })
        try {
          if (s.user) await logIn(ctx, base, s.user)
          if (s.path === "/my/account")
            await ctx.request.post(`${base}/api/me/reauth`, {
              data: { password: "test1234" },
            })
          if (s.path === "/checkout")
            await ctx.request.post(`${base}/api/cart/lines`, {
              data: { lines: [{ productId: "bx-0101", quantity: 2 }] },
            })
          const page = await ctx.newPage()
          await openPage(page, `${base}${s.path}`, { waitUntil: "load" })
          // 계정 정보는 보기 → 수정 구역(1.11.0 바 ②)
          if (s.path === "/my/account") await editSection(page, "company")
          const form = page.locator(`form:has(input[name=${s.detail}])`)
          const field = form.locator(
            `input[name=${s.how === "enter" ? "address" : "zip"}]`
          )
          await field.scrollIntoViewIfNeeded()
          await page.waitForTimeout(300)
          const popups = []
          page.on("popup", (p) => popups.push(p))
          // 6차 고침 20: 회사 주소의 「사업장 주소」 칸은 눌러도 팝업 없음
          if (s.detail === "addressDetail") {
            const a = await form.locator("input[name=address]").boundingBox()
            await page.mouse.click(a.x + 20, a.y + a.height / 2)
            await page.waitForTimeout(2500)
            if (popups.length)
              failures.push(
                `${engine} ${s.name}: 사업장 주소 칸을 누르니 팝업 ${popups.length}`
              )
            popups.length = 0
          }
          const popupP = page.waitForEvent("popup", { timeout: 15_000 })
          const hit = async () => {
            if (s.how === "mouse") {
              const b = await field.boundingBox()
              await page.mouse.click(b.x + 20, b.y + b.height / 2)
            } else {
              await field.focus()
              await page.keyboard.press("Enter")
            }
          }
          await hit()
          const popup = await popupP
          // 6차 고침 20: 열린 채 한 번 더 누르면 새 창 없이 그 창(popupKey) — 창 수를 센다
          await popup.waitForLoadState("domcontentloaded").catch(() => {})
          await page.bringToFront()
          await hit()
          await page.waitForTimeout(2500)
          const open = ctx.pages().filter((p) => p !== page && !p.isClosed())
          if (open.length !== 1)
            failures.push(
              `${engine} ${s.name}: 두 번 눌러 창 ${open.length}개(기대 1)`
            )
          lines.push(`${engine} ${s.name}: 두 번 눌러 창 ${open.length}개`)
          let frame = null
          for (let i = 0; i < 60 && !frame; i++) {
            frame = popup
              .frames()
              .find((f) =>
                /^https?:\/\/postcode\.map\.kakao\.com\//.test(f.url())
              )
            if (!frame) await popup.waitForTimeout(250)
          }
          if (!frame) throw new Error("팝업에 카카오 검색 화면 없음")
          const box = frame.locator("#region_name")
          await box.waitFor({ timeout: 10_000 })
          await box.fill(QUERY)
          await box.press("Enter")
          const first = frame
            .locator(".list_post_item button.link_post")
            .first()
          await first.waitFor({ timeout: 10_000 })
          const closed = popup.waitForEvent("close", { timeout: 10_000 })
          await first.click()
          await closed.catch(() => {})
          await page
            .waitForFunction(
              ([sel, want]) => document.querySelector(sel)?.value === want,
              [`input[name=zip]`, WANT_ZIP],
              { timeout: 8000 }
            )
            .catch(() => {})
          const zip = await form.locator("input[name=zip]").inputValue()
          const addr = await form.locator("input[name=address]").inputValue()
          const focused = await page.evaluate(
            () => document.activeElement?.getAttribute("name") ?? ""
          )
          const ok =
            zip === WANT_ZIP && WANT_ADDR.test(addr) && focused === s.detail
          lines.push(
            `${engine} ${s.name}(${s.how === "mouse" ? "우편번호 칸 누름" : s.how === "enter" ? "주소 칸 Enter" : "우편번호 칸 Enter"}): ${zip} · 「${addr}」 · 초점 ${focused}`
          )
          if (!ok)
            failures.push(
              `${engine} ${s.name}: ${zip} · 「${addr}」 · 초점 ${focused}`
            )
        } catch (e) {
          failures.push(`${engine} ${s.name}: ${e.message.split("\n")[0]}`)
        } finally {
          await ctx.close()
        }
      }
    } finally {
      await browser.close()
    }
  }
  await fetch(`${base}/api/review/reset`, { method: "POST" })
} finally {
  server.stop()
}

console.log(lines.join("\n"))
if (failures.length) {
  console.error(
    `우편번호 진짜 팝업 실패 ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `우편번호 진짜 팝업 통과 — ${ENGINES.join(" · ")} × ${SURFACES.length}화면`
)
