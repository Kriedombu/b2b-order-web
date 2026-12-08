// U02 상품 목록의 검토 상태(?state=) — 검토 막대가 고르고 화면이 reviewState()로 읽는다(일반 빌드는 무시 — check:review-off)
// 담기 결과(일부 거절 · 모두 거절 · 연결 끊김)는 상태 스위치가 아니라 동작 시험(scripts/flow/list-cart.mjs)이 실제로 일으켜 본다
import type { ReviewStateDef } from "@/components/review/mode"
import { componentsProductsStates as tx, common as tc } from "@/lib/copy/ko"

export const PRODUCTS_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.mokrokJohoeSilpae },
  { id: "empty", label: tx.gyeolgwaEopeum },
  { id: "filters", label: tx.pilteoSeorapYeonChaero },
] as const satisfies readonly ReviewStateDef[]

// U03 상품 상세 — 판매 중지 · 재고 없음 · 반품 불가 · 열리지 않음은 상태 스위치가 아니라 그 상품 · 계정으로 본다(목 데이터 tp-0299 · ml-0310 · gl-0801 · 다온의 cs-0401)
export const DETAIL_STATES = [
  { id: "loading", label: tc.bulreooneunJung },
  { id: "error", label: tx.sangpumJohoeSilpae },
  // 재질 · 설명이 빈 상품(W8 개선 R02 — 어드민 입력은 둘 다 선택 칸인데 목 데이터 · 시험 약속으로는 빈 값 상품을 못 만든다) — 받은 상품의 재질 · 설명을 비워 그린다
  { id: "blank", label: tx.jaejilSeolmyeongBinSangpum },
] as const satisfies readonly ReviewStateDef[]
