// 동작 시험 — 새 주문 id가 목 데이터 id와 겹치지 않는다(2026-10-25 · 계약 1.1.0 받을 때 판정 표가 흔들려 찾음)
// check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 목 데이터 주문 id는 연속이 아니다(or-01 ~ or-15 · 다온의 or-21). 새 번호를 「목 데이터 수 + 1」부터 세면 다섯 번째 새 주문이 or-21을 다시 받아
// 같은 id가 둘 — 그 id로 취소하면 옛 주문이 바뀌고 새 주문은 입금 대기로 남아 다온 탈퇴가 「진행 중 주문」으로 막혔다(동시 주문 승자에 따라 흔들림)
// 다온으로 무통장 주문을 여섯 번 내고 다온의 주문 id가 모두 다른지 · 새 주문을 그 id로 열면 그 주문인지 본다
import { AGREED } from "../lib/agreements.mjs"
import { logIn } from "../lib/login.mjs"

export const name = "새 주문 id 겹침 없음"

const SHIP = {
  receiver: "최두리",
  phone: "010-0000-0002",
  zip: "22020",
  address: "인천광역시 서구 견본대로 340",
  detail: null,
}

export async function run({ browser, base }) {
  const ctx = await browser.newContext()
  if (!(await logIn(ctx, base, "acc-dawon")))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const req = ctx.request
  const made = []
  for (let i = 0; i < 6; i++) {
    await req.post(`${base}/api/cart/lines`, {
      data: { lines: [{ productId: "bx-0101", quantity: 2 }] },
    })
    const cart = await (await req.get(`${base}/api/cart`)).json()
    const total = cart.totals.total
    const r = await req.post(`${base}/api/orders`, {
      data: {
        source: { kind: "cart" },
        agreements: AGREED, // 계약 1.10.0 R07 — 주문 약관 동의 필수
        shipping: SHIP,
        payMethod: "transfer",
        expectedTotal: total,
        expectedLines: cart.lines.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          packPrice: l.product.price?.packPrice ?? 0,
        })),
      },
    })
    if (r.status() !== 201) throw new Error(`주문 ${i + 1}: ${r.status()}`)
    made.push((await r.json()).id)
  }
  const list = await (await req.get(`${base}/api/orders?size=48`)).json()
  const ids = list.items.map((o) => o.id)
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i)
  const wrong = []
  for (const id of made) {
    const o = await (await req.get(`${base}/api/orders/${id}`)).json()
    if (o.status !== "awaiting_payment") wrong.push(`${id} ${o.status}`)
  }
  await ctx.close()
  if (dup.length || wrong.length)
    throw new Error(
      `겹친 id ${dup.join(",") || "없음"} · 새 주문인데 다른 주문이 열림 ${wrong.join(",") || "없음"} — 새 주문 ${made.join(",")}`
    )
  return `새 주문 ${made.length}개(${made[0]} ~ ${made.at(-1)}) · 다온 주문 ${ids.length}개 id 모두 다름`
}
