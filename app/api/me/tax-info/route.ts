import { getTaxInfo, saveTaxInfo } from "@/lib/mock/account"
import { jsonBody, respond, sessionCookie, slow } from "@/lib/mock/http"

// GET · POST /api/me/tax-info — 계약 getTaxInfo · saveTaxInfo(세금계산서 발행용 정보 — A17 · 통째로 바꿈)
export async function GET() {
  return respond(getTaxInfo(await sessionCookie()))
}

export async function POST(req: Request) {
  const [session, body] = await Promise.all([sessionCookie(), jsonBody(req)])
  await slow()
  return respond(saveTaxInfo(session, body))
}
