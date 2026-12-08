"use client"

// 견적 요청 거두기(계약 1.10.0 withdrawQuote · 9-③) — 견적 요청 상태만. 확인 창(되돌릴 수 없음 · 그사이 담당자가 견적서를 보낼 수 있음) → 결과는 알림 자리.
// 그사이 견적서가 발행되면 409 QUOTE_CLOSED — 알림을 남기고 화면을 새로 받아 지금 상태(견적서 발행)를 보인다
import { useRouter } from "next/navigation"

import { IrreversibleCommand } from "@/components/command/irreversible-command"
import { isRetryable, withdrawQuote } from "@/lib/api/client"
import type { QuoteDetail } from "@/lib/api/types"
import {
  componentsQuotesWithdrawQuote as tx,
  common as tc,
} from "@/lib/copy/ko"

export function WithdrawQuoteButton({ quote: q }: { quote: QuoteDetail }) {
  const router = useRouter()
  return (
    <span data-slot="quote-withdraw" className="contents">
      <IrreversibleCommand
        label={tx.yocheongGeodugi}
        // 접근 이름은 보이는 글로 시작한다(WCAG 2.5.3 — 주문 취소와 같은 꼴)
        accessibleLabel={tx.yocheongGeodugiGyeonjeok(q.number)}
        title={tx.gyeonjeokYocheongeul}
        what={tx.gyeonjeokYocheongeul2(q.number)}
        irreversible={tx.geodunYocheongeunDoedolril}
        race={tx.geusaiDamdangjaga}
        confirmLabel={tx.yocheongGeodugi}
        pendingLabel={tx.geoduneunJung}
        keepLabel={tc.datgi}
        size="lg"
        variant="outline"
        onConfirm={async (key) => {
          const r = await withdrawQuote(q.id, key)
          return r.ok
            ? {
                kind: "success",
                title: tx.gyeonjeokYocheongeul3,
                text: tx.gateunPummokiPilyohamyeon,
              }
            : {
                kind: "error",
                title: r.problem.title,
                text: r.problem.detail,
                retryable: isRetryable(r),
              }
        }}
        onSettled={() => router.refresh()}
      />
    </span>
  )
}
