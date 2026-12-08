// 상품 검색 칸 고르기(계약 1.11.0 ProductSearchField) — 머리글 검색 · 상품 목록 쪽 안 검색이 같이 쓴다. 첫째(전체)가 기본(주소에 싣지 않는다)
import { componentsProductsProductSearch as tx } from "@/lib/copy/ko"

export const PRODUCT_FIELD_OPTIONS = [
  { value: "all", label: tx.jeonche },
  { value: "name", label: tx.pummyeong },
  { value: "sku", label: tx.pumbeon },
  { value: "spec", label: tx.gyugyeok },
] as const
