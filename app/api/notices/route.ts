import type { NextRequest } from "next/server"

import { respond } from "@/lib/mock/http"
import { listNotices } from "@/lib/mock/support"

// GET /api/notices — 계약 listNotices. 공지사항
export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  return respond(listNotices({ page: num("page"), size: num("size") }))
}
