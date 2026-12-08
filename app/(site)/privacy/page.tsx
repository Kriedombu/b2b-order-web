// U27 개인정보 처리방침 — 본문은 components/legal/document-page.tsx(지금 판 · 본문 자리)
import type { Metadata } from "next"

import { DocumentPage } from "@/components/legal/document-page"
import { appPrivacyPage as tx } from "@/lib/copy/ko"

export const metadata: Metadata = { title: tx.gaeinjeongboCheoribangchim }

export default function Page() {
  return <DocumentPage doc="privacy" title={tx.gaeinjeongboCheoribangchim} />
}
