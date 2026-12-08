"use client"

// 주문 명령 — 계약 OrderDetail.actions가 보이는 단추를 정한다(검수 1-3). 결과는 화면 위 알림 자리(CommandResultSlot)
// - 바로 취소(cancel — 입금 대기 · A11): 되돌릴 수 없는 명령 확인 창(검수 4-5)
// - 취소 요청 · 반품 요청(U13 — A11 · A32 · A42): 확인 창 안에 사유 + 무통장이면 환불 계좌(A12) — 권고 채택 2026-10-24
// - 재주문(A14): 지금 가격 · 판매 가능 여부로 장바구니에 — 못 담은 줄은 사유와 함께 · 장바구니 링크
// - 요청 거두기(withdraw_claim — 계약 1.10.0 · 6-②): 확인 창 → 요청 전 상태로(담당자가 먼저 처리했으면 409 CLAIM_CLOSED 글)
// - 환불 계좌 변경(refund_account — 1.10.0 R16 · 무통장 환불 대기): 창 안에 은행 선택 · 예금주 · 계좌번호 · 현재 비밀번호(다시 확인 → 변경)
// - 은행 칸은 설정 목록 선택 + 「기타(직접 입력)」(결정 ⑭ — components/kit/bank-field.tsx)
// 모두 한 시도 한 Idempotency-Key. 끝나면 화면을 다시 읽어(router.refresh) 상태 · 머리글 수가 따라온다
import { useId, useState } from "react"
import { useRouter } from "next/navigation"
import { Button, Description, Input, Label, TextArea } from "@heroui/react"
import { RotateCcwIcon } from "lucide-react"

import { won } from "@/components/product/format"

import { useAttemptKey } from "@/components/command/attempt"
import {
  type CommandResult,
  useCommandResult,
} from "@/components/command/command-result"
import { IrreversibleCommand } from "@/components/command/irreversible-command"
import { BankField, readBank } from "@/components/kit/bank-field"
import { ConfirmDialog } from "@/components/kit/confirm"
import { REJECTIONS } from "@/lib/api/messages"
import { josa } from "@/lib/josa"
import {
  cancelOrder,
  fetchOrder,
  isRetryable,
  newIdempotencyKey,
  reauthenticate,
  reorder,
  requestCancel,
  requestReturn,
  updateRefundAccount,
  withdrawClaim,
} from "@/lib/api/client"
import type {
  ApiResult,
  CartRejectionCode,
  ClaimRequest,
  OrderDetail,
  Problem,
} from "@/lib/api/types"
import { componentsOrdersOrderActions as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

/** 계약 결과 → 화면 알림 */
function resultOf<T>(
  r: ApiResult<T, Problem>,
  success: CommandResult
): CommandResult {
  return r.ok
    ? success
    : {
        kind: "error",
        title: r.problem.title,
        text: r.problem.detail,
        retryable: isRetryable(r),
      }
}

export function CancelOrderButton({ order }: { order: OrderDetail }) {
  const router = useRouter()
  return (
    <IrreversibleCommand
      label={tx.jumunChwiso}
      // 접근 이름은 보이는 글(「주문 취소」)로 시작한다(WCAG 2.5.3 — W7 D06)
      accessibleLabel={tx.jumunChwiso2(order.number)}
      title={tx.jumuneul}
      what={tx.chwisohapnidaGyeolje(
        josa(tx.jumunBeonho(order.number), "을/를"),
        won(order.totals.total)
      )}
      race={tx.geusaiIpgeumi}
      confirmLabel={tx.jumunChwiso}
      pendingLabel={tx.chwisohaneunJung}
      keepLabel={tc.datgi}
      size="lg"
      variant="outline"
      onConfirm={async (key) =>
        resultOf(await cancelOrder(order.id, key), {
          kind: "success",
          title: tx.jumuneulChwisohaetseupnida,
          text: tx.jaegogaDolagatgoHwakin,
        })
      }
      onSettled={() => router.refresh()}
    />
  )
}

/** 취소 요청 · 반품 요청 창(U13) — 사유 + 무통장이면 환불 계좌. 요청은 담당자가 처리하고 되돌릴 수 없다 */
export function ClaimButton({
  order,
  kind,
  banks,
}: {
  order: OrderDetail
  kind: "cancel" | "return"
  /** 은행 선택 목록(계약 Settings.banks) */
  banks: string[]
}) {
  const router = useRouter()
  const show = useCommandResult()
  const attempt = useAttemptKey()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState<CommandResult | null>(null)
  const needsAccount = order.payment.method === "transfer"
  const word = kind === "cancel" ? tc.chwiso : tc.banpum

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (pending) return
    const fd = new FormData(e.currentTarget)
    const text = (k: string) => String(fd.get(k) ?? "").trim()
    const errs: Record<string, string> = {}
    const reason = text("reason")
    if (reason.length < 2) errs.reason = tx.sayureul2jaIsangIpryeokhae
    const bank = readBank(fd)
    const account = {
      bank: bank.bank,
      number: text("number"),
      holder: text("holder"),
    }
    if (needsAccount) {
      if (bank.error) errs.bank = bank.error
      if (!/^[0-9-]{6,20}$/.test(account.number))
        errs.number = tx.gyejwabeonhoreulSutjawaRo6
      if (!account.holder) errs.holder = tx.yegeumjureulIpryeokhae
    }
    setErrors(errs)
    const first = Object.keys(errs)[0]
    if (first) {
      focusField(e.currentTarget, first)
      return
    }
    const body: ClaimRequest = {
      reason,
      refundAccount: needsAccount ? account : null,
    }
    setPending(true)
    setFailure(null)
    const send = kind === "cancel" ? requestCancel : requestReturn
    const r = await send(order.id, body, attempt.keyFor(JSON.stringify(body)))
    attempt.settle(r.ok || !isRetryable(r))
    setPending(false)
    const result = resultOf(r, {
      kind: "success",
      title: tx.yocheonghaetseupnida(josa(word, "을/를")),
      text: tx.damdangjagaHwakinhanDwi,
    })
    if (!r.ok && isRetryable(r)) {
      // 끊김 — 창을 닫지 않고 같은 키로 다시 보낼 수 있게
      setFailure(result)
      return
    }
    setOpen(false)
    show(result, { focus: true })
    router.refresh()
  }

  const field = (
    name: string,
    label: string,
    props: React.ComponentProps<typeof Input> = {}
  ) => (
    <FieldRow
      id={id}
      name={name}
      label={label}
      error={errors[name]}
      {...props}
    />
  )

  return (
    <ConfirmDialog
      isOpen={open}
      onOpenChange={(v) => {
        setOpen(v)
        setErrors({})
        setFailure(null)
      }}
      pending={pending}
      onSubmit={submit}
      action={failure ? tc.dasiSido : tx.yocheong2(word)}
      pendingLabel={tx.yocheonghaneunJung}
      confirmData={{ "data-command": "claim-confirm" }}
      trigger={
        <Button
          size="lg"
          variant="outline"
          aria-label={tx.jumunYocheong(order.number, word)}
          data-command={`request-${kind}`}
        >
          {word}
          {tx.yocheong}
        </Button>
      }
      title={
        <>
          {josa(word, "을/를")}
          {tx.yocheonghasigetseupnikka}
        </>
      }
      classNames={{ body: "flex flex-col gap-4" }}
      body={
        <>
          <p className="text-sm break-keep">
            {tc.jumun2}
            {order.number}
            {tx.jeonchereul}{" "}
            {kind === "cancel"
              ? tx.chwisoYocheonghapnida
              : tx.banpumYocheonghapnida}{" "}
            {tx.damdangjagaCheorihagi}
          </p>
          {kind === "return" && (
            // 다-02 — 반품 비용을 요청 전에(지시문 문구 그대로 · 상품 결함일 때의 비용은 정한 것이 없어 적지 않는다)
            <p data-slot="return-cost" className="text-sm break-keep">
              {tx.dansunByeonsimBanpumui}
            </p>
          )}
          <div className="flex flex-col gap-1">
            <Label
              htmlFor={`${id}-reason`}
              isInvalid={!!errors.reason}
              isRequired
            >
              {word}
              {tx.sayu}
            </Label>
            <TextArea
              id={`${id}-reason`}
              name="reason"
              rows={3}
              maxLength={300}
              required
              aria-invalid={errors.reason ? true : undefined}
              aria-describedby={`${id}-reason-d${errors.reason ? ` ${id}-reason-e` : ""}`}
              className="text-base"
            />
            <Description id={`${id}-reason-d`}>{tx.n2300ja}</Description>
            {errors.reason && (
              <p
                id={`${id}-reason-e`}
                className="text-sm text-danger-soft-foreground"
              >
                {errors.reason}
              </p>
            )}
          </div>
          {needsAccount && (
            <fieldset className="flex min-w-0 flex-col gap-3">
              <legend className="mb-1 text-sm font-semibold">
                {tx.hwanbulGyejwaMutongjang}
              </legend>
              <div className="flex flex-col gap-3">
                <BankField banks={banks} error={errors.bank} />
                {field("holder", tx.yegeumju)}
              </div>
              {field("number", tx.gyejwabeonho, {
                inputMode: "numeric",
                maxLength: 20,
              })}
            </fieldset>
          )}
          <div aria-live="polite" className="empty:hidden">
            {failure && (
              <p className="text-sm text-danger-soft-foreground">
                {failure.title} — {failure.text}
              </p>
            )}
          </div>
        </>
      }
      icon="warning"
      size="md"
    />
  )
}

/** 창 안 글 칸 한 줄 — 이름 · 필수 · 잘못이면 안내(취소 · 반품 요청 창 · 환불 계좌 변경 창) */
function FieldRow({
  id,
  name,
  label,
  error,
  ...props
}: {
  id: string
  name: string
  label: string
  error?: string
} & React.ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={`${id}-${name}`} isInvalid={!!error} isRequired>
        {label}
      </Label>
      <Input
        id={`${id}-${name}`}
        name={name}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-${name}-e` : undefined}
        className="text-base"
        {...props}
      />
      {error && (
        <p
          id={`${id}-${name}-e`}
          className="text-sm text-danger-soft-foreground"
        >
          {error}
        </p>
      )}
    </div>
  )
}

/** 첫 잘못된 칸으로 초점 — 은행은 선택 버튼(기타면 은행 이름 칸 · 숨은 select에는 초점이 가지 않는다) */
function focusField(form: HTMLFormElement, name: string) {
  const el =
    name === "bank"
      ? (form.querySelector<HTMLElement>("[name=bankOther]") ??
        form.querySelector<HTMLElement>("[data-slot=bank-field] button"))
      : form.querySelector<HTMLElement>(`[name=${name}]`)
  el?.focus()
}

const CLAIM_WORD = { cancel: tc.chwiso, return: tc.banpum } as const

/** 요청 거두기(계약 1.10.0 · 6-② — withdraw_claim) — 확인 창. 담당자가 처리하기 전이면 주문은 요청 전 상태로 · 다시 요청할 수 있다 */
export function WithdrawClaimButton({ order }: { order: OrderDetail }) {
  const router = useRouter()
  const word = CLAIM_WORD[order.claim?.kind ?? "cancel"]
  return (
    <IrreversibleCommand
      label={tx.yocheongGeodugi}
      accessibleLabel={tx.jumunYocheongGeodugi(order.number, word)}
      title={tx.yocheongeul(word)}
      what={tx.jumunUiYocheongeul(order.number, word)}
      irreversible={tx.geodunDwiedoPilyohamyeon}
      race={tx.geusaiDamdangjagaMeonjeo}
      confirmLabel={tx.yocheongGeodugi}
      pendingLabel={tx.geoduneunJung}
      size="lg"
      variant="outline"
      onConfirm={async (key) =>
        resultOf(await withdrawClaim(order.id, key), {
          kind: "success",
          title: tx.yocheongeul2(word),
          text: tx.jumuniYocheonghagiJeon,
        })
      }
      onSettled={() => router.refresh()}
    />
  )
}

/** 환불 계좌 변경(계약 1.10.0 · R16 — refund_account · 무통장 환불 대기만) — 은행 선택 · 예금주 · 계좌번호 + 현재 비밀번호(다시 확인 → 변경).
 *  비밀번호가 틀리면 창에 그 글(WRONG_PASSWORD) · 그사이 환불이 끝났으면 409 REFUND_ACCOUNT_LOCKED 글로 닫고 다시 읽는다 */
export function RefundAccountButton({
  order,
  banks,
}: {
  order: OrderDetail
  banks: string[]
}) {
  const router = useRouter()
  const show = useCommandResult()
  const attempt = useAttemptKey()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState<CommandResult | null>(null)

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (pending) return
    const form = e.currentTarget
    const fd = new FormData(form)
    const text = (k: string) => String(fd.get(k) ?? "").trim()
    const errs: Record<string, string> = {}
    const bank = readBank(fd)
    if (bank.error) errs.bank = bank.error
    const account = {
      bank: bank.bank,
      number: text("number"),
      holder: text("holder"),
    }
    if (!account.holder) errs.holder = tx.yegeumjureulIpryeokhae
    if (!/^[0-9-]{6,20}$/.test(account.number))
      errs.number = tx.gyejwabeonhoreulSutjawaRo6
    const password = String(fd.get("password") ?? "")
    if (!password) errs.password = tx.hyeonjaeBimilbeonhoreul
    setErrors(errs)
    const first = Object.keys(errs)[0]
    if (first) return focusField(form, first)
    setPending(true)
    setFailure(null)
    // 다시 확인(계약 1.9.0 reauthenticate — 이 세션에 10분) → 변경
    const re = await reauthenticate(password, newIdempotencyKey())
    if (!re.ok) {
      setPending(false)
      setFailure(resultOf(re, { kind: "success", title: "" }))
      return
    }
    const r = await updateRefundAccount(
      order.id,
      account,
      attempt.keyFor(JSON.stringify(account))
    )
    attempt.settle(r.ok || !isRetryable(r))
    setPending(false)
    const result = resultOf(r, {
      kind: "success",
      title: tx.hwanbulGyejwareul,
      text: tx.damdangjagaIGyejwaro,
    })
    if (!r.ok && isRetryable(r)) {
      setFailure(result)
      return
    }
    setOpen(false)
    show(result, { focus: true })
    router.refresh()
  }

  return (
    <ConfirmDialog
      isOpen={open}
      onOpenChange={(v) => {
        setOpen(v)
        setErrors({})
        setFailure(null)
      }}
      pending={pending}
      onSubmit={submit}
      tone="primary"
      action={failure?.retryable ? tc.dasiSido : tx.hwanbulGyejwaByeongyeong}
      pendingLabel={tx.byeongyeonghaneunJung}
      confirmData={{ "data-command": "refund-account-confirm" }}
      trigger={
        <Button
          size="sm"
          variant="outline"
          aria-label={tx.jumunHwanbulGyejwa(order.number)}
          data-command="refund-account"
        >
          {tx.hwanbulGyejwaByeongyeong}
        </Button>
      }
      title={<>{tx.hwanbulGyejwareul2}</>}
      classNames={{ body: "flex flex-col gap-4" }}
      body={
        <>
          <p className="text-sm break-keep">
            {tc.jumun2}
            {order.number}
            {tx.uiHwanbulGyejwareul}
          </p>
          <fieldset className="flex min-w-0 flex-col gap-3">
            <legend className="mb-1 text-sm font-semibold">
              {tx.saeHwanbulGyejwa}
            </legend>
            <BankField banks={banks} error={errors.bank} />
            <FieldRow
              id={id}
              name="holder"
              label={tx.yegeumju}
              error={errors.holder}
            />
            <FieldRow
              id={id}
              name="number"
              label={tx.gyejwabeonho}
              error={errors.number}
              inputMode="numeric"
              maxLength={20}
            />
          </fieldset>
          <FieldRow
            id={id}
            name="password"
            label={tx.hyeonjaeBimilbeonho}
            error={errors.password}
            type="password"
            autoComplete="current-password"
          />
          <div aria-live="polite" className="empty:hidden">
            {failure && (
              <p className="text-sm text-danger-soft-foreground">
                {failure.title} — {failure.text}
              </p>
            )}
          </div>
        </>
      }
      icon="warning"
      size="md"
    />
  )
}

/** 재주문 — 결과는 알림 자리(담은 줄 수 · 못 담은 품목 이름과 사유 · 장바구니 링크).
 *  못 담은 품목 이름(W7 B08): 상세는 주문 줄(lines)에서, 목록 줄(이름이 첫 품목뿐)은 그때 주문 상세를 받아서 — 못 받으면 품목 수만
 *  덧붙임(W8 개선 단골-20 · 단골-02) — 응답의 장바구니(CartChange.cart)와 주문 줄로 센다:
 *  - 전에 담아 둔 품목 = 장바구니 줄 가운데 이 주문에 없는 품목. 한계: 이 주문에도 있는 품목을 전에 담아 두었으면 한 줄로 합쳐져 세지 않는다 · 다른 창에서 그사이 담은 것도 센다
 *  - 단가가 바뀐 품목 = 이 주문 줄의 확정 단가(packPrice)와 지금 장바구니 단가가 다른 품목(담은 것만). 한계: 견적에서 전환한 주문은 견적 단가와 견주므로 기본 가격이 그대로여도 센다 */
export function ReorderButton({
  order,
  size = "lg",
}: {
  order: Pick<OrderDetail, "id" | "number"> & {
    lines?: { productId: string; name: string; packPrice?: number }[]
    lineCount?: number
  }
  size?: "sm" | "md" | "lg"
}) {
  const router = useRouter()
  const show = useCommandResult()
  const attempt = useAttemptKey()
  const [pending, setPending] = useState(false)

  const run = async () => {
    if (pending) return
    setPending(true)
    const r = await reorder(order.id, attempt.keyFor(order.id))
    attempt.settle(r.ok || !isRetryable(r))
    setPending(false)
    if (r.ok) {
      const missed = r.data.rejected
      let lines = order.lines
      if (!lines || lines.some((l) => l.packPrice === undefined)) {
        const d = await fetchOrder(order.id)
        if (d.ok) lines = d.data.lines
      }
      const nameOf = (id: string) =>
        lines?.find((l) => l.productId === id)?.name
      const reasons = missed
        .map((m) => {
          const why =
            REJECTIONS.cart[m.code as CartRejectionCode]?.title ?? m.code
          const name = nameOf(m.productId)
          return name ? `${name}(${why})` : why
        })
        .join(" · ")
      const total = lines?.length ?? order.lineCount ?? missed.length
      const done = Math.max(0, total - missed.length)
      const inCart = r.data.cart.lines
      const mine = new Set(lines?.map((l) => l.productId))
      const prior = lines
        ? inCart.filter((c) => !mine.has(c.product.id)).length
        : 0
      const repriced = (lines ?? []).filter((l) => {
        const now = inCart.find((c) => c.product.id === l.productId)?.product
          .price?.packPrice
        return l.packPrice !== undefined && now != null && now !== l.packPrice
      }).length
      const more = [
        repriced ? tx.jinanJumunbodaDangaga(repriced) : "",
        prior ? tx.jeoneDamaDunPummokGaedo(prior) : "",
      ]
        .filter(Boolean)
        .join(" ")
      show(
        {
          kind: missed.length ? "error" : "success",
          title: !missed.length
            ? tx.jumunUiPummokeul(order.number)
            : done
              ? tx.jumunUiPummokJungGaereul(order.number, missed.length)
              : tx.jumunUiPummokeulHanado(order.number),
          text: [
            !missed.length
              ? tx.gagyeokeunJigeumGeoraecheo
              : done
                ? tx.damjiMothanPummokNameoji(reasons, done)
                : tx.damjiMothanPummok(reasons),
            more,
          ]
            .filter(Boolean)
            .join(" "),
          action: <TextLink href="/cart">{tx.jangbaguniBogi}</TextLink>,
        },
        { focus: true }
      )
      router.refresh()
    } else show(resultOf(r, { kind: "success", title: "" }), { focus: true })
  }

  return (
    <Button
      size={size}
      variant="outline"
      isPending={pending}
      onPress={run}
      aria-label={tx.jumunJaejumun(order.number)}
      data-command="reorder"
    >
      <RotateCcwIcon aria-hidden className="size-4" />
      {tx.jaejumun}
    </Button>
  )
}
