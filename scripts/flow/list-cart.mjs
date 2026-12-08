// 동작 시험 — U02 여러 품목 한꺼번에 담기(A19 · 이 레포의 첫 화면 명령 흐름 — check-flow 2절). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 한빛(거래처)으로 /products?category=box(박스 다섯이 한 쪽에)에서:
// 1. 수량 칸: 처음 비어 있음 → + 한 번이면 MOQ(무지 정사각 박스 200 — MOQ 5 · 단위 5) → + 10 → − 5 · 입력 글자 16px 이상(브라우저 점검 16)
// 2. 두 품목 담기 → 알림 · 막대가 사라지고 · 머리글 장바구니 수 = API 장바구니 줄 수(화면을 다시 읽는다)
// 3. 일부 거절: 재고 1인 상품을 2묶음 + 다른 상품 → 거절 줄과 사유가 보이고, 거절된 품목만 고른 채 남는다
// 4. 두 번 누르기: 담기 단추를 빠르게 두 번 → 한 번만 담김(브라우저 점검 6)
// 5. 끊김 → 다시 시도: 첫 요청은 서버가 처리하고 응답만 끊김 → 「다시 시도」 → 같은 Idempotency-Key · 수량은 한 번만(브라우저 점검 11 · 검수 2-5)
import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "U02 한꺼번에 담기(화면 명령 흐름)"

const PATH = "/products?category=box"
// 이름표가 묶음(group) · 입력 칸 둘에 붙어 입력 칸으로 좁힌다
const field = (page, name) =>
  page.locator("input").and(page.getByLabel(`『${name}』 수량(묶음)`))
const plus = (page, name) =>
  page.getByRole("button", { name: `『${name}』 수량 늘리기` })
const minus = (page, name) =>
  page.getByRole("button", { name: `『${name}』 수량 줄이기` })
const submit = (page) => page.locator("[data-slot=cart-submit]")
// 절마다 빈 막대에서 — 담을 목록은 새로고침에도 남으므로(2차 검토 7) 저장값을 지우고 새로고침
const fresh = async (page) => {
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage))
      if (k.startsWith("b2b-picks:")) localStorage.removeItem(k)
  })
  await page.reload({ waitUntil: "load" })
}

async function cartQty(ctx, base, id) {
  const c = await (await ctx.request.get(`${base}/api/cart`)).json()
  return {
    lines: c.lines.length,
    qty: c.lines.find((l) => l.product.id === id)?.quantity ?? 0,
  }
}

export async function run({ browser, base }) {
  const failures = []
  // 마디마다 따로 — 한 마디가 예외로 멈춰도 다음 마디 · 이미 적은 판정이 보고에 남는다
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (!(await logIn(ctx, base, "acc-hanbit")))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  try {
    await openPage(page, base + PATH, { waitUntil: "load" })

    await section("1. 수량 칸 규칙", async () => {
      // 1. 수량 칸 규칙 — 택배 박스 1호(MOQ 2 · 단위 1)로 MOQ 시작을, 무지 정사각 박스 200(MOQ 5 · 단위 5)으로 단위 배수를 본다
      const steps = async (name, ops) => {
        const v = [await field(page, name).inputValue()]
        for (const op of ops) {
          await press((op === "+" ? plus : minus)(page, name))
          v.push(await field(page, name).inputValue())
        }
        return v.join(",")
      }
      // MOQ에서 −는 꺼진다(2차 검토 4 · 2026-11-09 — 손 시험 ⑥의 「MOQ에서 −면 비움」을 되돌림 · 빼는 것은 「품목 제거」로만)
      const moqRun = await steps("택배 박스 1호", ["+", "+", "-"])
      const atMin = await minus(page, "택배 박스 1호").isDisabled()
      if (moqRun !== ",2,3,2" || !atMin)
        failures.push(
          `수량 칸 MOQ 시작(택배 박스 1호 MOQ 2 · 단위 1) 비어 있음 → + → + → −: ${moqRun} · MOQ에서 − 꺼짐 ${atMin}(기대 ,2,3,2 · true)`
        )
      const box = "무지 정사각 박스 200"
      const stepRun = await steps(box, ["+", "+"])
      if (stepRun !== ",5,10")
        failures.push(
          `수량 칸 단위 배수(무지 정사각 박스 200 MOQ 5 · 단위 5) 비어 있음 → + → +: ${stepRun}(기대 ,5,10)`
        )
      const font = await field(page, box).evaluate((el) =>
        parseFloat(getComputedStyle(el).fontSize)
      )
      if (font < 16)
        failures.push(`수량 칸 글자 ${font}px(16px 이상 — 아이폰 확대)`)
    })

    await section("2. 두 품목 담기", async () => {
      // 2. 두 품목 담기(택배 박스 1호 2 · 무지 정사각 박스 200 10)
      const before = await cartQty(ctx, base, "bx-0210")
      await press(submit(page))
      await page
        .locator("[data-slot=cart-bar]")
        .waitFor({ state: "detached", timeout: 8000 })
      const after = await cartQty(ctx, base, "bx-0210")
      // 담기 뒤 화면을 다시 읽는다(router.refresh) — 머리글 수가 API 줄 수가 되기를 기다린다
      await page
        .locator('header a[href="/cart"]')
        .filter({ hasText: `장바구니 ${after.lines}개` })
        .waitFor({ timeout: 8000 })
        .catch(() => {})
      const header = await page.locator('header a[href="/cart"]').innerText()
      if (
        after.qty !== before.qty + 10 ||
        !header.includes(`장바구니 ${after.lines}개`)
      )
        failures.push(
          `두 품목 담기: bx-0210 ${before.qty} → ${after.qty}(+10) · 머리글 「${header.trim()}」(기대 장바구니 ${after.lines}개)`
        )
    })

    await section("3. 일부 거절", async () => {
      // 3. 일부 거절 — 택배 박스 5호 재고 1
      await ctx.request.post(`${base}/api/review/staff/products`, {
        data: { productId: "bx-0105", stock: 1 },
      })
      await fresh(page)
      await press(plus(page, "택배 박스 5호"))
      await press(plus(page, "택배 박스 5호"))
      await press(plus(page, "택배 박스 3호"))
      await press(submit(page))
      const rejected = page.locator("[data-slot=cart-rejected]")
      await rejected.waitFor({ timeout: 8000 })
      const text = await rejected.innerText()
      const left = await page.locator("[data-slot=cart-bar]").innerText()
      if (
        !text.includes("택배 박스 5호") ||
        !text.includes(ko.componentsProductsFilterPanel.jaego) ||
        !/1\s*개 품목/.test(left)
      )
        failures.push(
          `일부 거절: 사유 「${text}」 · 막대 「${left.replace(/\s+/g, " ")}」(거절 품목만 남아야)`
        )
      await field(page, "택배 박스 5호").fill("")
      await field(page, "택배 박스 5호").blur()
    })

    await section("4. 두 번 누르기", async () => {
      // 4. 두 번 누르기
      await fresh(page)
      const once = await cartQty(ctx, base, "bx-0399")
      await press(
        plus(
          page,
          "친환경 재생지 크라프트 택배 박스 5호(가로 410 × 세로 310 × 높이 280mm · 이중골 BB · 무지)"
        )
      )
      await submit(page).dblclick()
      await page
        .locator("[data-slot=cart-bar]")
        .waitFor({ state: "detached", timeout: 8000 })
      const twice = await cartQty(ctx, base, "bx-0399")
      if (twice.qty !== once.qty + 2)
        failures.push(
          `두 번 누르기: bx-0399 ${once.qty} → ${twice.qty}(+2 한 번만)`
        )
    })

    await section("5. 끊김 → 다시 시도", async () => {
      // 5. 끊김 → 다시 시도
      await fresh(page)
      const keys = []
      let first = true
      let firstStatus = 0
      await page.route("**/api/cart/lines", async (route) => {
        keys.push(route.request().headers()["idempotency-key"])
        if (!first) return route.continue()
        first = false
        firstStatus = (await route.fetch()).status() // 서버는 처리했다
        await route.abort("connectionreset") // 응답만 끊긴다
      })
      const start = await cartQty(ctx, base, "bx-0101")
      await press(plus(page, "택배 박스 1호"))
      await press(submit(page))
      await page
        .getByRole("button", { name: ko.common.dasiSido })
        .waitFor({ timeout: 8000 })
      await press(page.getByRole("button", { name: ko.common.dasiSido }))
      await page
        .locator("[data-slot=cart-bar]")
        .waitFor({ state: "detached", timeout: 8000 })
      await page.unroute("**/api/cart/lines")
      const end = await cartQty(ctx, base, "bx-0101")
      if (
        firstStatus !== 200 ||
        keys.length !== 2 ||
        keys[0] !== keys[1] ||
        end.qty !== start.qty + 2
      )
        failures.push(
          `끊김 → 다시 시도: 첫 응답 ${firstStatus} · 키 ${keys.join(" / ")} · bx-0101 ${start.qty} → ${end.qty}(+2 한 번만 · 같은 키)`
        )
    })
  } finally {
    await ctx.close()
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return "수량 칸 규칙 · 두 품목 · 일부 거절 · 두 번 누르기 · 끊김 뒤 같은 키"
}
