"use client"

// 목 결제 창의 결과 단추 — PG 창이 돌려줄 결과 셋(성공 · 실패 · 사용자 취소 — 계약 PaymentConfirm)을 사람이 고른다(W1)
// 고르면 confirmCardPayment(한 결과 한 Idempotency-Key — 끊기면 같은 키로 다시) → 주문 완료로. 실패 · 취소면 주문은 결제 대기로 남는다(A39)
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Alert, Button } from "@heroui/react"

import { useAttemptKey } from "@/components/command/attempt"
import { confirmCardPayment, isRetryable } from "@/lib/api/client"
import type { PaymentConfirm } from "@/lib/api/types"
import {
  componentsCheckoutMockPayWindow as tx,
  common as tc,
} from "@/lib/copy/ko"

const RESULTS: {
  result: PaymentConfirm["result"]
  label: string
  variant: "primary" | "outline" | "ghost"
}[] = [
  { result: "success", label: tx.gyeoljeSeonggong, variant: "primary" },
  { result: "fail", label: tx.gyeoljeSilpaeKadeusa, variant: "outline" },
  { result: "cancel", label: tx.gyeoljechangDatgi, variant: "ghost" },
]

export function MockPayWindow({
  orderId,
  amount,
}: {
  orderId: string
  amount: number
}) {
  const router = useRouter()
  const attempt = useAttemptKey()
  const [pending, setPending] = useState<PaymentConfirm["result"] | null>(null)
  const [error, setError] = useState<{
    title: string
    text: string
    retry: PaymentConfirm["result"] | null
  } | null>(null)

  const choose = async (result: PaymentConfirm["result"]) => {
    if (pending) return
    setPending(result)
    setError(null)
    // paymentKey는 비운다 — 「키 없는 success = 검토 모드 시험 결제」(W5 진행 기록 「카드 메모」 · 목도 같음). 가짜 키를 실으면
    // 백엔드는 토스 승인을 불러 거절받고 결제 실패가 된다(W5 백엔드 모드 실측 — 토스 「결제 진행 데이터가 존재하지 않습니다」). 진짜 키는 토스 결제창(B3)이 준다
    const body: PaymentConfirm = {
      result,
      amount,
      paymentKey: null,
      failReason: result === "fail" ? tx.kadeusagaGyeoljereul : null,
    }
    const r = await confirmCardPayment(orderId, body, attempt.keyFor(result))
    attempt.settle(r.ok || !isRetryable(r))
    if (r.ok) return router.push(`/orders/${orderId}/complete`)
    setPending(null)
    setError({
      title: r.problem.title,
      text: r.problem.detail ?? "",
      retry: isRetryable(r) ? result : null,
    })
  }

  return (
    <div className="flex flex-col gap-3">
      {RESULTS.map((x) => (
        <Button
          key={x.result}
          size="lg"
          fullWidth
          variant={x.variant}
          isDisabled={pending !== null && pending !== x.result}
          isPending={pending === x.result}
          onPress={() => choose(x.result)}
          data-pay-result={x.result}
        >
          {x.label}
        </Button>
      ))}
      <div aria-live="polite" className="empty:hidden">
        {error && (
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{error.title}</Alert.Title>
              {error.text && (
                <Alert.Description>{error.text}</Alert.Description>
              )}
              {error.retry && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2 self-start"
                  onPress={() => choose(error.retry!)}
                >
                  {tc.dasiSido}
                </Button>
              )}
            </Alert.Content>
          </Alert>
        )}
      </div>
    </div>
  )
}
