// U27 이용약관 — 본문은 components/legal/document-page.tsx(지금 판 · 본문 자리)
import type { Metadata } from "next"

import { DocumentPage } from "@/components/legal/document-page"
import { appTermsPage as tx } from "@/lib/copy/ko"

export const metadata: Metadata = { title: tx.iyongyakgwan }

export default function Page() {
  return <DocumentPage doc="terms" title={tx.iyongyakgwan} />
}
