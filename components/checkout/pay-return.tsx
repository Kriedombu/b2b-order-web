"use client"

// 토스 결제창에서 돌아온 쪽(성공 · 실패 — W2 판정 T3) — 열리면 결과를 백엔드에 한 번 알리고(confirmCardPayment) 주문 완료로 간다
//   성공: 백엔드가 시크릿 키로 토스 승인(10분 안 — 토스 문서) · 실패 · 사용자 취소: PG를 부르지 않고 결제 실패 · 결제 대기로 남는다(A39)
//   어느 쪽이든 200이면 주문 완료가 결제 상태를 보인다(실패면 「결제가 되지 않았어요 · 다시 결제」 — T5 지금 화면 그대로)
// 한 결과 한 Idempotency-Key — 끊기면 같은 키로 다시. 다시 불러온 쪽(이미 처리)은 서버 쪽에서 주문 완료로 보낸다(page.tsx)
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { Alert, Button, Spinner } from "@heroui/react"

import { useAttemptKey } from "@/components/command/attempt"
import { confirmCardPayment, isRetryable } from "@/lib/api/client"
import type { PaymentConfirm } from "@/lib/api/types"
import { componentsCheckoutPayReturn as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export function PayReturn({
  orderId,
  body,
}: {
  orderId: string
  body: PaymentConfirm
}) {
  const router = useRouter()
  const attempt = useAttemptKey()
  const sent = useRef(false)
  const [error, setError] = useState<{
    title: string
    text: string
    retry: boolean
  } | null>(null)
  const complete = `/orders/${encodeURIComponent(orderId)}/complete`

  const send = useCallback(async () => {
    setError(null)
    const r = await confirmCardPayment(
      orderId,
      body,
      attempt.keyFor(body.result)
    )
    attempt.settle(r.ok || !isRetryable(r))
    if (r.ok) return router.replace(complete)
    setError({
      title: r.problem.title,
      text: r.problem.detail ?? "",
      retry: isRetryable(r),
    })
  }, [attempt, body, complete, orderId, router])

  useEffect(() => {
    if (sent.current) return
    sent.current = true
    void send()
  }, [send])

  return (
    <div className="flex flex-col gap-3" data-slot="pay-return">
      {!error && (
        <p className="flex items-center gap-2 text-sm" aria-live="polite">
          <Spinner size="sm" aria-label={tx.gyeoljeGyeolgwareul} />
          {tx.gyeoljeGyeolgwareul2}
        </p>
      )}
      <div aria-live="polite" className="empty:hidden">
        {error && (
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{error.title}</Alert.Title>
              {error.text && (
                <Alert.Description>{error.text}</Alert.Description>
              )}
            </Alert.Content>
          </Alert>
        )}
      </div>
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          {error.retry && (
            <Button size="lg" onPress={() => void send()}>
              {tc.dasiSido}
            </Button>
          )}
          <TextLink href={complete}>{tc.jumuneuroDolagagi}</TextLink>
        </div>
      )}
    </div>
  )
}
