"use client"

// 카드 결제 다시 하기 — 결제 대기 카드 주문(계약 actions의 pay_card)에서 결제 창(PG — W1은 목)을 연다(A39)
// 한 시도 한 Idempotency-Key · 결제할 수 없으면(기한 지남 · 이미 결제) 사유를 보이고 화면을 다시 읽는다
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Alert, Button } from "@heroui/react"
import { CreditCardIcon } from "lucide-react"

import { useAttemptKey } from "@/components/command/attempt"
import { isRetryable, startCardPayment } from "@/lib/api/client"
import {
  componentsCheckoutPayCardButton as tx,
  common as tc,
} from "@/lib/copy/ko"

export function PayCardButton({
  orderId,
  label = tx.kadeuroGyeoljehagi,
}: {
  orderId: string
  label?: string
}) {
  const router = useRouter()
  const attempt = useAttemptKey()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<{
    title: string
    text: string
    retry: boolean
  } | null>(null)

  const pay = async () => {
    if (pending) return
    setPending(true)
    setError(null)
    const r = await startCardPayment(orderId, attempt.keyFor(orderId))
    attempt.settle(r.ok || !isRetryable(r))
    if (r.ok) return window.location.assign(r.data.checkoutUrl)
    setPending(false)
    setError({
      title: r.problem.title,
      text: r.problem.detail ?? "",
      retry: isRetryable(r),
    })
    if (!isRetryable(r)) router.refresh()
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        size="lg"
        isPending={pending}
        onPress={pay}
        data-slot="pay-card"
        className="self-start"
      >
        <CreditCardIcon aria-hidden className="size-4" />
        {error?.retry ? tc.dasiSido : label}
      </Button>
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
    </div>
  )
}
