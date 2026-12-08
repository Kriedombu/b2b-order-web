"use client"

// 상품 목록 쪽 안 검색 칸(1.11.0 라 — 계약 1.11.0 변경안 1절 · 부록 라) — 검색 칸 고르기(전체 · 품명 · 품번 · 규격) + 입력할 때마다 걸러지는 검색.
// 머리글 검색 칸은 6차 #6에서 뺐다 — 상품 검색은 이 칸 하나.
// 두 길(같은 비교 함수 lib/search.ts productMatches — 목 · 백엔드와 같은 규칙 · 한글은 자모):
//   브라우저 — 지금 거르기(분류 · 재고 · 탭)의 첫 쪽(48 — 계약 상한)에 다 들어오면(total ≤ size — 쪽이 page.tsx의 pool) 맞는 수를 브라우저에서 세어 알린다(aria-live)
//   서버 — 넘으면 서버 질의(주소)만
// 공통: 입력이 멈추고 0.3초 뒤(SearchForm instant — 6차 고침 16-18 · G②: 받아 둔 목록이 있어도 디바운스 · 조합 중에도 칸에 보이는 글) ·
//   router.replace(…, { scroll: false }) — Enter도 같은 길(6차 고침 15 — 뒤로 가기는 언제나 검색 전 화면) · 검색어가 바뀌면 page를 지운다 ·
//   「검색」 단추(제출형)도 그대로 — 자바스크립트가 없으면 폼 GET
import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"

import { SearchForm } from "@/components/kit/search-form"
import { PRODUCT_FIELD_OPTIONS } from "@/components/products/search-fields"
import type { ProductSearchField } from "@/lib/api/types"
import { productMatches } from "@/lib/search"
import { componentsProductsProductSearch as tx } from "@/lib/copy/ko"

export type PoolItem = { id: string; name: string; sku: string; spec: string }

export function ProductSearch({
  action,
  q,
  field,
  keep,
  pool,
}: {
  action: string
  q: string | undefined
  field: ProductSearchField
  /** 함께 둘 조건(분류 · 재고 · 탭 · 정렬 — 쪽 · q · field 빼고) */
  keep: Record<string, string>
  /** 지금 거르기의 상품 전부(첫 쪽에 다 들어올 때만 — 아니면 null: 서버 질의) */
  pool: PoolItem[] | null
}) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  const [count, setCount] = useState<number | null>(null)

  const go = (text: string, f: string) => {
    const next = new URLSearchParams(keep)
    next.delete("field")
    if (text) {
      next.set("q", text)
      if (f !== "all") next.set("field", f)
    }
    const qs = next.toString()
    startTransition(() =>
      router.replace(qs ? `${action}?${qs}` : action, { scroll: false })
    )
  }

  // SearchForm이 0.3초 디바운스 · 같은 값 한 번을 마친 뒤 부른다
  const onInstant = (text: string, f: string) => {
    if (pool)
      setCount(
        text
          ? pool.filter((p) => productMatches(text, f as ProductSearchField, p))
              .length
          : null
      )
    go(text, f)
  }

  return (
    <div className="flex flex-col gap-1">
      <SearchForm
        action={action}
        label={tx.sangpumGeomsaekMokrok}
        placeholder={tx.pummyeongPumbeonGyugyeok}
        defaultValue={q}
        keep={keep}
        fields={PRODUCT_FIELD_OPTIONS}
        fieldValue={field}
        fieldLabel={tx.geomsaekKan}
        instant
        onInstant={onInstant}
        className="max-w-xl"
      />
      <p
        aria-live="polite"
        data-slot="instant-count"
        data-mode={pool ? "browser" : "server"}
        className="sr-only"
      >
        {count != null ? tx.gaeChatatseupnida(count) : ""}
      </p>
    </div>
  )
}
