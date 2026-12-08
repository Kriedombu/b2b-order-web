// 주문 표기 — 시각 · 기한 · 결제 수단. 주문서 · 주문 완료 · 주문 내역이 같은 말을 쓰게 한 곳에 둔다
// 시각은 한국 시간(A40) — 서버 · 브라우저의 시간대가 달라도 같은 날짜가 나온다(브라우저 점검 10)
import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  QuoteStatus,
} from "@/lib/api/types"
import { componentsOrderFormat as tx, common as tc } from "@/lib/copy/ko"

const KST = "Asia/Seoul"

// 연도까지(W8 개선 다-15 · 마-08 · N-11 — 해가 바뀌면 지난 주문 · 문의를 가를 수 없었다). ko-KR은 연도를 넣으면 요일 괄호를 빼므로
// (「2026년 11월 7일 토」) 조각을 받아 「2026년 11월 7일 (토)」로 잇는다 — 연도 없던 때의 「11월 7일 (토)」 꼴 그대로
const dayParts = new Intl.DateTimeFormat("ko-KR", {
  timeZone: KST,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  weekday: "short",
})
const dayFormat = {
  format(d: Date) {
    const p = Object.fromEntries(
      dayParts.formatToParts(d).map((x) => [x.type, x.value])
    )
    return tx.nyeonWolIl(p.year, p.month, p.day, p.weekday)
  },
}
const timeFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: KST,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

/** 「2026년 10월 24일 (토) 14:05」 */
export const kstDateTime = (iso: string) => {
  const d = new Date(iso)
  return `${dayFormat.format(d)} ${timeFormat.format(d)}`
}

/** 기한 — 계약은 그날이 끝나는 순간(다음 날 0시)을 준다. 사람에게는 「2026년 10월 27일 (화) 24:00」(A40 「그날 자정(24:00)」) */
export const deadlineLabel = (iso: string) =>
  `${dayFormat.format(new Date(Date.parse(iso) - 1))} 24:00`

/** 기한 — 그날이 끝나는 순간(한국 0시)이면 「○년 ○월 ○일 (요일) 24:00」, 아니면 그 시각 */
export const untilLabel = (iso: string) =>
  (Date.parse(iso) + 9 * 3_600_000) % 86_400_000 === 0
    ? deadlineLabel(iso)
    : kstDateTime(iso)

export const PAY_METHOD_LABEL: Record<PaymentMethod, string> = {
  transfer: tc.mutongjangIpgeum,
  card: tc.kadeu,
}

export const PAY_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: tx.gyeoljeDaegi,
  paid: tx.gyeoljeWanryo,
  failed: tx.gyeoljeSilpae,
  canceled: tx.gyeoljeChwiso,
  refund_pending: tx.hwanbulDaegi,
  refunded: tx.hwanbulWanryo,
}

/** 주문 상태 이름 — 거르기 칩 · 결제 수단을 모를 때. awaiting_payment는 두 수단을 함께 부른다(「입금 · 결제 대기」).
 *  주문 한 건의 이름은 orderStatusLabel(결제 수단에 따라 — 판단 가 · 2026-11-10) */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: tx.ipgeumGyeoljeDaegi,
  paid: tx.gyeoljeWanryo,
  preparing: tx.chulgoJunbi,
  shipped: tx.chulgoWanryo,
  canceled: tc.chwiso,
  auto_canceled: tx.jadongChwiso,
  cancel_requested: tx.chwisoYocheong,
  return_requested: tx.banpumYocheong,
  returned: tx.banpumWanryo,
}

/** 주문 한 건의 상태 이름 — 결제를 기다리는 주문은 무통장이면 「입금 대기」 · 카드면 「결제 대기」(어드민과 같은 말 — 계약 1.10.0 판단 가 · 2026-11-10 ·
 *  docs/용어-점검.md ③의 「결제 대기 하나로」를 바꿈). 그 밖은 ORDER_STATUS_LABEL */
export function orderStatusLabel(
  status: OrderStatus,
  method: PaymentMethod
): string {
  if (status === "awaiting_payment")
    return method === "transfer" ? tx.ipgeumDaegi : tx.gyeoljeDaegi
  return ORDER_STATUS_LABEL[status]
}

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  requested: tx.gyeonjeokYocheong,
  offered: tx.gyeonjeokseoBalhaeng,
  converted: tx.jumunJeonhwan,
  expired: tx.gihanManryo,
  // 계약 1.10.0 — 담당자가 거절(rejectReason) · 거래처가 요청을 거둠(withdrawQuote)
  rejected: tx.gyeonjeokGeojeol,
  withdrawn: tx.yocheongChwiso,
}
