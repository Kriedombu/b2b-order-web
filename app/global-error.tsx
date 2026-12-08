"use client"

// U28 500 — 루트 레이아웃까지 죽었을 때(사이트 틀 · 글꼴 · 테마 CSS가 없다 — 이 화면이 문서 전체를 그린다 · Next 문서 global-error).
// 한국어 · 기기 설정(밝게 · 어둡게)을 따르는 최소 모양만 · 다시 시도 · 처음으로. metadata를 쓸 수 없어 <title>을 직접 둔다
import { useEffect } from "react"
import Link from "next/link"
import * as Sentry from "@sentry/nextjs"
import { appGlobalError as tx, common as tc } from "@/lib/copy/ko"

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])
  return (
    <html lang="ko">
      <body
        style={{
          margin: 0,
          fontFamily: "system-ui, -apple-system, sans-serif",
          colorScheme: "light dark",
          background: "Canvas",
          color: "CanvasText",
        }}
      >
        <title>{tx.munjegaSaenggyeotseupnida}</title>
        <main
          style={{
            maxWidth: 640,
            margin: "0 auto",
            padding: "96px 16px",
            display: "flex",
            flexDirection: "column",
            gap: 16,
            alignItems: "flex-start",
          }}
        >
          <p style={{ margin: 0, fontSize: 14 }}>500</p>
          <h1 style={{ margin: 0, fontSize: 28 }}>{tx.saiteureulYeolji}</h1>
          <p style={{ margin: 0, lineHeight: 1.6, wordBreak: "keep-all" }}>
            {tx.jamsiMunjega}
          </p>
          <div style={{ display: "flex", gap: 12 }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{ minHeight: 44, padding: "0 16px", fontSize: 16 }}
            >
              {tc.dasiSido}
            </button>
            <Link
              href="/"
              style={{
                minHeight: 44,
                display: "inline-flex",
                alignItems: "center",
                padding: "0 16px",
                color: "LinkText",
              }}
            >
              {tc.homeuro}
            </Link>
          </div>
        </main>
      </body>
    </html>
  )
}
