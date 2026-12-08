import type { NextRequest } from "next/server"

import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { listQuotes, requestQuote } from "@/lib/mock/quotes"

// GET /api/quotes — 계약 listQuotes. 내 견적(상태 · 쪽)
export async function GET(req: NextRequest) {
  const session = await sessionCookie()
  const p = req.nextUrl.searchParams
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  return respond(
    listQuotes(session, {
      status: p.get("status") ?? undefined,
      page: num("page"),
      size: num("size"),
    })
  )
}

// POST /api/quotes — 계약 requestQuote. 견적 요청(견적함 → 견적)
export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    requestQuote(session, body, req.headers.get("Idempotency-Key"))
  )
}
