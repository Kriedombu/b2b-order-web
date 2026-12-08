// 결제 창 틀(사이트 셸 없이 — PG 창 쪽 · 돌아오는 쪽 같은 모양) — 제목 · 주문번호 · 결제 금액 + 안쪽(목 창 · 토스 창 · 결과 확인)
import { won } from "@/components/product/format"
import { common as tc } from "@/lib/copy/ko"
import { DetailList } from "@/components/kit/detail-list"

export function PayFrame({
  note,
  title = tc.kadeuGyeolje,
  order,
  children,
}: {
  /** 제목 위 한 줄(검토 모드의 「시험 결제 창」 등) */
  note?: string
  title?: string
  order: { number: string; total: number } | null
  children: React.ReactNode
}) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10"
    >
      <div className="flex flex-col gap-1">
        {note && (
          <p className="text-sm font-semibold text-warning-soft-foreground">
            {note}
          </p>
        )}
        <h1 className="text-2xl font-bold">{title}</h1>
      </div>
      {order && (
        <DetailList className="rounded-(--card-radius) border border-border bg-surface p-5">
          <dt className="text-muted">{tc.jumunbeonho}</dt>
          <dd className="tabular-nums">{order.number}</dd>
          <dt className="text-muted">{tc.gyeoljeGeumaek}</dt>
          <dd data-slot="pay-amount" className="text-lg font-bold tabular-nums">
            {won(order.total)}
          </dd>
        </DetailList>
      )}
      {children}
    </main>
  )
}
