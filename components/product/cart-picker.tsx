"use client"

// 여러 품목 한꺼번에 담기(A19 · 사용자 결정 2026-10-24) — 카드마다 수량 칸, 수량을 넣은 품목이 생기면 화면 아래 막대가 떠올라 한 번에 담는다
// - 수량 칸은 처음에 비어 있다. + 를 누르면 MOQ부터, 주문 단위만큼 오르내린다(react-aria NumberField minValue · step — A6). 비우면 고른 것에서 빠진다
// - 재고 없는 상품은 수량 칸을 막는다(견적은 상세에서 — 단위 5). 서버도 담을 때 다시 판정한다(계약 addCartLines — 줄마다 사유)
// - 같은 시도는 같은 Idempotency-Key(useAttemptKey) — 두 번 눌러도 · 연결이 끊겨 다시 시도해도 한 번만 담긴다(검수 2-5 · 브라우저 점검 6 · 11)
// - 결과: 모두 담김 → 고른 것 비우고 알림 · 일부 거절 → 담긴 것만 빼고 거절 줄과 사유를 막대 위에 · 모두 거절 → 사유만 · 연결 끊김 → 다시 시도.
//   담기면 화면을 다시 읽어(router.refresh) 머리글 장바구니 수가 따라온다
// - 손 시험 ⑥ · ⑧(2026-11-08): 막대를 펼치면 고른 품목(이름 · −/+ · 삭제) · 카드 칸을 비우거나 −로 최소 아래로 내리면 고른 목록에서 빠진다(체크박스 · 0 버튼 없음) ·
//   막대 버튼 둘 — 「장바구니에 담기」(채운) · 「견적함에 담기」(테두리 · 견적 권한 있는 등급만 — 견적함은 줄 하나라도 걸리면 통째로 거절 · 계약 addQuoteBasketLines) ·
//   펼친 목록은 높이 상한(35vh) 안에서 스크롤 — --float-h가 펼친 높이도 따라간다(ResizeObserver)
// - 손 시험 ⑨: 담은 뒤 알림에 「장바구니 보기」 · 「견적함 보기」 링크(알림은 8초 — 링크에 닿을 시간)
// - 2차 검토 7(결정 ① 2026-11-09): 「담을 목록」은 계정별로 브라우저에 저장(components/product/pick-store.ts) — 화면을 옮기거나 새로고침해도 남는다 ·
//   막대는 (site) 레이아웃이 한 번 둔다(PickBar) — 보이는 곳 홈 · 상품 목록 · 상품 상세, 숨는 곳 그 밖(장바구니 · 견적함 · 주문서 · 마이페이지 · 계정 · 로그인 · 가입) ·
//   상세의 수량 칸도 같은 목록을 본다(detail-buy) · 견적 권한 없는 등급도 같은 목록(버튼만 「장바구니에 담기」 하나)
// 막대는 [data-float-avoid] — 맨 위로 단추가 그 위로 비킨다(components/site/back-to-top.tsx)
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Alert, Button, Label, NumberField } from "@heroui/react"
import { ConfirmDialog } from "@/components/kit/confirm"
import { notify } from "@/components/kit/notify"
import { isSessionLost, notifySessionLost } from "@/components/kit/session-lost"
import {
  ChevronDownIcon,
  ChevronUpIcon,
  MinusIcon,
  PlusIcon,
  ReceiptTextIcon,
  ShoppingCartIcon,
} from "lucide-react"

import { useAttemptKey } from "@/components/command/attempt"
import {
  type Pick,
  bindOwner,
  setPick,
  setRejected,
  updatePicks,
  usePicks,
  useRejected,
} from "@/components/product/pick-store"
import { num, won } from "@/components/product/format"
import { REVIEW_MODE } from "@/components/review/mode"
import { useQtyNote } from "@/components/product/qty-note"
import { Container } from "@/components/site/container"
import {
  addCartLines,
  addQuoteBasketLines,
  fetchProduct,
  fetchQuoteBasket,
  isRetryable,
} from "@/lib/api/client"
import { REJECTIONS } from "@/lib/api/messages"
import type { CartRejectionCode, LineRejection } from "@/lib/api/types"
import { cn } from "@/lib/utils"
import { componentsProductCartPicker as tx, common as tc } from "@/lib/copy/ko"
import { ButtonLink } from "@/components/kit/button-link"
import { textLinkClass } from "@/components/kit/text-link"

/** 주문 수량 상한(계약 LineInput — 목 QTY_MAX · 백엔드와 같은 1억) */
const QTY_MAX = 100_000_000

/** 견적함 담기 409의 걸린 줄 찾기(6차 고침 23 — 거절에 줄 정보가 없다). 줄 사유는 장바구니 거절 코드로(판매 중지 · 공개 안 됨 · 최소 · 단위) */
async function quoteLineRejections(
  lines: { productId: string; quantity: number }[]
): Promise<LineRejection[]> {
  const basket = await fetchQuoteBasket()
  const have = new Map(
    basket.ok
      ? basket.data.lines.map((l) => [l.product.id, l.quantity] as const)
      : []
  )
  const found = await Promise.all(
    lines.map(async (l): Promise<LineRejection | null> => {
      const p = await fetchProduct(l.productId)
      if (!p.ok)
        return p.status === 404
          ? { productId: l.productId, code: "PRODUCT_NOT_OFFERED" }
          : null
      if (p.data.discontinued)
        return { productId: l.productId, code: "DISCONTINUED" }
      const q = (have.get(l.productId) ?? 0) + l.quantity
      if (q < p.data.moq)
        return { productId: l.productId, code: "QTY_BELOW_MOQ" }
      if (q % p.data.step || q > QTY_MAX)
        return { productId: l.productId, code: "QTY_NOT_MULTIPLE" }
      return null
    })
  )
  return found.filter((x): x is LineRejection => x !== null)
}

/** 담기 전 확인(7차 #2) — 지금 상품의 상태 */
type PickCheck =
  | { kind: "gone" }
  | { kind: "discontinued" }
  | { kind: "out" }
  | { kind: "low" | "in"; moq: number; step: number }
  | { kind: "unknown" }

async function checkPick(id: string): Promise<PickCheck> {
  const r = await fetchProduct(id)
  if (!r.ok) return r.status === 404 ? { kind: "gone" } : { kind: "unknown" }
  if (r.data.discontinued) return { kind: "discontinued" }
  if (r.data.stock === "out") return { kind: "out" }
  return { kind: r.data.stock, moq: r.data.moq, step: r.data.step }
}

/** 담기 전에 알릴 까닭(없으면 null) — 장바구니 담기 거절과 같은 글(REJECTIONS.cart) */
function blockReason(c: PickCheck | undefined, qty: number): string | null {
  if (!c) return null
  if (c.kind === "gone") return REJECTIONS.cart.PRODUCT_NOT_OFFERED.title
  if (c.kind === "discontinued") return REJECTIONS.cart.DISCONTINUED.title
  if (c.kind === "out") return tx.jaegoEopseumGyeonjeokham
  if (c.kind === "low" || c.kind === "in") {
    if (qty < c.moq) return REJECTIONS.cart.QTY_BELOW_MOQ.title
    if (qty % c.step) return REJECTIONS.cart.QTY_NOT_MULTIPLE.title
  }
  return null
}

// 거절 품목은 담을 목록 저장소(useRejected — 화면을 옮겨도 사유가 따라온다 · 3차 검토 3) · 여기는 오류만
type Outcome = {
  kind: "error"
  title: string
  text: string
  retry: boolean
  /** 어느 담기의 실패인가 — 「다시 시도」가 그 버튼에 */
  to: "cart" | "quote"
} | null

/** 막대가 보이는 곳 — 홈 · 상품 목록(카테고리 · 검색 포함) · 상품 상세(2차 검토 7) */
const SHOWN = /^\/(products(\/[^/]+)?)?$/

/** (site) 레이아웃이 한 번 둔다 — 지금 계정을 담을 목록에 묶고, 보이는 곳에서만 막대를 그린다. owner는 승인된 거래처의 계정 id(아니면 null) */
export function PickBar({
  owner,
  canQuote,
}: {
  owner: string | null
  /** 견적 요청 권한(등급) — 있으면 막대에 「견적함에 담기」 */
  canQuote: boolean
}) {
  useEffect(() => {
    bindOwner(owner)
    // 검토 상태(검토 모드만 · 3차 검토 3): /products?picks=rejected — 판매 중지 품목이 섞인 담을 목록으로 「장바구니에 담기」를 누른 뒤 모습
    //   (택배 박스 1호 · 무지 정사각 박스 200 + 판매 중지 OPP 투명 테이프 48mm(구형) — 목 데이터 그대로 · 이 계정의 담을 목록을 덮는다)
    if (
      REVIEW_MODE &&
      owner &&
      new URLSearchParams(location.search).get("picks") === "rejected"
    ) {
      updatePicks(
        () =>
          new Map([
            ["bx-0101", { qty: 2, name: tx.taekbaeBakseu1ho, moq: 2, step: 1 }],
            [
              "bx-0210",
              { qty: 5, name: tx.mujiJeongsagakBakseu200, moq: 5, step: 5 },
            ],
            [
              "tp-0299",
              { qty: 1, name: tx.oppTumyeongTeipeu48mm, moq: 1, step: 1 },
            ],
          ])
      )
      setRejected(new Map([["tp-0299", REJECTIONS.cart.DISCONTINUED.title]]))
    }
  }, [owner])
  const pathname = usePathname()
  if (!owner || !SHOWN.test(pathname)) return null
  return <CartBar canQuote={canQuote} />
}

/** 카드의 수량 칸 — 비어 있으면 고르지 않은 것 */
export function QtyPicker({
  id,
  name,
  moq,
  step,
  out,
  packPrice = null,
}: {
  id: string
  name: string
  moq: number
  step: number
  /** 재고 없음 — 칸을 막는다 */
  out: boolean
  /** 묶음 공급가(1.11.0 바 ③ — 목록 응답 price.packPrice · 손님 · 승인 전은 null) — 담을 때 같이 넣는다 */
  packPrice?: number | null
}) {
  const stored = usePicks().get(id)
  const qty = stored?.qty ?? Number.NaN
  // 같은 상품이 목록에 다시 보이면 그때 가격으로 바꾼다(담을 목록은 브라우저에 남아 옛 가격일 수 있다)
  useEffect(() => {
    if (stored && packPrice != null && stored.packPrice !== packPrice)
      setPick(id, { ...stored, packPrice })
  }, [id, stored, packPrice])
  const picked = Number.isFinite(qty)
  const atMin = picked && qty <= moq
  const qtyNote = useQtyNote(moq, step)
  return (
    <div
      data-slot="qty-picker"
      className="flex flex-col gap-1"
      // 터치로 「−」 · 「+」를 누르는 순간 react-aria(useNumberField)가 단추에 초점을 주는데 스크롤을 막지 않는다 — 단추가 화면 아래 여백
      // (scroll-padding-bottom — 담기 막대 · 맨 위로 단추 자리) 안이면 화면이 밀려, 손을 뗄 때 손가락 밑이 아래 줄 카드 링크가 되어 상세로 갔다
      // (4차 검토 1 재현 — 크롬 · 파이어폭스 이동 · 웹킷 스크롤). 먼저 스크롤 없이 초점을 줘 둔다 — 이미 초점이 있으면 다시 focus()는 아무 일도 안 한다
      onPointerDownCapture={(e) => {
        if (e.pointerType === "mouse") return
        const b = (e.target as Element).closest("button")
        if (b && !b.disabled) b.focus({ preventScroll: true })
      }}
    >
      <NumberField
        value={qty}
        onChange={(v) => {
          // 칸을 비우면(2차 검토 4 — 이 레포가 정함): 목록에 든 품목이면 수량을 지키고 빼는 길을 알린다 · 빼는 것은 「품목 제거」로만
          if (!(Number.isFinite(v) && v > 0)) {
            if (picked) qtyNote.say(tx.mokrokeseoPpaeryeomyeon)
            else setPick(id, null)
            return
          }
          setPick(id, { qty: v, name, moq, step, packPrice })
          qtyNote.settle(v)
        }}
        minValue={moq}
        step={step}
        isDisabled={out}
        className="w-full min-w-0"
      >
        <Label className="sr-only">{tx.suryangMukeum(name)}</Label>
        {/* 「−」 · 「+」 누르는 영역 44 × 44(4차 검토 1 — 폰에서 빗나가지 않게 · WCAG 2.5.5 · HeroUI 기본 36 × 40) — 묶음은 테두리 위아래만큼 더 */}
        <NumberField.Group className="h-[calc(2.75rem+2*var(--border-width-field,1px))]">
          {/* 최소에서는 −가 꺼진다(react-aria minValue — 2차 검토 4 · 줄여서 목록에서 빠지는 길 없음). 꺼진 까닭은 이름에 */}
          <NumberField.DecrementButton
            className="w-11"
            aria-label={
              atMin
                ? tx.suryangJuligiChoesoJumun(name, moq)
                : tx.suryangJuligi(name)
            }
            {...(out || !picked ? { isDisabled: true } : {})}
          />
          {/* 글자 16px 이상 — 아이폰 사파리가 입력 칸을 확대하지 않게(브라우저 점검 16) */}
          <NumberField.Input
            {...qtyNote.inputProps}
            placeholder={out ? tc.jaegoEopeum : tc.suryang}
            className="min-w-10 text-center text-base tabular-nums"
          />
          <NumberField.IncrementButton
            className="w-11"
            aria-label={tx.suryangNeulrigi(name)}
          />
        </NumberField.Group>
      </NumberField>
      <p className="text-xs text-muted">
        {tx.choeso}
        {num(moq)}
        {tc.mukeum2}
        {num(step)}
        {tc.mukeumDanwi}
      </p>
      <p
        aria-live="polite"
        data-slot="qty-adjusted"
        className="text-xs text-warning-soft-foreground empty:hidden"
      >
        {qtyNote.note}
      </p>
    </div>
  )
}

function CartBar({ canQuote }: { canQuote: boolean }) {
  const picks = usePicks()
  const set = setPick
  const router = useRouter()
  const attempt = useAttemptKey()
  const quoteAttempt = useAttemptKey()
  const [pending, setPending] = useState<"cart" | "quote" | null>(null)
  const [outcome, setOutcome] = useState<Outcome>(null)
  /** 거절 목록을 낸 담기 — 견적함은 통째로 거절이라 안내 한 줄을 더한다(6차 고침 23) */
  const [rejectedFrom, setRejectedFrom] = useState<"cart" | "quote">("cart")
  const rejectedAll = useRejected()
  const rejected = [...rejectedAll].filter(([id]) => picks.has(id))
  // 기본으로 펼침(2차 검토 6 · 2026-11-09)
  const [open, setOpen] = useState(true)
  // 「전체 비우기」 확인 창(3차 검토 2 · C14)
  const [confirmClear, setConfirmClear] = useState(false)
  const barRef = useRef<HTMLDivElement>(null)
  /** 마지막으로 초점이 있던 막대 밖 요소(수량 칸이면 그 입력 칸) — 막대가 사라지며 초점을 잃으면 여기로(R35) */
  const lastOutside = useRef<HTMLElement | null>(null)
  const visible = picks.size > 0 || outcome !== null
  // 7차 #2(구매 불가 · 수량 모자람 안내가 담은 뒤에만 나오던 결함): 막대가 보이는 동안 고른 상품을 다시 읽어(GET /products/{id})
  //   담기 전에 줄마다 공개 안 됨(404) · 판매 중지 · 재고 없음 · 지금 최소 · 단위 위반을 알리고 「품목 제거」 · 재고 적음은 「담을 때 재고를 확인합니다」(재고 수량은 계약에 없다 — A21)
  const [checks, setChecks] = useState<ReadonlyMap<string, PickCheck>>(
    new Map()
  )
  const pickedIds = [...picks.keys()].sort().join(",")
  useEffect(() => {
    if (!pickedIds) return
    let alive = true
    void Promise.all(
      pickedIds.split(",").map(async (id) => [id, await checkPick(id)] as const)
    ).then((rows) => {
      if (alive) setChecks(new Map(rows))
    })
    return () => {
      alive = false
    }
  }, [pickedIds])
  // 막대 높이를 문서에 적는다(--float-h) — 전역 scroll-padding-bottom(app/globals.css)이 Tab 초점 · 앵커를 막대 위에 두고,
  // 아래 빈칸이 페이지 끝(페이지 번호)을 막대 위로 올린다. 거절 알림이 펼쳐져 막대가 높아져도 따라간다(W7 B17 — 전에는 h-32 고정 · 아래 여백 없음)
  useEffect(() => {
    const el = barRef.current
    if (!visible || !el) return
    const root = document.documentElement
    const set = () =>
      root.style.setProperty("--float-h", `${Math.ceil(el.offsetHeight)}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    // 키보드 초점이 간 요소의 아래 끝이 막대 밑이면 올린다(scroll-padding 지킴) — 파이어폭스는 초점 요소가 조금이라도 보이면 스크롤하지 않아,
    // 키 큰 카드 링크(5차 검토 — 사진 + 품목 정보)의 아래쪽이 막대 밑에 깔렸다(W7 B17 · 실측 링크 318px · 아래 끝 844 · 막대 위 675)
    const onFocus = (e: FocusEvent) => {
      const t = e.target
      if (!(t instanceof HTMLElement) || el.contains(t)) return
      // 확인 창(전체 비우기) 안은 막대가 사라진 뒤 돌아갈 곳이 아니다
      if (!t.closest("[role=dialog], [role=alertdialog]"))
        lastOutside.current =
          t
            .closest("[data-slot=qty-picker]")
            ?.querySelector<HTMLInputElement>("input") ?? t
      // 키보드 초점만 — 터치 · 마우스로 누르는 도중 화면을 옮기면 손을 뗄 때 다른 곳이 눌린다(4차 검토 1과 같은 꼴 · 웹킷 실측)
      if (!t.matches(":focus-visible")) return
      if (t.getBoundingClientRect().bottom > el.getBoundingClientRect().top)
        t.scrollIntoView({ block: "nearest" })
    }
    document.addEventListener("focusin", onFocus)
    return () => {
      ro.disconnect()
      document.removeEventListener("focusin", onFocus)
      root.style.removeProperty("--float-h")
    }
  }, [visible])
  if (!visible) return null
  // 담기 전 확인으로 걸린 줄(서버 거절 목록에 이미 든 줄 빼고)
  const blockedPicks = [...picks]
    .map(([id, p]) => [id, blockReason(checks.get(id), p.qty)] as const)
    .filter(
      (x): x is readonly [string, string] =>
        x[1] !== null && !rejectedAll.has(x[0])
    )

  // 막대가 사라지면(모두 담김 · 견적함에 담김 · 전체 비우기) 그 안에 있던 초점이 BODY로 떨어진다(W8 개선 R35 — 키보드 실측).
  // 막대가 문서에서 빠질 때까지 기다렸다가 초점이 갈 곳을 잃었으면 마지막으로 고친 수량 칸(막대 밖 마지막 초점)으로, 없으면 본문 첫머리로
  const keepFocus = () => {
    const bar = barRef.current
    const back = lastOutside.current
    let frames = 0
    const tick = () => {
      if (bar?.isConnected) {
        if (++frames < 60) requestAnimationFrame(tick)
        return
      }
      const a = document.activeElement
      if (a && a !== document.body) return
      const main =
        document.getElementById("main") ?? document.querySelector("main")
      if (back?.isConnected) back.focus()
      if (document.activeElement !== back) main?.focus()
    }
    requestAnimationFrame(tick)
  }

  const lines = [...picks]
    .map(([productId, p]) => ({ productId, quantity: p.qty }))
    .sort((a, b) => a.productId.localeCompare(b.productId))
  const reasonOf = (r: LineRejection) =>
    REJECTIONS.cart[r.code as CartRejectionCode]?.title ?? r.code
  const keep = (rs: LineRejection[]) =>
    setRejected(new Map(rs.map((r) => [r.productId, reasonOf(r)])))
  /** 거절 줄 빼기 — 담을 목록 · 사유에서(남은 거절은 그대로) */
  const dropRejected = (ids: string[]) => {
    updatePicks((prev) => {
      const next = new Map(prev)
      for (const id of ids) next.delete(id)
      return next
    })
    setRejected(
      new Map(
        rejectedAll ? [...rejectedAll].filter(([id]) => !ids.includes(id)) : []
      )
    )
    setOutcome(null)
  }

  const submit = async () => {
    if (!lines.length || pending) return
    setRejectedFrom("cart")
    setPending("cart")
    setOutcome(null)
    setRejected(new Map())
    const r = await addCartLines(lines, attempt.keyFor(JSON.stringify(lines)))
    attempt.settle(r.ok || !isRetryable(r))
    setPending(null)
    if (r.ok) {
      const rejected = r.data.rejected
      const done = lines.length - rejected.length
      keep(rejected)
      // 담긴 품목은 고른 것에서 빼고, 거절된 품목은 남겨 고칠 수 있게
      updatePicks((prev) => {
        const next = new Map(prev)
        for (const l of lines)
          if (!rejected.some((x) => x.productId === l.productId))
            next.delete(l.productId)
        return next
      })
      if (!rejected.length) keepFocus()
      notify.success(tx.gaePummokeulJangbagunie(done), {
        description: rejected.length
          ? tx.gaePummokeunDamji(rejected.length)
          : undefined,
        link: { href: "/cart", label: tx.jangbaguniBogi },
      })
      router.refresh()
      return
    }
    // 세션 끊김(401) — 로그인 링크 알림(W8 개선 N02)
    if (isSessionLost(r)) return notifySessionLost()
    const p = r.problem as { rejected?: LineRejection[] } & typeof r.problem
    if (p.rejected?.length) keep(p.rejected)
    else
      setOutcome({
        kind: "error",
        title: p.title,
        text: p.detail ?? "",
        retry: isRetryable(r),
        to: "cart",
      })
  }

  // 견적함에 담기(손 시험 ⑧) — 줄 하나라도 걸리면 통째로 거절(409 — 사유 글 그대로). 담기면 고른 것을 비운다
  const submitQuote = async () => {
    if (!lines.length || pending) return
    setPending("quote")
    setOutcome(null)
    setRejected(new Map())
    const r = await addQuoteBasketLines(
      lines,
      quoteAttempt.keyFor(JSON.stringify(lines))
    )
    quoteAttempt.settle(r.ok || !isRetryable(r))
    setPending(null)
    if (r.ok) {
      keepFocus()
      updatePicks(() => new Map())
      notify.success(tx.gaePummokeulGyeonjeokhame(lines.length), {
        link: { href: "/quote-basket", label: tx.gyeonjeokhamBogi },
      })
      router.refresh()
      return
    }
    if (isSessionLost(r)) return notifySessionLost()
    // 6차 고침 23: 견적함은 줄 하나라도 걸리면 통째로 409(LINE_UNAVAILABLE · QTY_RULE)인데 거절에 줄 정보가 없다(계약 QuoteRejected — 1.11.0 · 1.12.0 같음) →
    //   걸린 줄을 화면이 찾는다: 상품(없음 · 판매 중지 → 줄 사유) · 이미 담긴 수량 + 고른 수량이 최소 · 단위 · 상한에 맞는지(서버와 같은 규칙 — 목 quoteLineCode · 백엔드 src/shop/quotes.ts)
    const code = r.problem.code
    if (code === "LINE_UNAVAILABLE" || code === "QTY_RULE") {
      const found = await quoteLineRejections(lines)
      if (found.length) {
        setRejectedFrom("quote")
        keep(found)
        return
      }
    }
    setOutcome({
      kind: "error",
      title: r.problem.title,
      text: r.problem.detail ?? "",
      retry: isRetryable(r),
      to: "quote",
    })
  }

  /** 펼친 목록의 −/+ — 최소에서 멈춘다(빼는 것은 「품목 제거」로만 · 2차 검토 4) */
  const nudge = (id: string, p: Pick, dir: 1 | -1) =>
    set(id, { ...p, qty: Math.max(p.moq, p.qty + dir * p.step) })
  const sorted = [...picks].sort(([a], [b]) => a.localeCompare(b))

  const total = lines.reduce((a, l) => a + l.quantity, 0)
  // 담기 막대 금액(1.11.0 바 ③): 줄마다 묶음 공급가 × 묶음 수 · 합계(부가세 별도) — 담을 때 본 가격이라 장바구니가 현재 가격으로 다시 센다.
  //   가격을 모르는 줄(1.11.0 전에 담아 둔 목록 · 검토 상태)이 있으면 합계를 보이지 않는다(틀린 합계보다 낫다)
  const priced = sorted.every(([, p]) => p.packPrice != null)
  const amount = sorted.reduce((a, [, p]) => a + (p.packPrice ?? 0) * p.qty, 0)
  return (
    <>
      <div
        aria-hidden
        data-slot="cart-bar-space"
        style={{ height: "var(--float-h, 8rem)" }}
      />
      <div
        ref={barRef}
        data-float-avoid
        data-slot="cart-bar"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-separator bg-surface/95 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] backdrop-blur"
      >
        <Container className="flex flex-col gap-3 py-3">
          <div aria-live="polite" className="empty:hidden">
            {/* 담기 전 확인(7차 #2) — 서버 거절 목록에 이미 든 줄은 거기서 */}
            {blockedPicks.length > 0 && (
              <Alert status="warning" data-slot="cart-precheck">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>
                    {tx.damgiJeonHwakin(blockedPicks.length)}
                  </Alert.Title>
                  <Alert.Description>
                    <ul className="mt-1 list-disc pl-5">
                      {blockedPicks.map(([id, reason]) => (
                        <li key={id} data-precheck={id}>
                          <span className="inline-flex flex-wrap items-center gap-x-2">
                            <span>
                              {picks.get(id)?.name ?? id} — {reason}
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              data-slot="cart-precheck-drop"
                              aria-label={tx.pummokJegeo(
                                picks.get(id)?.name ?? id
                              )}
                              onPress={() => set(id, null)}
                              className={cn(
                                "h-8 min-h-8 border-0 bg-transparent px-1 hover:bg-transparent data-[hovered=true]:bg-transparent data-[pressed=true]:bg-transparent",
                                textLinkClass
                              )}
                            >
                              {tx.jegeo}
                            </Button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            )}
            {rejected.length > 0 && (
              <Alert status="warning">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>{tx.damjiMothanPummoki}</Alert.Title>
                  <Alert.Description>
                    <ul
                      data-slot="cart-rejected"
                      className="mt-1 list-disc pl-5"
                    >
                      {rejected.map(([id, reason]) => (
                        <li key={id} data-rejected={id}>
                          <span className="inline-flex flex-wrap items-center gap-x-2">
                            <span>
                              {picks.get(id)?.name ?? id} — {reason}
                            </span>
                            {/* 6차 고침 23: 줄마다 바로 빼기(담을 목록에서 · 사유도 지움) — 접근 이름에 품목 이름 */}
                            <Button
                              size="sm"
                              variant="ghost"
                              data-slot="cart-rejected-drop"
                              aria-label={tx.pummokJegeo(
                                picks.get(id)?.name ?? id
                              )}
                              onPress={() => dropRejected([id])}
                              className={cn(
                                "h-8 min-h-8 border-0 bg-transparent px-1 hover:bg-transparent data-[hovered=true]:bg-transparent data-[pressed=true]:bg-transparent",
                                textLinkClass
                              )}
                            >
                              {tx.jegeo}
                            </Button>
                          </span>
                        </li>
                      ))}
                    </ul>
                    {rejectedFrom === "quote" && (
                      <p data-slot="quote-rejected-note" className="mt-1">
                        {tx.gyeonjeokhameunHanPummok}
                      </p>
                    )}
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            )}
            {outcome?.kind === "error" && (
              <Alert status="danger">
                <Alert.Indicator />
                <Alert.Content>
                  <Alert.Title>{outcome.title}</Alert.Title>
                  <Alert.Description>{outcome.text}</Alert.Description>
                </Alert.Content>
              </Alert>
            )}
          </div>
          {/* 머리 줄 — 품목 수(누르면 접고 펼침) · 오른쪽 끝 「전체 비우기」(접어도 보인다 · 3차 검토 2) */}
          {lines.length > 0 && (
            <div data-slot="cart-bar-head" className="flex items-center gap-3">
              <Button
                variant="ghost"
                data-slot="cart-bar-toggle"
                aria-expanded={open}
                aria-controls="cart-bar-list"
                onPress={() => setOpen((v) => !v)}
                className="text-sm"
              >
                <span>
                  <strong className="tabular-nums">{lines.length}</strong>
                  {tx.gaePummok}
                  <span className="tabular-nums">{num(total)}</span>
                  {tc.mukeum}
                </span>
                <span className="sr-only">
                  {open ? tx.seontaekhanPummokJeopgi : tx.seontaekhanPummokBogi}
                </span>
                {open ? (
                  <ChevronDownIcon aria-hidden className="size-4" />
                ) : (
                  <ChevronUpIcon aria-hidden className="size-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                data-slot="cart-bar-clear"
                onPress={() => setConfirmClear(true)}
                // 테두리 · 배경 없는 회색 글자 → 마우스를 올리면 빨간 글자(라이트 · 다크 대비 4.5 — text-muted · text-danger-soft-foreground)
                className="ms-auto border-0 bg-transparent px-1 text-sm text-muted hover:bg-transparent hover:text-danger-soft-foreground data-[hovered=true]:bg-transparent data-[pressed=true]:bg-transparent"
              >
                {tx.jeoncheBiugi}
              </Button>
            </div>
          )}
          {/* 펼치고 접을 때 0.2초(grid 줄 높이 0fr ↔ 1fr · 움직임 줄이기면 바로 — 2차 검토 6). 접힌 동안은 inert(초점 · 화면 읽기에서 빠짐) */}
          {lines.length > 0 && (
            <div
              data-slot="cart-bar-fold"
              data-open={open}
              inert={!open}
              className={cn(
                "grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none motion-reduce:duration-0",
                open ? "grid-rows-[1fr]" : "-mb-3 grid-rows-[0fr]"
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <ul
                  id="cart-bar-list"
                  data-slot="cart-bar-list"
                  aria-label={tx.seontaekhanPummok}
                  className="flex max-h-[35vh] min-h-0 flex-col divide-y divide-separator overflow-y-auto rounded-(--card-radius) border border-border bg-surface"
                >
                  {sorted.map(([id, p]) => (
                    <li
                      key={id}
                      data-pick={id}
                      // 한 줄(4차 검토 3 — 긴 이름이 줄바꿈되어 폰에서 막대가 두꺼워졌다) · 이름은 말줄임 · 전체 이름은 hover(title) · 화면 읽기는 글 그대로
                      className="flex items-center gap-2 px-3 py-2"
                    >
                      {/* 이름을 누르면 그 상품 상세(4차 검토 4) — 담을 목록은 그대로 남는다(2차 검토 7) · 링크로 보이게 hover · 초점에 밑줄 */}
                      <Link
                        href={`/products/${id}`}
                        data-slot="pick-name"
                        title={p.name}
                        className="min-w-0 flex-1 truncate text-sm underline-offset-4 hover:underline focus-visible:underline"
                      >
                        {p.name}
                      </Link>
                      {checks.get(id)?.kind === "low" && (
                        <span
                          data-slot="pick-low"
                          className="shrink-0 text-xs text-muted"
                        >
                          {tx.jaegoJeokeumHwakin}
                        </span>
                      )}
                      {p.packPrice != null && (
                        <span
                          data-slot="pick-amount"
                          className="shrink-0 text-sm tabular-nums"
                        >
                          {won(p.packPrice * p.qty)}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Button
                          isIconOnly
                          size="sm"
                          variant="outline"
                          isDisabled={p.qty <= p.moq}
                          aria-label={
                            p.qty <= p.moq
                              ? tx.seontaekhanSuryangJuligi(p.name, p.moq)
                              : tx.seontaekhanSuryangJuligi2(p.name)
                          }
                          onPress={() => nudge(id, p, -1)}
                        >
                          <MinusIcon aria-hidden className="size-4" />
                        </Button>
                        <span className="min-w-14 text-center text-sm tabular-nums">
                          {num(p.qty)}
                          {tc.mukeum}
                        </span>
                        <Button
                          isIconOnly
                          size="sm"
                          variant="outline"
                          aria-label={tx.seontaekhanSuryangNeulrigi(p.name)}
                          onPress={() => nudge(id, p, 1)}
                        >
                          <PlusIcon aria-hidden className="size-4" />
                        </Button>
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        // 2차 검토 5(2026-11-09): 「삭제」 → 「품목 제거」 — 접근 이름은 보이는 글을 품는다(WCAG 2.5.3)
                        aria-label={tx.pummokJegeo(p.name)}
                        onPress={() => set(id, null)}
                      >
                        {tx.pummokJegeo2}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {lines.length === 0 && (
              <p className="text-sm">
                <strong className="tabular-nums">0</strong>
                {tx.gaePummok2}
              </p>
            )}
            {lines.length > 0 && (
              <p data-slot="cart-bar-total" className="text-sm break-keep">
                {priced && (
                  <>
                    {tx.hapgye}{" "}
                    <strong
                      data-slot="cart-bar-amount"
                      className="tabular-nums"
                    >
                      {won(amount)}
                    </strong>
                    {tx.bugaseByeoldo}{" "}
                  </>
                )}
                <span className="text-xs text-muted">
                  {tx.jangbaguniesoHyeonjaeGagyeok}
                </span>
              </p>
            )}
            {/* 거절 품목이 남았을 때만 — 담기 버튼과 같은 줄 왼쪽(3차 검토 3 · 줄마다 「품목 제거」 · 사유는 그대로) */}
            {rejected.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                data-slot="cart-bar-drop-rejected"
                onPress={() => dropRejected(rejected.map(([id]) => id))}
                className={cn(
                  "border-0 bg-transparent px-1 hover:bg-transparent data-[hovered=true]:bg-transparent data-[pressed=true]:bg-transparent",
                  textLinkClass
                )}
              >
                {tx.damjiMothanPummok}
                {rejected.length}
                {tx.gaeJegeo}
              </Button>
            )}
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              {outcome && !lines.length && (
                <Button
                  size="lg"
                  variant="ghost"
                  onPress={() => setOutcome(null)}
                >
                  {tc.datgi}
                </Button>
              )}
              {outcome && (
                <ButtonLink href="/cart" tone="outline" size="lg">
                  {tx.jangbaguniBogi}
                </ButtonLink>
              )}
              {lines.length > 0 && canQuote && (
                <Button
                  size="lg"
                  variant="outline"
                  isPending={pending === "quote"}
                  isDisabled={pending === "cart"}
                  onPress={submitQuote}
                  data-slot="quote-submit"
                >
                  <ReceiptTextIcon aria-hidden className="size-4" />
                  {outcome?.kind === "error" &&
                  outcome.retry &&
                  outcome.to === "quote"
                    ? tc.dasiSido
                    : tc.gyeonjeokhameDamgi}
                </Button>
              )}
              {lines.length > 0 && (
                <Button
                  size="lg"
                  isPending={pending === "cart"}
                  isDisabled={pending === "quote"}
                  onPress={submit}
                  data-slot="cart-submit"
                >
                  <ShoppingCartIcon aria-hidden className="size-4" />
                  {outcome?.kind === "error" &&
                  outcome.retry &&
                  outcome.to === "cart"
                    ? tc.dasiSido
                    : tx.jangbagunieDamgi}
                </Button>
              )}
            </div>
          </div>
        </Container>
      </div>
      <ConfirmDialog
        isOpen={confirmClear}
        onOpenChange={setConfirmClear}
        refocus={false}
        cancel={tc.chwiso}
        action={tx.biugi}
        onConfirm={() => {
          keepFocus()
          setConfirmClear(false)
          setOutcome(null)
          updatePicks(() => new Map())
        }}
        confirmData={{ "data-slot": "cart-bar-clear-confirm" }}
        title={
          <>
            {tx.dameulMokrok}
            {lines.length}
            {tx.gaePummokeulModu}
          </>
        }
        icon={null}
      />
    </>
  )
}
