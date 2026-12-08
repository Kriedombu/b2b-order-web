"use client"

// U03 상세의 사는 칸 — 수량(MOQ부터 · 주문 단위만큼 — A6) + 합계(묶음 공급가 × 수량 · 부가세 별도) + 큰 단추 둘
// - 장바구니 담기(addCartLines) · 견적 요청에 담기(addQuoteBasketLines — R24). 재고가 없으면 장바구니만 막고 견적은 받는다(Q8)
// - 견적 권한이 없는 등급은 견적 단추 대신 한 줄 안내(사용자 결정 2026-10-24) · 판매 중지면 둘 다 막는다
// - 같은 시도는 같은 Idempotency-Key — 두 번 눌러도 · 끊겨 다시 시도해도 한 번(검수 2-5 · 브라우저 점검 6 · 11). 단추마다 따로 시도
// - 결과: 담김 → 알림 + 화면을 다시 읽어 머리글 수가 따라온다(router.refresh) · 거절 → 사유(계약 문구) · 끊김 → 「다시 시도」
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Alert, Button, Label, NumberField } from "@heroui/react"
import { notify } from "@/components/kit/notify"
import { isSessionLost, notifySessionLost } from "@/components/kit/session-lost"
import { ReceiptTextIcon, ShoppingCartIcon } from "lucide-react"

import { useAttemptKey } from "@/components/command/attempt"
import {
  addCartLines,
  addQuoteBasketLines,
  isRetryable,
} from "@/lib/api/client"
import { setPick, usePicks } from "@/components/product/pick-store"
import { useQtyNote } from "@/components/product/qty-note"
import { REJECTIONS } from "@/lib/api/messages"
import type { ApiResult, CartRejectionCode, Problem } from "@/lib/api/types"

import { won } from "./format"
import { componentsProductDetailBuy as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

type Kind = "cart" | "quote"
const WHERE: Record<Kind, { label: string; href: string }> = {
  cart: { label: tc.jangbaguni, href: "/cart" },
  quote: { label: tc.gyeonjeokham, href: "/quote-basket" },
}

type Outcome =
  | { kind: Kind; ok: true }
  | { kind: Kind; ok: false; title: string; text: string; retry: boolean }
  | null

export function DetailBuy({
  id,
  name,
  moq,
  step,
  packPrice,
  out,
  discontinued,
  canQuote,
}: {
  id: string
  name: string
  moq: number
  step: number
  packPrice: number
  /** 재고 없음 — 장바구니만 막는다 */
  out: boolean
  /** 판매 중지 — 둘 다 막는다 */
  discontinued: boolean
  /** 등급 권한(A18) */
  canQuote: boolean
}) {
  const router = useRouter()
  const cart = useAttemptKey()
  const quote = useAttemptKey()
  // 이 상품이 「담을 목록」에 있으면 그 수를 보이고, 여기서 바꾸면 목록(막대)도 바뀐다(2차 검토 7 — 어느 쪽에서 바꿔도 같이). 없으면 이 화면만의 수
  const listed = usePicks().get(id)
  const [own, setOwn] = useState(moq)
  const qty = listed?.qty ?? own
  const setQty = (next: number) =>
    listed ? setPick(id, { ...listed, qty: next, packPrice }) : setOwn(next)
  const qtyNote = useQtyNote(moq, step)
  const [pending, setPending] = useState<Kind | null>(null)
  const [outcome, setOutcome] = useState<Outcome>(null)

  const send = async (kind: Kind) => {
    if (pending) return
    const lines = [{ productId: id, quantity: qty }]
    const attempt = kind === "cart" ? cart : quote
    setPending(kind)
    setOutcome(null)
    const key = attempt.keyFor(JSON.stringify(lines))
    const r: ApiResult<unknown, Problem> =
      kind === "cart"
        ? await addCartLines(lines, key)
        : await addQuoteBasketLines(lines, key)
    attempt.settle(r.ok || !isRetryable(r))
    setPending(null)
    // 장바구니 담기는 줄마다 판정 — 200이어도 이 줄이 거절일 수 있다
    const rejected =
      r.ok && kind === "cart"
        ? (r.data as { rejected: { code: string }[] }).rejected[0]
        : undefined
    if (r.ok && !rejected) {
      setOutcome({ kind, ok: true })
      // 담은 뒤 알림에 담은 곳 보기 링크(손 시험 ⑨ · 2026-11-08) — 알림은 3초(6차 검토 1-② — 링크가 있어도)
      notify.success(tx.mukeumeulEDamatseupnida(name, qty, WHERE[kind].label), {
        link: { href: WHERE[kind].href, label: tx.bogi(WHERE[kind].label) },
      })
      router.refresh()
      return
    }
    // 세션 끊김(401) — 로그인 링크 알림(W8 개선 N02)
    if (isSessionLost(r)) return notifySessionLost()
    // 줄 거절(200)은 계약 문구로, 그 밖은 받은 problem 그대로
    const line = rejected
      ? REJECTIONS.cart[rejected.code as CartRejectionCode]
      : undefined
    const p = r.ok ? null : r.problem
    setOutcome({
      kind,
      ok: false,
      title: line?.title ?? p?.title ?? tx.damjiMothaetseupnida,
      text:
        (typeof line?.detail === "string" ? line.detail : undefined) ??
        p?.detail ??
        "",
      retry: !r.ok && isRetryable(r),
    })
  }

  const label = (kind: Kind, text: string) =>
    outcome && !outcome.ok && outcome.kind === kind && outcome.retry
      ? tc.dasiSido
      : text

  return (
    <div data-slot="detail-buy" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <NumberField
            value={qty}
            onChange={(v) => {
              const next = Number.isFinite(v) && v >= moq ? v : moq
              setQty(next)
              qtyNote.settle(next)
            }}
            minValue={moq}
            step={step}
            isDisabled={discontinued}
            className="w-44 min-w-0"
          >
            <Label className="text-sm text-muted">{tx.suryangMukeum}</Label>
            <NumberField.Group>
              <NumberField.DecrementButton aria-label={tx.suryangJuligi} />
              {/* 글자 16px 이상 — 아이폰 사파리가 입력 칸을 확대하지 않게(브라우저 점검 16) */}
              <NumberField.Input
                {...qtyNote.inputProps}
                className="min-w-10 text-center text-base tabular-nums"
              />
              <NumberField.IncrementButton aria-label={tx.suryangNeulrigi} />
            </NumberField.Group>
          </NumberField>
          <p
            aria-live="polite"
            data-slot="qty-adjusted"
            className="text-sm text-warning-soft-foreground empty:hidden"
          >
            {qtyNote.note}
          </p>
        </div>
        <p className="ml-auto text-right">
          <span className="block text-xs text-muted">
            {tx.hapgyeBugaseByeoldo}
          </span>
          <span
            data-slot="detail-total"
            className="text-2xl font-bold tabular-nums"
          >
            {won(packPrice * qty)}
          </span>
        </p>
      </div>
      <p className="text-xs text-muted">
        {tx.choeso}
        {moq}
        {tc.mukeum2}
        {step}
        {tc.mukeumDanwi}
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button
          size="lg"
          fullWidth
          isDisabled={out || discontinued}
          isPending={pending === "cart"}
          onPress={() => send("cart")}
          data-slot="detail-cart"
        >
          <ShoppingCartIcon aria-hidden className="size-4" />
          {label("cart", out ? tc.jaegoEopeum : tx.jangbaguniDamgi)}
        </Button>
        {canQuote ? (
          <Button
            size="lg"
            variant="outline"
            fullWidth
            isDisabled={discontinued}
            isPending={pending === "quote"}
            onPress={() => send("quote")}
            data-slot="detail-quote"
          >
            <ReceiptTextIcon aria-hidden className="size-4" />
            {label("quote", tc.gyeonjeokhameDamgi)}
          </Button>
        ) : (
          <p
            data-slot="quote-not-allowed"
            className="flex items-center text-sm text-muted sm:px-2"
          >
            {tx.iDeunggeupeunGyeonjeok}
          </p>
        )}
      </div>
      <div aria-live="polite" className="empty:hidden">
        {outcome?.ok && (
          <p className="text-sm">
            {WHERE[outcome.kind].label}
            {tx.eDamatseupnida}{" "}
            <TextLink href={WHERE[outcome.kind].href}>
              {WHERE[outcome.kind].label}
              {tc.bogi}
            </TextLink>
          </p>
        )}
        {outcome && !outcome.ok && (
          <Alert status={outcome.retry ? "danger" : "warning"}>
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
      {out && !discontinued && (
        <p className="text-sm text-muted">
          {tx.jaegogaEopeo} {canQuote ? tx.gyeonjeokeuroNapgireul : ""}
        </p>
      )}
    </div>
  )
}
