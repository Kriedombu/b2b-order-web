"use client"

// U08 견적함 — 서버에 저장된 견적함(A30)을 줄마다 고치고 메모와 함께 요청한다. 처음 값은 서버 화면이 넘기고, 명령의 응답(계약 QuoteBasket)으로 바꾼다
// - 수량 바꾸기(계약 v0.5 setQuoteBasketQuantity — 사용자 결정 2026-10-24): MOQ · 단위만(재고는 보지 않는다 — Q8) · 줄마다 한 시도 한 키 · 거절이면 사유를 그 줄 밑에
//   · 수량 칸 Enter는 수량만 확정(견적 요청을 내지 않음 — 2026-10-29) · 요청은 「견적 요청하기」 단추로만
// - 메모는 처음 값만 주는 칸(브라우저 점검 14 — 주문서 ShipField 머리와 같은 이유)
// - 요청 = 한 시도 한 키(두 번 눌러도 · 끊겨 다시 보내도 견적 하나). 성공하면 견적 내역(새 요청을 맨 위에 표시 — 사용자 결정 2026-10-24)
// - 바뀌면 화면을 다시 읽어(router.refresh) 머리글 견적함 수가 따라온다
// - 줄 알림(계약 1.12.0 · 6차 고침 10 — 장바구니와 같은 판정 · 같은 표시): unavailable · qty_rule은 요청하면 409라 보내기 전에 알리고 요청 단추를 막는다
//   (장바구니 「주문서 작성」과 같은 꼴 — 요청할 수 없는 품목 삭제 단추) · stock_short는 알림만(견적은 재고를 보지 않는다 — Q8)
import { useId, useRef, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Alert,
  Button,
  Description,
  Label,
  NumberField,
  TextArea,
} from "@heroui/react"
import { Trash2Icon } from "lucide-react"

import { useAttemptKey } from "@/components/command/attempt"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { packLabel } from "@/components/product/format"
import { ProductThumb } from "@/components/product/product-card"
import { EmptyBlock } from "@/components/screen/states"
import {
  isRetryable,
  removeQuoteBasketLine,
  requestQuote,
  setQuoteBasketQuantity,
} from "@/lib/api/client"
import type { QuoteBasket } from "@/lib/api/types"
import { cn } from "@/lib/utils"
import { componentsQuotesBasketView as tx, common as tc } from "@/lib/copy/ko"

type Line = QuoteBasket["lines"][number]
/** 요청하면 409인 줄(LINE_UNAVAILABLE · QTY_RULE) */
const blocks = (l: Line) =>
  l.notice === "unavailable" || l.notice === "qty_rule"
type Problemish = { title: string; text: string; retry: boolean }

const MEMO_MAX = 500
const noop = () => () => {}

/** 떠날 때 안내를 켜는 칸 — 요청 메모(6차 결과 — 초안 저장 대신) */
const BASKET_DRAFT = ["memo"] as const

export function BasketView({ initial }: { initial: QuoteBasket }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const draft = useLeaveGuard(formRef, BASKET_DRAFT)
  const memoId = useId()
  const [basket, setBasket] = useState(initial)
  const [busy, setBusy] = useState<string | null>(null)
  const [errors, setErrors] = useState<
    Record<string, Problemish & { quantity: number }>
  >({})
  const [sending, setSending] = useState(false)
  const [outcome, setOutcome] = useState<Problemish | null>(null)
  const [lastMemo, setLastMemo] = useState<string | null>(null)
  // 화면이 붙기 전에는 요청 단추를 막는다 — 자바스크립트 없이 보내면 메모가 주소에 실린다
  const ready = useSyncExternalStore(
    noop,
    () => true,
    () => false
  )
  const qtyAttempt = useAttemptKey()
  const quoteAttempt = useAttemptKey()
  // 화면을 다시 읽으면 서버가 새 견적함을 넘긴다 — 렌더 중에 맞춘다(장바구니와 같은 꼴)
  const [synced, setSynced] = useState(initial)
  if (initial !== synced) {
    setSynced(initial)
    setBasket(initial)
  }

  const setError = (
    id: string,
    e: (Problemish & { quantity: number }) | null
  ) =>
    setErrors((prev) => {
      const next = { ...prev }
      if (e) next[id] = e
      else delete next[id]
      return next
    })

  const changeQty = async (line: Line, quantity: number) => {
    const id = line.product.id
    if (busy || quantity === line.quantity) return
    setBusy(id)
    setError(id, null)
    const r = await setQuoteBasketQuantity(
      id,
      quantity,
      qtyAttempt.keyFor(`${id}:${quantity}`)
    )
    qtyAttempt.settle(r.ok || !isRetryable(r))
    setBusy(null)
    if (r.ok) {
      setBasket(r.data)
      return
    }
    setError(id, {
      title: r.problem.title,
      text: r.problem.detail ?? "",
      retry: isRetryable(r),
      quantity,
    })
  }

  // 빼기가 실패하면(끊김 · 세션 끝) 그 줄 밑에 사유를 둔다(장바구니와 같은 꼴 — W3)
  const remove = async (id: string) => {
    setBusy(id)
    const r = await removeQuoteBasketLine(id)
    setBusy(null)
    if (!r.ok) {
      const quantity =
        basket.lines.find((l) => l.product.id === id)?.quantity ?? 0
      setError(id, {
        title: r.problem.title,
        text: r.problem.detail ?? "",
        retry: false,
        quantity,
      })
      return
    }
    setError(id, null)
    setBasket(r.data)
    router.refresh()
  }

  const send = async (memo: string | null) => {
    if (sending) return
    setSending(true)
    setOutcome(null)
    setLastMemo(memo)
    const r = await requestQuote(
      memo,
      quoteAttempt.keyFor(JSON.stringify({ memo }))
    )
    quoteAttempt.settle(r.ok || !isRetryable(r))
    if (r.ok) {
      // 견적 내역으로 옮긴 뒤 다시 읽어 머리글 견적함 수(0)까지 맞춘다(주문서와 같은 꼴)
      return draft.done(
        `/my/quotes?new=${encodeURIComponent(r.data.id)}`,
        "push",
        () => router.refresh()
      )
    }
    setSending(false)
    setOutcome({
      title: r.problem.title,
      text: r.problem.detail ?? "",
      retry: isRetryable(r),
    })
    if (!isRetryable(r)) router.refresh()
  }

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const memo = String(new FormData(e.currentTarget).get("memo") ?? "").trim()
    send(memo || null)
  }

  const blocked = basket.lines.filter(blocks)
  const unavailable = basket.lines
    .filter((l) => l.notice === "unavailable")
    .map((l) => l.product.id)
  // 요청할 수 없는 품목 한꺼번에 삭제 — 줄마다 빼기 명령(장바구니 remove-blocked와 같은 꼴 · 계약에 여러 줄 빼기가 없다)
  const removeMany = async (ids: string[]) => {
    for (const id of ids) await remove(id)
  }

  if (!basket.lines.length)
    return (
      <EmptyBlock
        title={tx.gyeonjeokhamiBieotseupnida}
        text={tx.sangpumSangse}
        action={{ label: tc.sangpumBoreoGagi, href: "/products" }}
      />
    )

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={submit}
      aria-label={tx.gyeonjeokYocheong}
      className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-8"
    >
      <ul data-slot="basket-lines" className="flex flex-col gap-3">
        {basket.lines.map((l) => {
          const p = l.product
          const err = errors[p.id]
          return (
            <li
              key={p.id}
              data-line={p.id}
              data-notice={l.notice}
              className={cn(
                "grid grid-cols-[4.5rem_1fr] gap-3 rounded-(--card-radius) border border-border bg-surface p-3 sm:grid-cols-[5.5rem_1fr_auto] sm:items-center",
                blocks(l) && "border-danger-soft-foreground/40"
              )}
            >
              <ProductThumb
                categoryId={p.categoryId}
                image={p.image}
                className="w-full"
              />
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-xs text-muted tabular-nums">{p.sku}</p>
                <Link
                  href={`/products/${p.id}`}
                  className="text-sm leading-snug font-medium break-keep hover:underline"
                >
                  {p.name}
                </Link>
                <p className="text-xs text-muted">
                  {p.spec} · {packLabel(p)}
                  {tx.choeso}
                  {p.moq}
                  {tc.mukeum2}
                  {p.step}
                  {tc.mukeumDanwi}
                </p>
                <BasketNotice line={l} />
                {err && (
                  <div data-slot="line-error" className="text-sm">
                    <p className="font-semibold text-danger-soft-foreground">
                      {err.title}
                    </p>
                    {err.text && <p className="text-muted">{err.text}</p>}
                    {err.retry && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-1"
                        onPress={() => changeQty(l, err.quantity)}
                      >
                        {tc.dasiSido}
                      </Button>
                    )}
                  </div>
                )}
              </div>
              <div className="col-span-2 flex items-end justify-between gap-3 sm:col-span-1 sm:flex-col sm:items-end">
                <NumberField
                  value={l.quantity}
                  onChange={(v) =>
                    Number.isFinite(v) && v > 0 && changeQty(l, v)
                  }
                  minValue={p.moq}
                  step={p.step}
                  // 저장 · 요청 중에는 비활성 대신 읽기 전용 — 장바구니 cart-view.tsx 수량 칸 주석(IR-14)
                  isReadOnly={busy !== null || sending}
                  className="w-36 min-w-0"
                >
                  <Label className="sr-only">{tx.suryangMukeum(p.name)}</Label>
                  <NumberField.Group>
                    <NumberField.DecrementButton
                      aria-label={tx.suryangJuligi(p.name)}
                    />
                    <NumberField.Input
                      className="min-w-10 text-center text-base tabular-nums"
                      // 수량 칸 Enter = 수량 확정만(react-aria가 확정 · 저장) — 폼(견적 요청) 제출은 막는다(2026-10-29 「엔터 눌렀을때 폼 제출
                      // 이건 막아야」 · 실측: 막지 않으면 견적 요청이 나가고 견적 내역으로 넘어갔다). 칸에 둔다 — NumberField의 onKeyDown은 읽기 전용(저장 중)이면 붙지 않는다
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.preventDefault()
                      }}
                    />
                    <NumberField.IncrementButton
                      aria-label={tx.suryangNeulrigi(p.name)}
                    />
                  </NumberField.Group>
                </NumberField>
                <Button
                  size="sm"
                  variant="ghost"
                  isDisabled={busy !== null || sending}
                  onPress={() => remove(p.id)}
                  aria-label={tx.sakje(p.name)}
                >
                  <Trash2Icon aria-hidden className="size-4" />
                  {tc.sakje}
                </Button>
              </div>
            </li>
          )
        })}
      </ul>

      <aside
        aria-label={tx.gyeonjeokYocheongBonaegi}
        className="flex flex-col gap-4 rounded-(--card-radius) border border-border bg-surface p-5 lg:sticky lg:top-(--header-h)"
      >
        <p className="text-sm">
          {tc.pummok}{" "}
          <strong data-slot="basket-count" className="tabular-nums">
            {basket.lines.length}
            {tc.gae}
          </strong>{" "}
          {tx.gagyeokeunGyeonjeokseoeseo}
        </p>
        <div className="flex flex-col gap-1">
          <Label htmlFor={memoId}>
            {tx.yocheongMemo}
            <span className="text-muted">{tx.seontaek}</span>
          </Label>
          <TextArea
            id={memoId}
            name="memo"
            rows={4}
            maxLength={MEMO_MAX}
            aria-describedby={`${memoId}-d`}
            placeholder={tx.yeMaedalJeonggiNappum}
            className="text-base"
          />
          <Description id={`${memoId}-d`}>
            {MEMO_MAX}
            {tx.jakkajiHuimangNapgiNappum}
          </Description>
        </div>
        {blocked.length > 0 && (
          <Alert status="warning" data-slot="basket-blocked">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{tx.blockedTitle(blocked.length)}</Alert.Title>
              <Alert.Description>{tx.blockedText}</Alert.Description>
              {unavailable.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2 self-start"
                  isDisabled={busy !== null || sending}
                  onPress={() => removeMany(unavailable)}
                  data-slot="remove-unavailable"
                >
                  {tx.unavailableRemove}
                </Button>
              )}
            </Alert.Content>
          </Alert>
        )}
        <div aria-live="polite" className="empty:hidden">
          {outcome && (
            <Alert status="danger" data-slot="quote-rejected">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>{outcome.title}</Alert.Title>
                {outcome.text && (
                  <Alert.Description>{outcome.text}</Alert.Description>
                )}
              </Alert.Content>
            </Alert>
          )}
        </div>
        {outcome?.retry ? (
          <Button
            size="lg"
            fullWidth
            isPending={sending}
            onPress={() => send(lastMemo)}
          >
            {tc.dasiSido}
          </Button>
        ) : (
          <Button
            type="submit"
            size="lg"
            fullWidth
            isPending={sending}
            isDisabled={busy !== null || !ready || blocked.length > 0}
            data-slot="request-quote"
          >
            {tx.gyeonjeokYocheonghagi}
          </Button>
        )}
        <p className="text-xs text-muted">{tx.yocheonghamyeon}</p>
      </aside>
    </form>
  )
}

/** 줄 알림 — 계약 QuoteBasketLineNotice(none 빼고 셋 · 장바구니 Notice와 같은 색) */
function BasketNotice({ line }: { line: Line }) {
  const cls = "text-sm text-danger-soft-foreground"
  if (line.notice === "unavailable")
    return (
      <p data-slot="line-notice" className={cls}>
        {tx.noticeUnavailable}
      </p>
    )
  if (line.notice === "qty_rule")
    return (
      <p data-slot="line-notice" className={cls}>
        {tx.noticeQtyRule(line.product.moq, line.product.step)}
      </p>
    )
  if (line.notice === "stock_short")
    return (
      <p
        data-slot="line-notice"
        className="text-sm text-warning-soft-foreground"
      >
        {tx.noticeStockShort}
      </p>
    )
  return null
}
