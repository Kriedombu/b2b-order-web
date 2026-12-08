import type { NextRequest } from "next/server"

import type { ProductQuery } from "@/lib/api/types"
import { respond, sessionCookie } from "@/lib/mock/http"
import { listProducts } from "@/lib/mock/service"

// GET /api/products — 계약 listProducts. 조건이 틀리면 목이 400(problem+json)으로 답한다
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const text = (k: string) => p.get(k) ?? undefined
  const num = (k: string) => (p.has(k) ? Number(p.get(k)) : undefined)
  const flag = (k: string) =>
    p.get(k) === "true" ? true : p.get(k) === "false" ? false : undefined
  const query: ProductQuery = {
    category: text("category"),
    tab: text("tab") as ProductQuery["tab"],
    q: text("q"),
    field: text("field") as ProductQuery["field"],
    inStock: flag("inStock"),
    sort: text("sort") as ProductQuery["sort"],
    page: num("page"),
    size: num("size"),
  }
  return respond(listProducts(await sessionCookie(), query))
}
