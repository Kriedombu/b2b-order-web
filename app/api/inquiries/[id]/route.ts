import { respond, sessionCookie } from "@/lib/mock/http"
import { getInquiry } from "@/lib/mock/support"

// GET /api/inquiries/{id} — 계약 getInquiry. 내 문의 하나
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const [{ id }, session] = await Promise.all([params, sessionCookie()])
  return respond(getInquiry(session, id))
}
