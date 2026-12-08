"use client"

// 같은 품목으로 다시 요청(계약 1.11.0 requoteQuote · 6 가 — 계약 1.11.0 변경안 1절 최소안) — 거절 · 거둠 · 기한 지난 견적에서(canRequote).
// 확인 창: 품목 수 · 메모 칸(지난 요청 메모를 채워 둠 — 고칠 수 있음) → 201이면 새 견적 상세로 + 알림.
// 한 줄이라도 걸리면 통째로 409(LINE_UNAVAILABLE · QTY_RULE) · 진행 중 · 이미 다시 요청함(NOT_REQUOTABLE) → 창을 닫고 결과 자리에 거절 글 + 「견적함으로 이동」
//   (거절 견적 안내의 그 링크와 같은 글 · 같은 곳 /quote-basket · 같은 TextLink — 6차 #3). 이미 다시 요청했으면(nextQuoteId) 그 견적 링크. 끊기면 창을 닫지 않고 같은 키로 다시 시도
// 7차 #4 · #5(다시 요청을 모달로): 창을 열면 줄마다 지금 상품을 다시 읽어(GET /products/{id} — 끝난 견적의 줄 notice는 늘 none이라)
//   이름 · 상태(공개 안 됨 404 · 판매 중지 · 수량 기준 — 지금 최소 · 단위) · 수량 칸(지금 최소 · 단위) · 「품목 제거」를 보인다.
//   모두 되고 줄 · 수량을 그대로 두면 「바로 요청」(requoteQuote — 이전 견적과 이어짐) · 줄을 빼거나 수량을 바꾸면 「견적함에 담기」(addQuoteBasketLines → 견적함 —
//   requoteQuote는 줄 · 수량을 받지 않는다 · 계약 변경 없음). 안 되는 줄이 남아 있으면 단추를 막는다. 읽지 못하면(끊김) 판정은 서버에 맡기고 「바로 요청」
import { useId, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Alert,
  Button,
  Description,
  Label,
  NumberField,
  TextArea,
} from "@heroui/react"

import { useAttemptKey } from "@/components/command/attempt"
import { useCommandResult } from "@/components/command/command-result"
import { ConfirmDialog } from "@/components/kit/confirm"
import { notify } from "@/components/kit/notify"
import {
  addQuoteBasketLines,
  fetchProduct,
  isRetryable,
  requoteQuote,
} from "@/lib/api/client"
import type { QuoteDetail, QuoteRejected } from "@/lib/api/types"
import { componentsQuotesRequoteQuote as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

const MEMO_MAX = 500

type Check =
  | { kind: "loading" }
  | { kind: "unknown" }
  | { kind: "gone" }
  | { kind: "discontinued" }
  | { kind: "ok"; moq: number; step: number }
type Row = { productId: string; name: string; quantity: number; check: Check }

const fits = (r: Row) =>
  r.check.kind === "ok"
    ? r.quantity >= r.check.moq && r.quantity % r.check.step === 0
    : r.check.kind === "unknown" || r.check.kind === "loading"

export function RequoteQuote({
  quote: q,
  className = "mt-2 self-start",
}: {
  quote: QuoteDetail
  /** 단추 자리(기본: 알림 안 한 줄 · 거절 견적은 「견적함으로 이동」과 같은 줄이라 쓰는 쪽이 줄을 둔다) */
  className?: string
}) {
  const router = useRouter()
  const show = useCommandResult()
  const attempt = useAttemptKey()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<{
    title: string
    text: string
  } | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const basketAttempt = useAttemptKey()
  // 창을 열 때 줄마다 지금 상품을 다시 읽는다
  const load = () => {
    const start: Row[] = q.lines.map((l) => ({
      productId: l.productId,
      name: l.name,
      quantity: l.quantity,
      check: { kind: "loading" },
    }))
    setRows(start)
    start.forEach(async (row) => {
      const p = await fetchProduct(row.productId)
      const check: Check = p.ok
        ? p.data.discontinued
          ? { kind: "discontinued" }
          : { kind: "ok", moq: p.data.moq, step: p.data.step }
        : p.status === 404
          ? { kind: "gone" }
          : { kind: "unknown" }
      setRows((prev) =>
        prev.map((r) => (r.productId === row.productId ? { ...r, check } : r))
      )
    })
  }
  const original = (r: Row) =>
    q.lines.find((l) => l.productId === r.productId)?.quantity
  const untouched =
    rows.length === q.lines.length &&
    rows.every((r) => r.quantity === original(r))
  const ready = rows.every((r) => r.check.kind !== "loading")
  const allFit = rows.length > 0 && rows.every(fits)
  const direct = untouched && allFit
  const setQty = (id: string, quantity: number) =>
    setRows((prev) =>
      prev.map((r) => (r.productId === id ? { ...r, quantity } : r))
    )
  const drop = (id: string) =>
    setRows((prev) => prev.filter((r) => r.productId !== id))

  // 줄을 빼거나 수량을 바꿨을 때 — 남은 줄을 견적함에 담고 견적함으로(메모는 견적함에서 요청할 때)
  const toBasket = async () => {
    if (pending || !allFit) return
    const lines = rows.map((r) => ({
      productId: r.productId,
      quantity: r.quantity,
    }))
    setPending(true)
    const r = await addQuoteBasketLines(
      lines,
      basketAttempt.keyFor(JSON.stringify(lines))
    )
    basketAttempt.settle(r.ok || !isRetryable(r))
    setPending(false)
    if (r.ok) {
      setOpen(false)
      notify.success(tx.gyeonjeokhameDamatseupnida(lines.length))
      router.push("/quote-basket")
      return
    }
    setFailure({ title: r.problem.title, text: r.problem.detail ?? "" })
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (pending) return
    if (!direct) return toBasket()
    const raw = String(new FormData(e.currentTarget).get("memo") ?? "").trim()
    const memo = raw || null
    setPending(true)
    const r = await requoteQuote(
      q.id,
      memo,
      attempt.keyFor(JSON.stringify({ memo }))
    )
    attempt.settle(r.ok || !isRetryable(r))
    setPending(false)
    if (r.ok) {
      setOpen(false)
      notify.success(tx.gyeonjeokYocheongeulBonaetseupnida, {
        description: tx.pummokGaeYocheong(r.data.lines.length),
      })
      router.push(`/my/quotes/${encodeURIComponent(r.data.id)}`)
      return
    }
    if (isRetryable(r)) {
      // 끊김 — 창을 닫지 않고 같은 키로 다시 보낼 수 있게
      setFailure({ title: r.problem.title, text: r.problem.detail ?? "" })
      return
    }
    setOpen(false)
    const next = (r.problem as Partial<QuoteRejected>).nextQuoteId
    const code = r.problem.code
    show(
      {
        kind: "error",
        title: r.problem.title,
        text: r.problem.detail,
        action: next ? (
          <TextLink
            href={`/my/quotes/${encodeURIComponent(next)}`}
            data-slot="requote-next"
          >
            {tx.dasiYocheonghanGyeonjeokBogi}
          </TextLink>
        ) : code === "LINE_UNAVAILABLE" ||
          code === "QTY_RULE" ||
          code === "NOT_REQUOTABLE" ? (
          <TextLink href="/quote-basket" data-slot="requote-basket">
            {tx.gyeonjeokhameuroIdong}
          </TextLink>
        ) : undefined,
      },
      { focus: true }
    )
    router.refresh()
  }

  return (
    <ConfirmDialog
      isOpen={open}
      onOpenChange={(v) => {
        setOpen(v)
        setFailure(null)
        if (v) load()
      }}
      pending={pending}
      onSubmit={submit}
      tone="primary"
      icon="accent"
      action={
        failure ? tc.dasiSido : direct ? tx.baroYocheong : tx.gyeonjeokhameDamgi
      }
      confirmDisabled={!ready || !allFit}
      size="md"
      pendingLabel={tx.yocheonghaneunJung}
      confirmData={{ "data-slot": "requote-confirm" }}
      trigger={
        <Button
          variant="outline"
          size="sm"
          className={className}
          aria-label={tx.gateunPummokeuroDasiGyeonjeok(q.number)}
          data-slot="requote"
          data-print-hide
        >
          {tx.gateunPummokeuroDasi}
        </Button>
      }
      title={tx.dasiYocheonghasigetseupnikka}
      classNames={{ body: "flex flex-col gap-4" }}
      body={
        <>
          <p className="text-sm break-keep" data-slot="requote-what">
            {direct
              ? `${tx.pummokSuryangGeudaero(q.number, rows.length)} ${tx.gyeonjeokhameunGeudaero}`
              : tx.julEulBaeggeona}
          </p>
          {/* 줄마다 지금 상태 · 수량(지금 최소 · 단위) · 품목 제거(7차 #4) */}
          <ul
            data-slot="requote-lines"
            className="flex flex-col divide-y divide-separator rounded-(--card-radius) border border-border"
          >
            {rows.map((r) => {
              const c = r.check
              const off = c.kind === "ok" && !fits(r)
              const state =
                c.kind === "loading"
                  ? tx.hwakinhaneunJung
                  : c.kind === "gone"
                    ? tx.gonggaeAnDoem
                    : c.kind === "discontinued"
                      ? tx.panmaeJungji
                      : off
                        ? tx.suryangGijun(c.moq, c.step)
                        : c.kind === "unknown"
                          ? tx.hwakinMotham
                          : null
              const bad = c.kind === "gone" || c.kind === "discontinued" || off
              return (
                <li
                  key={r.productId}
                  data-requote-line={r.productId}
                  data-check={off ? "qty_rule" : c.kind}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-medium break-keep">
                      {r.name}
                    </span>
                    {state && (
                      <span
                        data-slot="requote-line-state"
                        className={
                          bad
                            ? "text-xs font-semibold text-danger-soft-foreground"
                            : "text-xs text-muted"
                        }
                      >
                        {state}
                      </span>
                    )}
                  </div>
                  {c.kind === "ok" && (
                    <NumberField
                      value={r.quantity}
                      onChange={(v) =>
                        Number.isFinite(v) && v > 0 && setQty(r.productId, v)
                      }
                      // 지금 수량이 새 최소보다 작으면 최소를 걸지 않는다 — react-aria가 칸에 최소값을 보여 주며 같은 값을 쳐도 바뀜이 오지 않았다(실측)
                      minValue={r.quantity >= c.moq ? c.moq : undefined}
                      step={c.step}
                      isDisabled={pending}
                      className="w-32 min-w-0"
                    >
                      <Label className="sr-only">
                        {tx.suryangMukeum(r.name)}
                      </Label>
                      <NumberField.Group>
                        <NumberField.DecrementButton
                          aria-label={tx.suryangJuligi(r.name)}
                        />
                        <NumberField.Input
                          className="min-w-10 text-center text-base tabular-nums"
                          onKeyDown={(e) => {
                            // 수량 칸 Enter는 수량만 확정 — 창 제출(요청)은 막는다(견적함 수량 칸과 같은 규칙)
                            if (e.key === "Enter") e.preventDefault()
                          }}
                        />
                        <NumberField.IncrementButton
                          aria-label={tx.suryangNeulrigi(r.name)}
                        />
                      </NumberField.Group>
                    </NumberField>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    isDisabled={pending}
                    aria-label={tx.pummokJegeo(r.name)}
                    onPress={() => drop(r.productId)}
                    data-slot="requote-line-drop"
                  >
                    {tx.pummokJegeo2}
                  </Button>
                </li>
              )
            })}
          </ul>
          <ul className="flex list-disc flex-col gap-1 ps-5 text-sm break-keep">
            <li>{tx.hanJulirado}</li>
            <li>{tx.hanBeonman}</li>
          </ul>
          <div className={direct ? "flex flex-col gap-1" : "hidden"}>
            <Label htmlFor={`${id}-memo`}>
              {tx.yocheongMemo}
              <span className="text-muted">{tx.seontaek}</span>
            </Label>
            <TextArea
              id={`${id}-memo`}
              name="memo"
              rows={4}
              maxLength={MEMO_MAX}
              defaultValue={q.memo ?? ""}
              aria-describedby={`${id}-memo-d`}
              className="text-base"
            />
            <Description id={`${id}-memo-d`}>
              {tx.memoDescription(MEMO_MAX)}
            </Description>
          </div>
          {failure && (
            <Alert status="danger" data-slot="requote-failure">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>{failure.title}</Alert.Title>
                {failure.text && (
                  <Alert.Description>{failure.text}</Alert.Description>
                )}
              </Alert.Content>
            </Alert>
          )}
        </>
      }
    />
  )
}
