import { uploadFile } from "@/lib/mock/account"
import { respond, slow } from "@/lib/mock/http"

// POST /api/uploads — 계약 uploadFile(multipart/form-data · file 하나). JPG · PNG · 4MB까지(데모 전환 2026-11-17 — 전 10MB) — 아니면 409 FILE_INVALID(형식은 파일 앞머리로 판정 — 계약 1.6.0)
// 목은 파일 내용을 저장하지 않고 이름 · 크기 · 판정한 형식만 남긴다
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null)
  const file = form?.get("file")
  await slow()
  return respond(
    uploadFile(
      file instanceof File
        ? {
            name: file.name,
            size: file.size,
            head: new Uint8Array(await file.slice(0, 8).arrayBuffer()),
          }
        : null
    )
  )
}
