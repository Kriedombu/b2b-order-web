// 동작 시험 — W8 개선 묶음 Y · R01(승인 전 화면 — 남은 9곳). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 반려 계정(미래)이 주문 · 견적 화면을 열면 대기와 같은 「가입 승인 뒤에 이용할 수 있어요」가 나왔다 → 반려면 홈과 같은 뜻
// 「가입이 반려되었습니다 · 사유를 확인하고 다시 신청해 주세요」 + 가입 상태 링크. 대기(새봄)는 지금 글 그대로(반려 글이 나오지 않음)
// 화면: 장바구니 · 주문서 · 견적함 · 주문 내역 · 주문 상세 · 견적 내역 · 견적 상세 · 주문 완료(페이지 여덟) + 마이페이지 앞문(myGate — 결제 내역 · 배송 현황 · 세금계산서)
import { logIn } from "../lib/login.mjs"
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "W8 개선 Y · R01 승인 전 화면(반려 · 대기)"

const PATHS = [
  "/cart",
  "/checkout",
  "/quote-basket",
  "/my/orders",
  "/my/orders/x-0001",
  "/my/quotes",
  "/my/quotes/x-0001",
  "/orders/x-0001/complete",
  "/my/payments",
  "/my/shipping",
  "/my/tax-info",
]
const REJECTED_TITLE = ko.componentsHomeHomeSections.gaipiBanryeodoeeotseupnida
const REJECTED_TEXT = "사유를 확인하고 다시 신청해 주십시오"

export async function run({ browser, base }) {
  const failures = []
  for (const [user, rejected] of [
    ["acc-mirae", true],
    ["acc-saebom", false],
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "ko-KR",
    })
    if (!(await logIn(ctx, base, user)))
      throw new Error("시험 로그인이 404 — 검토 빌드인가")
    const page = await ctx.newPage()
    const bad = []
    for (const path of PATHS) {
      try {
        await openPage(page, base + path, { waitUntil: "load" })
        const main = page.locator("main")
        const text = (await main.innerText()).replace(/\s+/g, " ")
        const status = await main.locator('a[href="/my/status"]').count()
        const says =
          text.includes(REJECTED_TITLE) && text.includes(REJECTED_TEXT)
        if (rejected && !says)
          bad.push(`${path} 반려 글 없음(「${text.slice(0, 50)}」)`)
        if (!rejected && text.includes(REJECTED_TITLE))
          bad.push(`${path} 대기인데 반려 글`)
        if (!status) bad.push(`${path} 가입 상태 링크 없음`)
      } catch (e) {
        bad.push(`${path} ${e.message.split("\n")[0]}`)
      }
    }
    await ctx.close()
    if (bad.length) failures.push(`${user}: ${bad.join(" · ")}`)
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return "R01 — 반려 계정은 반려 글 · 대기 계정은 대기 글(11곳)"
}
