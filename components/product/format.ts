// 상품 표기 — 금액 · 묶음 · 재고 글. 홈 · 목록 · 상세 · 장바구니가 같은 말을 쓰게 한 곳에 둔다
import type { ProductSummary, StockLevel } from "@/lib/api/types"
import { componentsProductFormat as tx, common as tc } from "@/lib/copy/ko"

/** 원 — 「21,600원」 */
export const won = (n: number) => tx.won(n.toLocaleString("ko-KR"))

/** 수 — 천 단위 쉼표(「100,000」 · W8 개선 R03) */
export const num = (n: number) => n.toLocaleString("ko-KR")

/** 묶음 — 「1묶음 50개」(가격은 묶음 하나 기준 — A26) */
export const packLabel = (p: Pick<ProductSummary, "pack">) =>
  tx.n1mukeum(p.pack.per, p.pack.unit)

/** 재고는 숫자 대신 수준만(A21) */
export const STOCK_LABEL: Record<StockLevel, string> = {
  in: tx.jaegoIteum,
  low: tx.jaegoJeokeum,
  out: tc.jaegoEopeum,
}

/** 보는 사람 — 가격이 보이는 거래처 / 승인 전(대기 · 반려) / 손님(A1 · A2) */
export type Viewer = "dealer" | "waiting" | "guest"
