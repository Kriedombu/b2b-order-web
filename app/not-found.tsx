import type { Metadata } from "next"

import { PresetShell } from "@/components/presets/preset-shell"
import { NotFoundBody } from "@/components/site/not-found-body"
import { siteConfig } from "@/lib/site"
import { appNotFound as tx } from "@/lib/copy/ko"

// Next 기본 404는 영어 문구다. 한국어 화면으로 바꾼다.
// 루트 not-found는 주소가 없을 때(어느 라우트에도 맞지 않음) 루트 레이아웃(셸 없음) 안에 그려진다 — 셸은 lib/site.ts의 preset으로 여기서 그린다 (backlog 30 · B39)
// 사이트 화면(app/(site))에서 notFound()가 나면 app/(site)/not-found.tsx가 사이트 레이아웃 셸 안에 본문만 그린다 — 여기서 셸을 또 그리면 머리글이 둘이 됐다(W6 재검토 WR-07)
export const metadata: Metadata = { title: tx.peijireulChateulSu }

export default function NotFound() {
  return (
    <PresetShell id={siteConfig.preset}>
      <NotFoundBody />
    </PresetShell>
  )
}
