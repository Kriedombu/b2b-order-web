// 상태 대응표 한 곳(6차 ④ 6) — 상태 → 배지 색 · 아이콘(components/kit/status-badge.tsx). 화면마다 따로 두던 색 표(주문 · 결제 · 견적 목록 · 견적 상세 · 재고 둘)를 모았다.
// 색은 거래처 기준(W8 컴포넌트 교차 점검 2절): 기다림(경고) · 진행(강조) · 끝(성공) · 요청 · 실패(위험) · 닫힘(기본).
//   「환불 대기」 warning(처리 대기 — 두 앱 같게) · 「견적 요청」 default · 「기한 만료」 warning(거래처가 놓친 것 — 어드민과 일부러 다름)
// 아이콘은 어드민 lib/b2b.ts 대응표와 같은 모양(같은 상태 같은 아이콘)
import {
  Award,
  Ban,
  CalendarX,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  CreditCard,
  FileText,
  PackageOpen,
  Pin,
  RotateCcw,
  Send,
  Sparkles,
  ThumbsUp,
  Truck,
  Undo2,
} from "lucide-react"

import type { StatusTone } from "@/components/kit/status-badge"
import type {
  OrderStatus,
  PaymentStatus,
  QuoteStatus,
  StockLevel,
} from "@/lib/api/types"

export const ORDER_TONES: Record<OrderStatus, StatusTone> = {
  awaiting_payment: { color: "warning", icon: Clock },
  paid: { color: "accent", icon: CircleCheck },
  preparing: { color: "accent", icon: PackageOpen },
  shipped: { color: "success", icon: Truck },
  canceled: { color: "default", icon: Ban },
  auto_canceled: { color: "default", icon: Ban },
  cancel_requested: { color: "danger", icon: CircleAlert },
  return_requested: { color: "danger", icon: CircleAlert },
  returned: { color: "default", icon: Undo2 },
}

export const PAYMENT_TONES: Record<PaymentStatus, StatusTone> = {
  pending: { color: "warning", icon: Clock },
  paid: { color: "success", icon: CircleCheck },
  failed: { color: "danger", icon: CircleX },
  canceled: { color: "default", icon: Ban },
  refund_pending: { color: "warning", icon: RotateCcw },
  refunded: { color: "default", icon: Undo2 },
}

export const QUOTE_TONES: Record<QuoteStatus, StatusTone> = {
  requested: { color: "default", icon: Clock },
  offered: { color: "accent", icon: Send },
  converted: { color: "success", icon: CircleCheck },
  expired: { color: "warning", icon: CalendarX },
  rejected: { color: "danger", icon: CircleX },
  withdrawn: { color: "default", icon: Undo2 },
}

export const INQUIRY_TONES: Record<"waiting" | "answered", StatusTone> = {
  waiting: { color: "warning", icon: Clock },
  answered: { color: "success", icon: CircleCheck },
}

export const STOCK_TONES: Record<StockLevel, StatusTone> = {
  in: { color: "success", icon: CircleCheck },
  low: { color: "warning", icon: CircleAlert },
  out: { color: "default", icon: Ban },
}

/** 계정 상태(머리글 계정 메뉴 — 승인 대기 · 반려 · 정지) */
export const ACCOUNT_TONES: Record<"warning" | "danger", StatusTone> = {
  warning: { color: "warning", icon: Clock },
  danger: { color: "danger", icon: Ban },
}

/** 표시 배지(상태가 아닌 표 — 신상품 · 추천 · 반품 불가 · 중요 공지 · 새 견적 · 등급 · 거래 조건) */
export const MARK_TONES = {
  new: { color: "accent", icon: Sparkles },
  pick: { color: "accent", icon: ThumbsUp },
  nonReturnable: { color: "danger", icon: Ban },
  pinned: { color: "accent", icon: Pin },
  fresh: { color: "success", icon: Sparkles },
  grade: { color: "accent", icon: Award },
  quote: { color: "default", icon: FileText },
  pay: { color: "default", icon: CreditCard },
} satisfies Record<string, StatusTone>
