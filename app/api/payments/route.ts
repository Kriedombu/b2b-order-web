import type { NextRequest } from "next/server"

import { respond, sessionCookie } from "@/lib/mock/http"
import { listPayments } from "@/lib/mock/commerce"

// GET /api/payments — 계약 listPayments. 결제 내역
export async function GET(req: NextRequest) {
  const session = await sessionCookie()
  const p = req.nextUrl.searchParams
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  return respond(
    listPayments(session, { page: num("page"), size: num("size") })
  )
}
