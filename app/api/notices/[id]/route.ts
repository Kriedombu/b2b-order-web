import { respond } from "@/lib/mock/http"
import { getNotice } from "@/lib/mock/support"

// GET /api/notices/{id} — 계약 getNotice. 공지 하나
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  return respond(getNotice(id))
}
