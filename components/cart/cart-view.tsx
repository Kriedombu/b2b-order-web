"use client"

// U04 장바구니 — 서버에 저장된 장바구니(A30)를 줄마다 고친다. 처음 값은 서버 화면이 넘기고, 명령의 응답(계약 Cart)으로 바꾼다
// - 줄 알림 다섯(계약 CartLineNotice): 가격 바뀜은 「담을 때 ○원 → 지금 ○원」(주문은 됨 — 합계는 지금 가격 · A7) · 재고 모자람 · 주문 불가 ·
//   수량 규칙(qty_rule — 1.10.0 D21: 담은 뒤 MOQ · 주문 단위가 바뀜 → 「최소 ○묶음 · ○묶음 단위」 · 수량을 바꾸면 풀린다 — 삭제 대상이 아니라 따로 안내)
// - 주문할 수 없는 줄(재고 모자람 · 주문 불가)이 있으면 「주문서 작성」을 막고 「주문 불가 상품 삭제」(사용자 결정 2026-10-24)
// - 수량 바꾸기는 줄마다 한 시도 = 한 Idempotency-Key(끊기면 「다시 시도」가 같은 키) · 거절이면 사유를 그 줄 밑에 · 수량은 서버 값으로 돌아간다
// - 「견적함에 담기」는 주문할 수 있는 줄을 견적함에 복사(장바구니는 그대로 — 사용자 결정 2026-10-24). 견적 권한이 없는 등급은 안내 한 줄
// - 바뀌면 화면을 다시 읽어(router.refresh) 머리글 장바구니 · 견적함 수가 따라온다
// - 줄 하나를 삭제하면 목록 위 알림 줄 「『이름』 상품을 삭제했어요」 + 「되돌리기」(W8 개선 처음-18) — components/kit/undo-list.tsx의 규칙을 따른다
//   (알림은 다음 삭제까지 남음 · 알림 글은 role=status · 단추는 그 밖 · 초점은 다음 줄의 삭제 단추, 없으면 되돌리기 단추 · 되돌리면 그 줄의 삭제 단추).
//   UndoList를 그대로 쓰지 않은 까닭: UndoList는 목록을 제 상태로 들고 있는데 장바구니 줄은 서버 응답(Cart)이 정한다.
//   되돌리기 = 같은 수량으로 다시 담기(addCartLines — 지금 가격 · 줄은 서버 순서대로 — 원래 자리로 돌아가지 않을 수 있다). 「주문 불가 상품 삭제」(여러 줄)는 되돌리지 않는다(다시 담을 수 없는 줄)
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Alert, Button, Label, NumberField } from "@heroui/react"
import { notify } from "@/components/kit/notify"
import { ReceiptTextIcon, Trash2Icon } from "lucide-react"

import { useAttemptKey } from "@/components/command/attempt"
import { packLabel, won } from "@/components/product/format"
import { adjustNote } from "@/components/product/qty-note"
import { ProductThumb } from "@/components/product/product-card"
import { EmptyBlock } from "@/components/screen/states"
import {
  addCartLines,
  addQuoteBasketLines,
  isRetryable,
  removeCartLine,
  setCartQuantity,
} from "@/lib/api/client"
import { REJECTIONS } from "@/lib/api/messages"
import type { Cart, CartLine, CartRejectionCode } from "@/lib/api/types"
import { cn } from "@/lib/utils"
import { componentsCartCartView as tx, common as tc } from "@/lib/copy/ko"
import { ButtonLink } from "@/components/kit/button-link"
import { TextLink } from "@/components/kit/text-link"

type LineError = { title: string; text: string; retry: number | null }

const blocked = (l: CartLine) =>
  l.notice === "unavailable" || l.notice === "stock_short"

export function CartView({
  initial,
  canQuote,
}: {
  initial: Cart
  canQuote: boolean
}) {
  // 수량 칸이 값을 맞췄을 때 줄마다 알림(W7 C02 — components/product/qty-note.ts)
  const typed = useRef<Record<string, string>>({})
  const [qtyNotes, setQtyNotes] = useState<Record<string, string | null>>({})
  const router = useRouter()
  const [cart, setCart] = useState(initial)
  const [busy, setBusy] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, LineError>>({})
  const [quoteState, setQuoteState] = useState<
    "idle" | "pending" | "done" | { title: string; text: string }
  >("idle")
  const qtyAttempt = useAttemptKey()
  const quoteAttempt = useAttemptKey()
  const undoAttempt = useAttemptKey()
  const [removed, setRemoved] = useState<{
    id: string
    name: string
    quantity: number
  } | null>(null)
  const [undoError, setUndoError] = useState<string | null>(null)
  // 그린 뒤에 옮길 초점(누른 삭제 단추는 이미 없다) — 「del:<상품 id>」 또는 「undo」
  const focusTo = useRef<string | null>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const target = focusTo.current
    if (!target) return
    focusTo.current = null
    if (target === "undo") undoButton.current?.focus()
    else
      document
        .querySelector<HTMLElement>(
          `[data-remove="${CSS.escape(target.slice(4))}"]`
        )
        ?.focus()
  }, [cart, removed])
  // 화면을 다시 읽으면(router.refresh) 서버가 새 장바구니를 넘긴다 — 렌더 중에 맞춘다(effect 안 setState 대신 · React 문서 「prop이 바뀔 때 상태 맞추기」)
  const [synced, setSynced] = useState(initial)
  if (initial !== synced) {
    setSynced(initial)
    setCart(initial)
  }

  const setError = (id: string, e: LineError | null) =>
    setErrors((prev) => {
      const next = { ...prev }
      if (e) next[id] = e
      else delete next[id]
      return next
    })

  const changeQty = async (line: CartLine, quantity: number) => {
    const id = line.product.id
    if (busy || quantity === line.quantity) return
    setBusy(id)
    setError(id, null)
    const r = await setCartQuantity(
      id,
      quantity,
      qtyAttempt.keyFor(`${id}:${quantity}`)
    )
    qtyAttempt.settle(r.ok || !isRetryable(r))
    setBusy(null)
    if (r.ok) {
      setCart(r.data)
      router.refresh()
      return
    }
    setError(id, {
      title: r.problem.title,
      text: r.problem.detail ?? "",
      retry: isRetryable(r) ? quantity : null,
    })
  }

  // 빼기가 실패하면(끊김 · 세션 끝) 그 줄 밑에 사유를 둔다 — 줄은 그대로라 「빼기」를 다시 누르면 된다(W3 — 실패를 버리던 것)
  const remove = async (ids: string[]) => {
    setBusy(ids[0] ?? null)
    let last: Cart | null = null
    for (const id of ids) {
      const r = await removeCartLine(id)
      if (r.ok) last = r.data
      setError(
        id,
        r.ok
          ? null
          : {
              title: r.problem.title,
              text: r.problem.detail ?? "",
              retry: null,
            }
      )
    }
    setBusy(null)
    if (last) setCart(last)
    if (last) router.refresh()
    return ids.every((id) => last?.lines.every((l) => l.product.id !== id))
  }

  /** 줄 하나 삭제 — 지운 줄을 되돌릴 수 있게 남긴다(처음-18) */
  const removeOne = async (l: CartLine, index: number) => {
    const next =
      cart.lines[index + 1]?.product.id ?? cart.lines[index - 1]?.product.id
    setUndoError(null)
    if (await remove([l.product.id])) {
      setRemoved({
        id: l.product.id,
        name: l.product.name,
        quantity: l.quantity,
      })
      focusTo.current = next ? `del:${next}` : "undo"
    }
  }

  const undo = async () => {
    if (!removed || busy) return
    setBusy(removed.id)
    setUndoError(null)
    const lines = [{ productId: removed.id, quantity: removed.quantity }]
    const r = await addCartLines(
      lines,
      undoAttempt.keyFor(JSON.stringify(lines))
    )
    undoAttempt.settle(r.ok || !isRetryable(r))
    setBusy(null)
    if (r.ok) {
      setCart(r.data.cart)
      router.refresh()
    }
    if (r.ok && !r.data.rejected.length) {
      focusTo.current = `del:${removed.id}`
      setRemoved(null)
    } else
      setUndoError(
        r.ok
          ? (REJECTIONS.cart[r.data.rejected[0].code as CartRejectionCode]
              ?.title ?? tx.dasiDamjiMothaetseupnida)
          : r.problem.title
      )
  }

  const toQuote = async () => {
    const lines = cart.lines
      .filter((l) => l.notice !== "unavailable")
      .map((l) => ({ productId: l.product.id, quantity: l.quantity }))
    if (!lines.length || quoteState === "pending") return
    setQuoteState("pending")
    const r = await addQuoteBasketLines(
      lines,
      quoteAttempt.keyFor(JSON.stringify(lines))
    )
    quoteAttempt.settle(r.ok || !isRetryable(r))
    if (r.ok) {
      setQuoteState("done")
      // 손 시험 ⑨ — 알림에 「견적함 보기」(알림 3초 — 6차 검토 1-②)
      notify.success(tx.gaePummokeulGyeonjeokhame(lines.length), {
        link: { href: "/quote-basket", label: tx.gyeonjeokhamBogi },
      })
      router.refresh()
    } else
      setQuoteState({ title: r.problem.title, text: r.problem.detail ?? "" })
  }

  // 삭제 알림 줄 — 알림 글(role=status)은 늘 있고 단추는 그 밖(UndoList와 같은 꼴)
  const notice = (
    <div
      data-slot="cart-removed"
      className={cn(
        removed &&
          "mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-(--card-radius) bg-surface-secondary px-4 py-3 text-sm"
      )}
    >
      <p role="status">
        {removed ? tx.sangpumeul(removed.name) : ""}
        {undoError ? ` ${undoError}` : ""}
      </p>
      {removed && (
        <Button
          ref={undoButton}
          size="sm"
          variant="outline"
          isDisabled={busy !== null}
          onPress={undo}
          data-slot="cart-undo"
        >
          {tx.doedolrigi}
        </Button>
      )}
    </div>
  )

  if (!cart.lines.length)
    return (
      <div>
        {notice}
        <EmptyBlock
          title={tx.jangbagunigaBieotseupnida}
          text={tx.sangpumMokrokinaSangseeseo}
          action={{ label: tc.sangpumBoreoGagi, href: "/products" }}
        />
      </div>
    )

  const stuck = cart.lines.filter(blocked)
  const offRule = cart.lines.filter((l) => l.notice === "qty_rule")
  return (
    <div>
      {notice}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_20rem] lg:items-start lg:gap-8">
        <ul data-slot="cart-lines" className="flex flex-col gap-3">
          {cart.lines.map((l, index) => {
            const p = l.product
            const err = errors[p.id]
            return (
              <li
                key={p.id}
                data-line={p.id}
                data-notice={l.notice}
                className={cn(
                  "grid grid-cols-[4.5rem_1fr] gap-3 rounded-(--card-radius) border border-border bg-surface p-3 sm:grid-cols-[5.5rem_1fr_auto] sm:items-center",
                  (blocked(l) || l.notice === "qty_rule") &&
                    "border-danger-soft-foreground/40"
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
                    {p.spec} · {packLabel(p)} ·{" "}
                    {p.price ? tx.mukeum(won(p.price.packPrice)) : ""}
                  </p>
                  {/* W8 개선 단골-05 — 반품 불가 상품(A42) */}
                  {!p.returnable && (
                    <p
                      data-mark="non-returnable"
                      className="text-xs font-medium text-danger-soft-foreground"
                    >
                      {tc.banpumBulgaPummok}
                    </p>
                  )}
                  <Notice line={l} />
                  {err && (
                    <div data-slot="line-error" className="text-sm">
                      <p className="font-semibold text-danger-soft-foreground">
                        {err.title}
                      </p>
                      {err.text && <p className="text-muted">{err.text}</p>}
                      {err.retry !== null && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-1"
                          onPress={() => changeQty(l, err.retry!)}
                        >
                          {tc.dasiSido}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
                {/* 큰 금액 · 큰 수량이면 금액이 다음 줄로 — 수량 칸(「+」)은 줄지 않는다(W7 B12 — 전에는 min-w-0 칸이 금액에 밀려 「+」가 잘렸다) */}
                <div className="col-span-2 flex flex-wrap items-end justify-between gap-x-3 gap-y-2 sm:col-span-1 sm:flex-col sm:flex-nowrap sm:items-end">
                  <NumberField
                    value={l.quantity}
                    onChange={(v) => {
                      const note = adjustNote(
                        typed.current[p.id] ?? "",
                        v,
                        p.moq,
                        p.step
                      )
                      typed.current[p.id] = ""
                      setQtyNotes((n) => ({ ...n, [p.id]: note }))
                      if (Number.isFinite(v) && v > 0) changeQty(l, v)
                    }}
                    minValue={p.moq}
                    step={p.step}
                    isDisabled={l.notice === "unavailable"}
                    // 저장 중에는 비활성이 아니라 읽기 전용(이미지 새 검토 IR-14): 「+」를 누르면 react-aria가 칸에 초점을 주고 같은 누름에서 저장이 시작된다.
                    // 그때 칸을 비활성으로 바꾸면 파이어폭스 · 웹킷은 서버가 5로 답해도 칸이 4에 남았다(다음 Enter가 4를 보냄 · 크롬은 맞음 — 실측).
                    // 파이어폭스 실측: 비활성이면 칸의 blur가 둘(비활성으로 생긴 것 + 누름의 초점 이동) · 읽기 전용이면 하나 — 덧 blur에서 react-aria가
                    // 옛 글자를 확정해 새 값이 칸에 들지 않는다고 본다(추정 — 상태 안쪽 순서는 재지 않았다)
                    isReadOnly={busy !== null}
                    // 칸 너비 — 「10,000」까지 잘리지 않게(W8 개선 N03 — w-36이면 글자 칸 38px라 「3,000」(42px)부터 끝 자리가 잘렸다)
                    className="w-44 shrink-0"
                  >
                    <Label className="sr-only">
                      {tx.suryangMukeum(p.name)}
                    </Label>
                    <NumberField.Group>
                      <NumberField.DecrementButton
                        aria-label={tx.suryangJuligi(p.name)}
                      />
                      <NumberField.Input
                        onInput={(e) => {
                          typed.current[p.id] = e.currentTarget.value
                        }}
                        className="min-w-10 text-center text-base tabular-nums"
                      />
                      <NumberField.IncrementButton
                        aria-label={tx.suryangNeulrigi(p.name)}
                      />
                    </NumberField.Group>
                  </NumberField>
                  <p
                    aria-live="polite"
                    data-slot="qty-adjusted"
                    className="basis-full text-xs text-warning-soft-foreground empty:hidden sm:text-right"
                  >
                    {qtyNotes[p.id]}
                  </p>
                  <p className="ml-auto text-right whitespace-nowrap">
                    <span className="sr-only">{tx.geumaek}</span>
                    <span
                      data-slot="line-total"
                      className="font-bold tabular-nums"
                    >
                      {won(l.lineTotal)}
                    </span>
                  </p>
                  <Button
                    size="sm"
                    variant="ghost"
                    isDisabled={busy !== null}
                    onPress={() => removeOne(l, index)}
                    aria-label={tx.sakje(p.name)}
                    data-remove={p.id}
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
          aria-label={tx.jumunGeumaek}
          className="flex flex-col gap-4 rounded-(--card-radius) border border-border bg-surface p-5 lg:sticky lg:top-(--header-h)"
        >
          <dl
            data-slot="cart-totals"
            className="grid grid-cols-2 gap-y-2 text-sm"
          >
            <dt className="text-muted">{tc.gonggeupgaHapgye}</dt>
            <dd className="text-right tabular-nums">
              {won(cart.totals.subtotal)}
            </dd>
            <dt className="text-muted">{tx.bugase}</dt>
            <dd className="text-right tabular-nums">{won(cart.totals.vat)}</dd>
            <dt className="text-muted">{tc.baesongbi}</dt>
            <dd className="text-right tabular-nums">
              {won(cart.totals.shipping)}
            </dd>
            <dt className="border-t border-separator pt-2 font-semibold">
              {tx.hapgye}
            </dt>
            <dd
              data-slot="cart-total"
              className="border-t border-separator pt-2 text-right text-lg font-bold tabular-nums"
            >
              {won(cart.totals.total)}
            </dd>
          </dl>
          <p className="text-xs text-muted">{tx.panmaeJungjiMigonggae}</p>
          {stuck.length > 0 && (
            <Alert status="warning">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>
                  {tx.jumunhalSuEopneunSangpumi}
                  {stuck.length}
                  {tx.gaeItseupnida}
                </Alert.Title>
                <Alert.Description>
                  {tx.jaegogaMojarageonaPanmae}
                </Alert.Description>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2 self-start"
                  isDisabled={busy !== null}
                  onPress={() => {
                    setRemoved(null)
                    remove(stuck.map((l) => l.product.id))
                  }}
                  data-slot="remove-blocked"
                >
                  {tx.jumunBulgaSangpumSakje}
                </Button>
              </Alert.Content>
            </Alert>
          )}
          {offRule.length > 0 && (
            <Alert status="warning" data-slot="qty-rule-alert">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>
                  {tx.suryangeulBakkwoyaHaneun}
                  {offRule.length}
                  {tx.gaeItseupnida}
                </Alert.Title>
                <Alert.Description>
                  {tx.choesoJumunSuryanginaJumun}
                </Alert.Description>
              </Alert.Content>
            </Alert>
          )}
          {cart.orderable ? (
            <ButtonLink
              href="/checkout"
              data-slot="to-checkout"
              size="lg"
              fullWidth
            >
              {tx.jumunseoJakseong}
            </ButtonLink>
          ) : (
            <Button size="lg" fullWidth isDisabled data-slot="to-checkout">
              {tx.jumunseoJakseong}
            </Button>
          )}
          {canQuote ? (
            <Button
              size="lg"
              variant="outline"
              fullWidth
              isPending={quoteState === "pending"}
              onPress={toQuote}
              data-slot="to-quote"
            >
              <ReceiptTextIcon aria-hidden className="size-4" />
              {tc.gyeonjeokhameDamgi}
            </Button>
          ) : (
            <p data-slot="quote-not-allowed" className="text-sm text-muted">
              {tx.iDeunggeupeunGyeonjeok}
            </p>
          )}
          <div aria-live="polite" className="empty:hidden">
            {quoteState === "done" && (
              <p className="text-sm">
                {tx.gyeonjeokhameDamatseupnida}{" "}
                <TextLink href="/quote-basket">{tx.gyeonjeokhamBogi}</TextLink>
              </p>
            )}
            {typeof quoteState === "object" && (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>{quoteState.title}</Alert.Title>
                  {quoteState.text && (
                    <Alert.Description>{quoteState.text}</Alert.Description>
                  )}
                </Alert.Content>
              </Alert>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

/** 줄 알림 — 계약 CartLineNotice 다섯(none 빼고 넷) */
function Notice({ line }: { line: CartLine }) {
  const now = line.product.price?.packPrice
  if (line.notice === "price_changed" && line.pricedAt != null && now != null)
    return (
      <p
        data-slot="line-notice"
        className="text-sm text-warning-soft-foreground"
      >
        {tx.gagyeokiBakkwieotseupnida}
        {won(line.pricedAt)}
        {tx.hyeonjae}
        {won(now)}
      </p>
    )
  if (line.notice === "stock_short")
    return (
      <p
        data-slot="line-notice"
        className="text-sm text-danger-soft-foreground"
      >
        {tx.jaegogaMojarapnida}
      </p>
    )
  if (line.notice === "qty_rule")
    return (
      <p
        data-slot="line-notice"
        className="text-sm text-danger-soft-foreground"
      >
        {tx.suryangiJumunGijuneMatji}
        {line.product.moq}
        {tx.mukeum2} {line.product.step}
        {tx.mukeumDanwiroSuryangeul}
      </p>
    )
  if (line.notice === "unavailable")
    return (
      <p
        data-slot="line-notice"
        className="text-sm text-danger-soft-foreground"
      >
        {tx.jumunhalSuEopneun}
      </p>
    )
  return null
}
