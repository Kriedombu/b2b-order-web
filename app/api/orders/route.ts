import type { NextRequest } from "next/server"

import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { listOrders, placeOrder } from "@/lib/mock/commerce"

// GET /api/orders — 계약 listOrders. 내 주문(찾기 · 상태 · 기간 · 쪽)
export async function GET(req: NextRequest) {
  const session = await sessionCookie()
  const p = req.nextUrl.searchParams
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  return respond(
    listOrders(session, {
      q: p.get("q") ?? undefined,
      status: p.get("status") ?? undefined,
      from: p.get("from") ?? undefined,
      to: p.get("to") ?? undefined,
      page: num("page"),
      size: num("size"),
    })
  )
}

// POST /api/orders — 계약 placeOrder. 주문서 제출 — 단가 고정 · 재고 빼기
export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(placeOrder(session, body, req.headers.get("Idempotency-Key")))
}
