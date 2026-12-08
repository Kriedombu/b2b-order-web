"use client"

// 토스페이먼츠 결제창(구버전 — W2 판정 T1 「구버전 결제창으로 진행」 2026-10-25) — 일반 빌드의 카드 결제
// 쪽이 열리면 바로 결제창을 띄운다(T2). 막히거나 사람이 닫으면 사유와 「결제창 다시 열기」 · 주문으로 돌아가기
// 근거(토스 공식 문서 guides/v2/payment-window/integration.md · sdk/v2/js/payment.md):
//   SDK <script src="https://js.tosspayments.com/v2/standard"> → TossPayments(clientKey).payment({ customerKey: TossPayments.ANONYMOUS })(비회원 —
//   카드 저장 · 브랜드페이를 쓰지 않는다) → requestPayment({ method: "CARD", amount: { currency: "KRW", value }, orderId, orderName, successUrl, failUrl })
//   orderId = 주문 번호(W5 진행 기록 「카드 메모」 — 6~64자 영문 숫자 - _ =) · orderName 100자 이하 · successUrl · failUrl은 origin 포함
//   PC는 이 쪽 위에 결제창(iframe)이 겹치고 모바일은 결제창으로 이동한다 — 결과는 둘 다 돌아오는 쪽(성공 · 실패)으로(T3)
// W8 개선(R39 · 단골-14 · R32 — scripts/check-toss-window.mjs가 일반 빌드 + 가짜 SDK로 잰다):
//   SDK를 못 불러오면 「새로고침」(다시 열기는 SDK가 없어 소용없다) · 사람이 닫으면(SDK 거절 code USER_CANCEL — 토스 문서 sdk/v2/error-codes)
//   토스 문구(「취소되었습니다.」) 대신 주문 번호 · 결제 대기 · 기한 · 뒤로 가기로 다시 들어오면(navigation type back_forward — 모바일은 결제창이 다른 쪽이라
//   뒤로 가면 이 쪽이 새로 열린다) 결제창을 저절로 띄우지 않고 「결제창 다시 열기」만(3엔진 실측: 전에는 다시 띄움)
// 클라이언트 키(NEXT_PUBLIC_TOSS_CLIENT_KEY — test_ck_ · 브라우저에 가도 되는 값)만 쓴다. 시크릿 키는 백엔드만
import Script from "next/script"
import { useCallback, useEffect, useRef, useState } from "react"
import { Alert, Button, Spinner } from "@heroui/react"

import { josa } from "@/lib/josa"
import {
  componentsCheckoutTossPayWindow as tx,
  common as tc,
} from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

const SDK = "https://js.tosspayments.com/v2/standard"
const CLIENT_KEY = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY ?? ""

type TossPayment = {
  requestPayment(req: {
    method: "CARD"
    amount: { currency: "KRW"; value: number }
    orderId: string
    orderName: string
    successUrl: string
    failUrl: string
  }): Promise<void>
}
type TossPaymentsSdk = ((clientKey: string) => {
  payment(opts: { customerKey: string }): TossPayment
}) & { ANONYMOUS: string }

declare global {
  interface Window {
    TossPayments?: TossPaymentsSdk
  }
}

export function TossPayWindow({
  orderId,
  orderNumber,
  orderName,
  amount,
  deadline,
}: {
  orderId: string
  orderNumber: string
  orderName: string
  amount: number
  /** 결제 기한 표기(「11월 13일 (금) 24:00」) — 없으면 null */
  deadline: string | null
}) {
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const [error, setError] = useState<string | null>(
    CLIENT_KEY ? null : tx.gyeoljereulJunbihaji
  )
  const tried = useRef(false)
  // 「주문 ○○은 결제 대기로 남아 있어요 · ○월 ○일 (요일) 24:00까지 결제할 수 있어요.」
  const waiting = tx.gyeoljeDaegiroNama(
    josa(tx.jumun(orderNumber), "은/는"),
    deadline ? tx.kkajiGyeoljehalSu(deadline) : "."
  )

  const request = useCallback(async () => {
    const sdk = window.TossPayments
    if (!sdk || !CLIENT_KEY) return
    setError(null)
    setOpen(true)
    try {
      const base = `${window.location.origin}/checkout/pay/${encodeURIComponent(orderId)}`
      await sdk(CLIENT_KEY)
        .payment({ customerKey: sdk.ANONYMOUS })
        .requestPayment({
          method: "CARD",
          amount: { currency: "KRW", value: amount },
          orderId: orderNumber,
          orderName: orderName.slice(0, 100),
          successUrl: `${base}/success`,
          failUrl: `${base}/fail`,
        })
    } catch (e) {
      // 결제창을 닫음 · 띄우지 못함 — 주문은 결제 대기 그대로(다시 열 수 있다)
      const { code, message } = (e ?? {}) as { code?: string; message?: string }
      setError(
        code === "USER_CANCEL" || code === "PAY_PROCESS_CANCELED"
          ? tx.gyeoljechangeul(waiting)
          : `${message || tx.gyeoljechangi} ${waiting}`
      )
      setOpen(false)
    }
  }, [amount, orderId, orderName, orderNumber, waiting])

  // 쪽이 열리면 한 번 바로 띄운다(T2) — 뒤로 가기로 다시 들어온 쪽이면 띄우지 않는다(R32)
  useEffect(() => {
    if (ready && !tried.current) {
      tried.current = true
      const nav = performance.getEntriesByType("navigation")[0] as
        PerformanceNavigationTiming | undefined
      if (nav?.type === "back_forward")
        // 효과 안에서 한 번만(tried) — 다음 그림에서 안내로 바뀐다
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setError(tx.gyeoljechangeulJeojeolro(waiting))
      else void request()
    }
  }, [ready, request, waiting])

  return (
    <div className="flex flex-col gap-3" data-slot="toss-pay">
      {CLIENT_KEY && (
        <Script
          src={SDK}
          strategy="afterInteractive"
          onReady={() => setReady(true)}
          onError={() => {
            setLoadFailed(true)
            setError(tx.gyeoljechangeulBulreooji)
          }}
        />
      )}
      {!error && (
        <p className="flex items-center gap-2 text-sm" aria-live="polite">
          <Spinner size="sm" aria-label={tx.gyeoljechangeulYeoneunJung} />
          {open ? tx.toseupeimeoncheu : tx.toseupeimeoncheu2}
        </p>
      )}
      <div aria-live="polite" className="empty:hidden">
        {error && (
          <Alert status="warning">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{tx.gyeoljegaKkeutnaji}</Alert.Title>
              <Alert.Description>{error}</Alert.Description>
            </Alert.Content>
          </Alert>
        )}
      </div>
      {error && (
        <div className="flex flex-wrap items-center gap-3">
          {loadFailed && (
            <Button
              size="lg"
              onPress={() => window.location.reload()}
              data-slot="toss-reload"
            >
              {tx.saerogochim}
            </Button>
          )}
          {ready && CLIENT_KEY && (
            <Button
              size="lg"
              onPress={() => void request()}
              data-slot="toss-reopen"
            >
              {tx.gyeoljechangDasiYeolgi}
            </Button>
          )}
          <TextLink href={`/orders/${encodeURIComponent(orderId)}/complete`}>
            {tc.jumuneuroDolagagi}
          </TextLink>
        </div>
      )}
    </div>
  )
}
