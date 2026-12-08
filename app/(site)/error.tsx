"use client"

// U28 500 — 사이트 화면이 그리다 죽으면(서버 · 브라우저 오류) 사이트 틀 안에서 한국어로(검수 4-6): 무슨 일 · 다시 시도(retry — 다시 받아 그림) · 처음으로
// 오류 추적(Sentry — lib/sentry.ts)이 켜져 있으면 보낸다(꺼져 있으면 아무것도 안 함). 오류 내용(message · stack)은 화면에 보이지 않는다
import { useEffect } from "react"
import { Button } from "@heroui/react"
import * as Sentry from "@sentry/nextjs"

import { Container } from "@/components/site/container"
import { appError as tx, common as tc } from "@/lib/copy/ko"
import { ButtonLink } from "@/components/kit/button-link"

export default function SiteError({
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
    <Container className="flex flex-col items-start gap-6 py-24">
      <p className="text-sm font-semibold text-muted">500</p>
      <h1 data-slot="error-title" className="text-3xl font-bold">
        {tx.peijireulPyosihaji}
      </h1>
      <p className="break-keep text-muted">{tx.jamsiMunjega}</p>
      <div className="flex flex-wrap gap-3">
        <Button size="lg" onPress={() => retry()} data-slot="error-retry">
          {tc.dasiSido}
        </Button>
        <ButtonLink href="/" tone="outline" size="lg">
          {tc.homeuro}
        </ButtonLink>
      </div>
    </Container>
  )
}
