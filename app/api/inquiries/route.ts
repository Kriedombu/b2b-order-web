import type { NextRequest } from "next/server"

import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"
import { createInquiry, listInquiries } from "@/lib/mock/support"

// GET /api/inquiries — 계약 listInquiries. 내 문의
export async function GET(req: NextRequest) {
  const session = await sessionCookie()
  const p = req.nextUrl.searchParams
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  return respond(
    listInquiries(session, { page: num("page"), size: num("size") })
  )
}

// POST /api/inquiries — 계약 createInquiry. 문의하기
export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(
    createInquiry(session, body, req.headers.get("Idempotency-Key"))
  )
}
