// 공유 미리보기 그림(Open Graph · 1200 × 630) — 메신저 · 검색에 사이트 주소를 붙이면 보이는 그림. 빌드 때 한 번 그린다(Next 문서 opengraph-image)
// 한글은 Pretendard(otf — 그림 그리기가 woff2를 읽지 못한다). 색은 프리셋 d-b3의 짙은 초록 띠 · 밝은 글자
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"

import { siteConfig } from "@/lib/site"
import { appOpengraphImage as tx } from "@/lib/copy/ko"

export const alt = `${siteConfig.name} — ${siteConfig.description}`
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const font = (w: string) =>
  readFile(
    join(
      process.cwd(),
      `node_modules/pretendard/dist/public/static/Pretendard-${w}.otf`
    )
  )

export default async function Image() {
  const [bold, regular] = await Promise.all([font("Bold"), font("Regular")])
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: "#1f3a33",
        color: "#f4f7f2",
        fontFamily: "Pretendard",
      }}
    >
      <div style={{ fontSize: 40, opacity: 0.8 }}>
        {tx.georaecheoJeonyongJumun}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ fontSize: 112, fontWeight: 700 }}>{siteConfig.name}</div>
        <div style={{ fontSize: 44 }}>{siteConfig.description}</div>
      </div>
      <div style={{ fontSize: 32, opacity: 0.8 }}>
        {tx.georaecheoGagyeokGyeonjeok}
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Pretendard", data: bold, style: "normal", weight: 700 },
        { name: "Pretendard", data: regular, style: "normal", weight: 400 },
      ],
    }
  )
}
