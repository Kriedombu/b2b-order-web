"use client"

// U06 주문서 — 주문 상품 · 배송지 · 메모(A35) · 결제 수단 · 금액(공급가 + 부가세 10% + 배송비 0원 — A26 · A28) · 동의 · 제출
// - 칸은 처음 값만 받는다(defaultValue · HeroUI TextField 없이 — ShipField 머리) — 화면이 다 붙기 전에 적은 글이 지워지지 않게(브라우저 점검 14). 제출할 때 FormData로 읽는다
// - 결제 수단은 큰 고르기 두 장. 등급에 없는 수단은 막고 이유 한 줄(A18 · 사용자 결정 2026-10-24)
// - 제출 = 한 시도 한 Idempotency-Key(두 번 눌러도 · 끊겨 다시 보내도 주문 하나 — 검수 2-5 · 브라우저 점검 6 · 11)
// - 가격이 화면과 다르면(PRICE_CHANGED) 막고 새 합계 · 단가가 바뀐 품목을 보인 뒤 다시 확인받는다(A7 · B02 — 합계가 같아도 단가가 바뀌면). 재고 · 수량 · 판매 중지 · 견적 거절은 돌아갈 곳(back — 장바구니 · 견적서)으로
// - 화면이 본 줄(expectedLines)과 지금 줄이 다르면(LINES_CHANGED — 다른 창에서 장바구니를 바꿈 · B03) 막고 바뀐 품목을 보인 뒤 새 줄을 다시 읽는다
// - 줄은 출처와 상관없이 같은 모양(CheckoutItem) — 장바구니(지금 공급가)와 견적서 전환(견적 단가 · 수량 고정 — A8 · A9)을 서버 화면이 바꿔 넘긴다
// - 약관 동의(계약 1.10.0 R07 — 필수): 이용약관 · 개인정보 처리방침 칸 하나씩(지금 판 · 보기 링크) + 「모두 동의」. 하나라도 빠지면 화면이 막고,
//   서버가 409 AGREEMENT_REQUIRED(옛 판 — 그사이 약관이 바뀜)면 글을 보이고 동의를 풀어 새 판을 다시 읽는다
// - 성공하면 무통장 → 주문 완료 · 카드 → 결제 창(PG — W1은 목) · 결제 창을 열지 못하면 주문 완료(다시 결제 단추)
import { useId, useRef, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import {
  Alert,
  Button,
  Checkbox,
  Description,
  Input,
  Label,
  Radio,
  RadioGroup,
  TextArea,
} from "@heroui/react"

import { useAttemptKey } from "@/components/command/attempt"
import { ZIP_HINT } from "@/components/kit/phone"
import {
  POSTCODE_HINT,
  PostcodeButton,
  usePostcode,
} from "@/components/kit/postcode-button"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { isSessionLost, notifySessionLost } from "@/components/kit/session-lost"
import { won } from "@/components/product/format"
import { isRetryable, placeOrder, startCardPayment } from "@/lib/api/client"
import type {
  Address,
  PaymentMethod,
  Permissions,
  PlaceOrderRequest,
  Settings,
  Totals,
} from "@/lib/api/types"
import { josa } from "@/lib/josa"
import { cn } from "@/lib/utils"
import {
  componentsCheckoutCheckoutForm as tx,
  common as tc,
} from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

type Field = "receiver" | "phone" | "zip" | "address" | "detail" | "memo"
type Outcome =
  | { kind: "price"; from: number; to: number; names: string[]; text: string }
  | {
      kind: "lines"
      title: string
      text: string
      names: string[]
      /** 화면에 없던 품목(다른 창에서 더함) 수 — 이름은 새로 읽은 줄에서 보인다 */
      added: number
    }
  | { kind: "fix"; title: string; text: string; names: string[] }
  | { kind: "error"; title: string; text: string; retry: boolean }

const LIMITS: Record<Field, number> = {
  receiver: 30,
  phone: 20,
  zip: 5,
  address: 120,
  detail: 60,
  memo: 200,
}

const noop = () => () => {}
/** 떠날 때 안내를 켜는 칸 — 배송지 · 메모(6차 결과 — 초안 저장 대신) */
const CHECKOUT_DRAFT = Object.keys(LIMITS) as Field[]

/** 주문서 한 줄 — 장바구니 줄 · 견적 줄을 서버 화면이 이 모양으로 바꾼다 */
export type CheckoutItem = {
  /** 상품 id */
  id: string
  name: string
  /** 화면이 보인 묶음 수 · 묶음 단가 — 제출 때 expectedLines로 보낸다(계약 1.7.0 — B02 · B03) */
  quantity: number
  packPrice: number
  /** 「품번 · 묶음 · 수량 × 단가」 */
  detail: string
  lineTotal: number
  note?: { text: string; tone: "warning" | "danger" }
  /** false면 「반품 불가 품목」 표시(W8 개선 단골-05 — 장바구니 줄만 안다 · 견적 줄은 계약에 칸이 없다) */
  returnable?: boolean
}

/** 이 코드면 돌아갈 곳(장바구니 · 견적서)에서 고친다 */
const FIX_CODES = [
  "CART_EMPTY",
  "LINE_UNAVAILABLE",
  "QTY_RULE",
  "OUT_OF_STOCK",
  "QUOTE_NOT_OFFERED",
  "QUOTE_EXPIRED",
  "QUOTE_ALREADY_CONVERTED",
]

export function CheckoutForm({
  items,
  totals,
  orderable,
  source,
  back,
  shipping,
  shippingFrom,
  permissions,
  deadlineDays,
  depositAccount,
  documents,
}: {
  items: CheckoutItem[]
  totals: Totals
  /** 막혔으면 이유 — 주문하기를 막고 돌아갈 곳을 보인다 */
  orderable: true | { title: string; text: string }
  source: PlaceOrderRequest["source"]
  back: { href: string; label: string }
  shipping: Address
  shippingFrom: "last" | "company"
  permissions: Permissions
  deadlineDays: number
  /** 입금 계좌(계약 1.9.0 Settings.depositAccount) — 무통장을 선택하면 주문 전에 보인다(④) */
  depositAccount: Settings["depositAccount"]
  /** 필수 약관의 지금 판(계약 Settings.documents — terms · privacy) */
  documents: Settings["documents"]
}) {
  const router = useRouter()
  const agreeId = useId()
  const pc = usePostcode()
  // 화면이 붙기 전에는 제출 단추를 막는다 — 자바스크립트 없이 보내면 칸 값이 주소에 실린다
  const ready = useSyncExternalStore(
    noop,
    () => true,
    () => false
  )
  const [method, setMethod] = useState<PaymentMethod>(
    permissions.transfer ? "transfer" : "card"
  )
  const [agreed, setAgreed] = useState<Record<string, boolean>>({})
  const allAgreed = documents.every((d) => agreed[d.doc])
  const [errors, setErrors] = useState<
    Partial<Record<Field | "agree", string>>
  >({})
  const [pending, setPending] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [lastBody, setLastBody] = useState<PlaceOrderRequest | null>(null)
  const orderAttempt = useAttemptKey()
  const payAttempt = useAttemptKey()
  const formRef = useRef<HTMLFormElement>(null)
  const draft = useLeaveGuard(formRef, CHECKOUT_DRAFT)

  const nameOf = (id: string) => items.find((i) => i.id === id)?.name ?? id

  const read = (form: HTMLFormElement) => {
    const fd = new FormData(form)
    const text = (k: Field) => String(fd.get(k) ?? "").trim()
    const v = Object.fromEntries(
      (Object.keys(LIMITS) as Field[]).map((k) => [k, text(k)])
    ) as Record<Field, string>
    const errs: typeof errors = {}
    if (!v.receiver) errs.receiver = tx.batneunBuneulIpryeokhae
    if (!v.phone) errs.phone = tx.yeonrakcheoreulIpryeokhae
    if (!/^[0-9]{5}$/.test(v.zip)) errs.zip = ZIP_HINT
    if (!v.address) errs.address = tx.jusoreulIpryeokhaeJusipsio
    for (const k of Object.keys(LIMITS) as Field[])
      if (v[k].length > LIMITS[k]) errs[k] = tx.jakkajiIpryeokhalSu(LIMITS[k])
    if (!documents.some((d) => agreed[d.doc]))
      errs.agree = tx.jumunNaeyongeulHwakinhago
    else if (!allAgreed)
      errs.agree = tx.pilsuYakgwanEModuDonguihae(
        documents.map((d) => d.title).join(" · ")
      )
    const body: PlaceOrderRequest = {
      source,
      shipping: {
        receiver: v.receiver,
        phone: v.phone,
        zip: v.zip,
        address: v.address,
        detail: v.detail || null,
      },
      memo: v.memo || null,
      payMethod: method,
      expectedTotal: totals.total,
      expectedLines: items.map((i) => ({
        productId: i.id,
        quantity: i.quantity,
        packPrice: i.packPrice,
      })),
      agreements: documents
        .filter((d) => agreed[d.doc])
        .map((d) => ({ doc: d.doc, version: d.version })),
    }
    return { errs, body }
  }

  const send = async (body: PlaceOrderRequest) => {
    if (pending) return
    setPending(true)
    setOutcome(null)
    const r = await placeOrder(body, orderAttempt.keyFor(JSON.stringify(body)))
    orderAttempt.settle(r.ok || !isRetryable(r))
    if (r.ok) {
      draft.release() // 주문이 생겼다 — 떠날 때 안내 끔(결제창은 새 문서 · 주문 완료로는 아래 done)
      const order = r.data
      if (order.payment.method === "card") {
        const pay = await startCardPayment(
          order.id,
          payAttempt.keyFor(order.id)
        )
        payAttempt.settle(pay.ok || !isRetryable(pay))
        // 결제 창은 PG의 바깥 주소다(W1은 목) — 문서를 새로 연다
        if (pay.ok) return window.location.assign(pay.data.checkoutUrl)
      }
      // 사이트 레이아웃은 화면 이동에서 다시 그리지 않는다 — 이동한 뒤 새로 읽어 머리글 장바구니 수(0)까지 맞춘다(라우터는 둘을 차례로 처리한다)
      return draft.done(`/orders/${order.id}/complete`, "push", () =>
        router.refresh()
      )
    }
    setPending(false)
    // 세션 끊김(401) — 로그인 링크 알림(W8 개선 N07 · 적던 칸은 그대로)
    if (isSessionLost(r)) return notifySessionLost()
    const p = r.problem
    const ids = "productIds" in p ? (p.productIds ?? []) : []
    if (p.code === "PRICE_CHANGED" && "totals" in p && p.totals) {
      setOutcome({
        kind: "price",
        from: body.expectedTotal,
        to: p.totals.total,
        names: ids.map(nameOf),
        text: p.detail ?? "",
      })
      router.refresh() // 줄마다 지금 가격을 다시 받는다 — 새 합계로 다시 누르면 그 합계로 보낸다
    } else if (p.code === "LINES_CHANGED") {
      const known = ids.filter((id) => items.some((i) => i.id === id))
      setOutcome({
        kind: "lines",
        title: p.title,
        text: p.detail ?? "",
        names: known.map(nameOf),
        added: ids.length - known.length,
      })
      router.refresh() // 지금 줄 · 합계를 다시 받는다 — 확인하고 다시 누르면 새 줄로 보낸다
    } else if (p.code === "AGREEMENT_REQUIRED") {
      // 그사이 약관 판이 바뀜 — 동의를 풀고 새 판을 다시 읽는다(글은 문구 원본 · R07)
      setAgreed({})
      setOutcome({
        kind: "error",
        title: p.title,
        text: p.detail ?? "",
        retry: false,
      })
      router.refresh()
    } else if (FIX_CODES.includes(p.code)) {
      setOutcome({
        kind: "fix",
        title: p.title,
        text: p.detail ?? "",
        names: ("productIds" in p ? (p.productIds ?? []) : []).map(nameOf),
      })
      router.refresh()
    } else
      setOutcome({
        kind: "error",
        title: p.title,
        text: p.detail ?? "",
        retry: isRetryable(r),
      })
  }

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const { errs, body } = read(e.currentTarget)
    setErrors(errs)
    const first = Object.keys(errs)[0]
    if (first) {
      e.currentTarget
        .querySelector<HTMLElement>(
          first === "agree"
            ? `[data-slot=agree-${documents.find((d) => !agreed[d.doc])?.doc ?? documents[0]?.doc}] input`
            : `[name=${first}]`
        )
        ?.focus()
      return
    }
    setLastBody(body)
    send(body)
  }

  const clear = (k: Field | "agree") =>
    errors[k] &&
    setErrors((prev) => {
      const next = { ...prev }
      delete next[k]
      return next
    })

  const canSubmit = orderable === true && ready

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={submit}
      aria-label={tc.jumunseo}
      className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_22rem] lg:items-start lg:gap-8"
    >
      <div className="flex min-w-0 flex-col gap-6">
        {orderable !== true && (
          <Alert status="warning" data-slot="checkout-blocked">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{orderable.title}</Alert.Title>
              <Alert.Description>{orderable.text}</Alert.Description>
              <TextLink href={back.href} className="mt-1">
                {back.label}
              </TextLink>
            </Alert.Content>
          </Alert>
        )}

        <section aria-labelledby="co-lines" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="co-lines" className="text-lg font-bold">
              {tx.jumunSangpum}
              {items.length}
              {tc.gae}
            </h2>
            <TextLink href={back.href}>{back.label}</TextLink>
          </div>
          <ul
            data-slot="checkout-lines"
            className="divide-y divide-separator rounded-(--card-radius) border border-border bg-surface"
          >
            {items.map((l) => (
              <li
                key={l.id}
                data-line={l.id}
                className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="flex min-w-0 flex-col">
                  <p className="text-sm font-medium break-keep">{l.name}</p>
                  <p className="text-xs text-muted">{l.detail}</p>
                  {l.returnable === false && (
                    <p
                      data-mark="non-returnable"
                      className="text-xs font-medium text-danger-soft-foreground"
                    >
                      {tc.banpumBulgaPummok}
                    </p>
                  )}
                  {l.note && (
                    <p
                      data-slot="line-note"
                      className={cn(
                        "text-xs",
                        l.note.tone === "warning"
                          ? "text-warning-soft-foreground"
                          : "text-danger-soft-foreground"
                      )}
                    >
                      {l.note.text}
                    </p>
                  )}
                </div>
                <p className="shrink-0 font-semibold tabular-nums sm:text-right">
                  {won(l.lineTotal)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="co-ship" className="flex flex-col gap-3">
          <h2 id="co-ship" className="text-lg font-bold">
            {tx.baesongji}
          </h2>
          <p data-slot="ship-from" className="text-sm text-muted">
            {shippingFrom === "last"
              ? tx.jinanJumunuiBaesongjireul
              : tx.hoesaJusowaDamdangjaro}
          </p>
          <div className="flex max-w-xl flex-col gap-4">
            <ShipField
              name="receiver"
              label={tx.batneunBun}
              defaultValue={shipping.receiver}
              autoComplete="name"
              error={errors.receiver}
              onInput={() => clear("receiver")}
            />
            <ShipField
              name="phone"
              label={tc.yeonrakcheo}
              type="tel"
              inputMode="tel"
              defaultValue={shipping.phone}
              autoComplete="tel"
              error={errors.phone}
              onInput={() => clear("phone")}
            />
            {/* ⑪ 우편번호 찾기(카카오) — 우편번호 · 주소 칸은 읽기 전용 · 누르면(Enter · Space) 팝업 · 못 불러오면 칸을 풀고 안내(6차 고침 17) */}
            <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
              <ShipField
                name="zip"
                label={tx.upyeonbeonho}
                inputMode="numeric"
                defaultValue={shipping.zip}
                autoComplete="postal-code"
                description={pc.locked ? POSTCODE_HINT : tx.sutja5jari}
                error={errors.zip}
                onInput={() => clear("zip")}
                readOnly={pc.locked}
                {...pc.trigger}
                className="w-40"
              />
              <div className="flex min-h-10 items-center sm:mt-6">
                <PostcodeButton pc={pc} />
              </div>
            </div>
            <ShipField
              name="address"
              label={tc.juso}
              defaultValue={shipping.address}
              autoComplete="address-line1"
              description={pc.locked ? POSTCODE_HINT : undefined}
              error={errors.address}
              onInput={() => clear("address")}
              readOnly={pc.locked}
              {...pc.trigger}
            />
            <ShipField
              name="detail"
              label={tx.sangseJuso}
              optional
              defaultValue={shipping.detail ?? ""}
              autoComplete="address-line2"
              error={errors.detail}
              onInput={() => clear("detail")}
            />
          </div>
          <ShipField
            name="memo"
            label={tx.baesongMemo}
            optional
            multiline
            defaultValue=""
            description={tx.n200jakkajiBaljubeonhoga}
            error={errors.memo}
            onInput={() => clear("memo")}
          />
        </section>

        <section aria-labelledby="co-pay" className="flex flex-col gap-3">
          <h2 id="co-pay" className="sr-only">
            {tc.gyeoljeSudan}
          </h2>
          <RadioGroup
            isRequired
            name="payMethod"
            value={method}
            onChange={(v) => setMethod(v as PaymentMethod)}
            className="gap-2"
          >
            <Label className="text-lg font-bold text-foreground">
              {tc.gyeoljeSudan}
            </Label>
            <PayChoice
              value="transfer"
              label={tc.mutongjangIpgeum}
              detail={tx.jumunilrobuteoIlHuJajeong(deadlineDays)}
              blocked={permissions.transfer ? null : tx.iDeunggeupeunMutongjang}
            />
            {/* ④ 무통장이면 입금 계좌를 주문 전에 — 주문 뒤에는 주문 완료 · 상세의 입금 안내(번호 · 금액 · 기한) */}
            {method === "transfer" && permissions.transfer && (
              <div
                data-slot="deposit-preview"
                className="rounded-(--card-radius) bg-surface-secondary px-4 py-3 text-sm break-keep"
              >
                <p>
                  {tx.ipgeumGyejwa}{" "}
                  <strong className="tabular-nums">
                    {depositAccount.bank} {depositAccount.number}
                  </strong>{" "}
                  {tx.yegeumju}
                  {depositAccount.holder})
                </p>
                <p className="text-muted">{tx.jumunhamyeonIpgeum}</p>
              </div>
            )}
            <PayChoice
              value="card"
              label={tc.kadeu}
              detail={tx.jumunhanDwi}
              blocked={permissions.card ? null : tx.iDeunggeupeunKadeu}
            />
          </RadioGroup>
        </section>
      </div>

      <aside
        aria-label={tc.gyeoljeGeumaek}
        className="flex flex-col gap-4 rounded-(--card-radius) border border-border bg-surface p-5 lg:sticky lg:top-(--header-h)"
      >
        <dl
          data-slot="checkout-totals"
          className="grid grid-cols-2 gap-y-2 text-sm"
        >
          <dt className="text-muted">{tc.gonggeupgaHapgye}</dt>
          <dd className="text-right tabular-nums">{won(totals.subtotal)}</dd>
          <dt className="text-muted">{tc.bugase10}</dt>
          <dd className="text-right tabular-nums">{won(totals.vat)}</dd>
          <dt className="text-muted">{tc.baesongbi}</dt>
          <dd className="text-right tabular-nums">{won(totals.shipping)}</dd>
          <dt className="border-t border-separator pt-2 font-semibold">
            {tc.gyeoljeGeumaek}
          </dt>
          <dd
            data-slot="checkout-total"
            className="border-t border-separator pt-2 text-right text-lg font-bold tabular-nums"
          >
            {won(totals.total)}
          </dd>
        </dl>
        {/* 약관 동의(계약 1.10.0 R07 — 필수 둘) — 「모두 동의」는 두 칸을 함께 켜고 끈다(data-slot=agree — 흐름 모듈이 누르는 칸) */}
        <fieldset
          data-slot="agreements"
          aria-describedby={errors.agree ? `${agreeId}-e` : undefined}
          className="flex min-w-0 flex-col gap-2"
        >
          <legend className="mb-1 text-sm font-semibold">
            {tx.yakgwanDongui}
          </legend>
          <Checkbox
            isSelected={allAgreed}
            onChange={(on) => {
              setAgreed(Object.fromEntries(documents.map((d) => [d.doc, on])))
              if (on) clear("agree")
            }}
            isInvalid={!!errors.agree && !allAgreed}
            data-slot="agree"
          >
            <Checkbox.Content className="items-start">
              <Checkbox.Control className="mt-0.5">
                <Checkbox.Indicator />
              </Checkbox.Control>
              <span className="text-sm font-medium break-keep">
                {tx.jumunSangpumGeumaek}
              </span>
            </Checkbox.Content>
          </Checkbox>
          <ul className="flex flex-col gap-2 border-l-2 border-separator pl-3">
            {documents.map((d) => (
              <li
                key={d.doc}
                className="flex flex-wrap items-center gap-x-3 gap-y-1"
              >
                <Checkbox
                  isSelected={!!agreed[d.doc]}
                  onChange={(on) => {
                    const next = { ...agreed, [d.doc]: on }
                    setAgreed(next)
                    if (documents.every((x) => next[x.doc])) clear("agree")
                  }}
                  isInvalid={!!errors.agree && !agreed[d.doc]}
                  data-slot={`agree-${d.doc}`}
                >
                  <Checkbox.Content className="items-start">
                    <Checkbox.Control className="mt-0.5">
                      <Checkbox.Indicator />
                    </Checkbox.Control>
                    <span className="text-sm break-keep">
                      {d.title}({d.version}
                      {tx.beojeonEDonguihapnidaPilsu}
                    </span>
                  </Checkbox.Content>
                </Checkbox>
                <TextLink
                  href={d.doc === "terms" ? "/terms" : "/privacy"}
                  target="_blank"
                >
                  {d.title}
                  {tc.bogi}
                  <span className="sr-only">{tc.saeChang}</span>
                </TextLink>
              </li>
            ))}
          </ul>
        </fieldset>
        {errors.agree && (
          <p
            id={`${agreeId}-e`}
            data-slot="agree-error"
            className="-mt-2 text-sm text-danger-soft-foreground"
          >
            {errors.agree}
          </p>
        )}

        <div aria-live="polite" className="empty:hidden">
          {outcome && <OutcomeAlert outcome={outcome} back={back} />}
        </div>
        {outcome?.kind === "error" && outcome.retry && lastBody && (
          <Button
            variant="outline"
            fullWidth
            isDisabled={pending}
            onPress={() => send(lastBody)}
          >
            {tc.dasiSido}
          </Button>
        )}

        <Button
          type="submit"
          size="lg"
          fullWidth
          isDisabled={!canSubmit}
          isPending={pending}
          data-slot="place-order"
        >
          {won(totals.total)}{" "}
          {method === "card" ? tx.jumunhagoKadeuGyeolje : tx.jumunhagi}
        </Button>
        <noscript>
          <p className="text-sm text-muted">{tx.jumunharyeomyeon}</p>
        </noscript>
        <p className="text-xs text-muted">{tx.gagyeokeunJumunhaneun}</p>
      </aside>
    </form>
  )
}

/** 칸 하나 — 처음 값만 주는 칸(uncontrolled). HeroUI TextField는 값을 자기 상태로 들고 있어 화면이 붙을 때 그 전에 적은 글을 처음 값으로 덮는다
 *  (실측 — scripts/flow/checkout.mjs 7) — 그래서 TextField 없이 Label · Input · TextArea를 id로 잇고 사유 · 설명은 aria-describedby로 */
function ShipField({
  name,
  label,
  defaultValue,
  error,
  onInput,
  description,
  optional,
  multiline,
  className,
  ...input
}: {
  name: Field
  label: string
  defaultValue: string
  error?: string
  onInput: () => void
  description?: string
  optional?: boolean
  multiline?: boolean
  className?: string
} & Pick<
  React.ComponentProps<typeof Input>,
  | "type"
  | "inputMode"
  | "autoComplete"
  | "readOnly"
  | "onClick"
  | "onKeyDown"
  | "onFocus"
>) {
  const id = useId()
  const describedBy =
    [description && `${id}-d`, error && `${id}-e`].filter(Boolean).join(" ") ||
    undefined
  const common = {
    id,
    name,
    defaultValue,
    maxLength: LIMITS[name],
    required: !optional,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    onInput,
    className: "text-base",
  }
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <Label htmlFor={id} isInvalid={!!error} isRequired={!optional}>
        {label}
        {optional && <span className="text-muted">{tx.seontaek}</span>}
      </Label>
      {multiline ? (
        <TextArea
          rows={2}
          placeholder={tx.yeMulryudongDwitmuneuroWa}
          {...common}
        />
      ) : (
        <Input {...common} {...input} />
      )}
      {description && <Description id={`${id}-d`}>{description}</Description>}
      {error && (
        <p id={`${id}-e`} className="text-sm text-danger-soft-foreground">
          {error}
        </p>
      )}
    </div>
  )
}

function PayChoice({
  value,
  label,
  detail,
  blocked,
}: {
  value: PaymentMethod
  label: string
  detail: string
  blocked: string | null
}) {
  return (
    <>
      <Radio
        value={value}
        isDisabled={!!blocked}
        data-pay={value}
        className="group mt-0 w-full rounded-(--card-radius) border border-border bg-surface data-[disabled=true]:opacity-100 data-[selected=true]:border-accent"
      >
        <Radio.Content className="w-full items-start px-4 py-3">
          <Radio.Control className="mt-0.5 group-data-[disabled=true]:opacity-50">
            <Radio.Indicator />
          </Radio.Control>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-semibold group-data-[disabled=true]:text-muted">
              {label}
            </span>
            <span className="text-sm font-normal break-keep text-muted">
              {detail}
            </span>
          </span>
        </Radio.Content>
        {blocked && (
          <Description
            data-slot="pay-blocked"
            className="-mt-1 ps-11 pe-4 pb-3 text-sm text-danger-soft-foreground opacity-100"
          >
            {blocked}
          </Description>
        )}
      </Radio>
      {/* 단골-22 — 막힌 이유 다음에 할 일. 링크는 고르기(label) 밖에 둔다 — 고르기 안의 링크는 누르기가 겹친다 */}
      {blocked && (
        <p data-slot="pay-grade-help" className="-mt-1 ps-11 text-sm">
          <TextLink href="/my/inquiries/new">
            {tx.deunggeupeunDamdangjaege}
            <span aria-hidden>→</span>
          </TextLink>
        </p>
      )}
    </>
  )
}

function OutcomeAlert({
  outcome,
  back,
}: {
  outcome: Outcome
  back: { href: string; label: string }
}) {
  if (outcome.kind === "price")
    return (
      <Alert status="warning" data-slot="price-changed">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.gagyeokiBakkwieoJumuneul}</Alert.Title>
          <Alert.Description>
            {outcome.from === outcome.to
              ? tx.gyeoljeGeumaekeun(won(outcome.to))
              : tx.gyeoljeGeumaeki(
                  won(outcome.from),
                  josa(won(outcome.to), "으로/로")
                )}
          </Alert.Description>
          {outcome.names.length > 0 && (
            <Alert.Description data-slot="price-changed-names">
              {tx.dangagaBakkwinPummok}
              {outcome.names.join(" · ")}
            </Alert.Description>
          )}
          <Alert.Description>
            {outcome.text || tx.saeGeumaekeulHwakinhago}
          </Alert.Description>
        </Alert.Content>
      </Alert>
    )
  if (outcome.kind === "lines")
    return (
      <Alert status="warning" data-slot="lines-changed">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{outcome.title}</Alert.Title>
          {outcome.text && (
            <Alert.Description>{outcome.text}</Alert.Description>
          )}
          {(outcome.names.length > 0 || outcome.added > 0) && (
            <Alert.Description data-slot="lines-changed-names">
              {tx.bakkwinPummok}{" "}
              {[
                ...outcome.names,
                ...(outcome.added
                  ? [tx.saeroDamginPummokGae(outcome.added)]
                  : []),
              ].join(" · ")}
            </Alert.Description>
          )}
        </Alert.Content>
      </Alert>
    )
  return (
    <Alert status="danger" data-slot="order-rejected">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{outcome.title}</Alert.Title>
        {outcome.text && <Alert.Description>{outcome.text}</Alert.Description>}
        {outcome.kind === "fix" && (
          <>
            {outcome.names.length > 0 && (
              <Alert.Description>
                {tx.haedangSangpum}
                {outcome.names.join(" · ")}
              </Alert.Description>
            )}
            <TextLink href={back.href} className="mt-1">
              {back.label}
            </TextLink>
          </>
        )}
      </Alert.Content>
    </Alert>
  )
}
