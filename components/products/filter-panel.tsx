// U02 거르기 칸 — 분류(0개 분류 숨김 — 사용자 결정 2026-10-24) · 재고 있음만. 넓은 폭은 왼쪽 칸, 좁은 폭은 거르기 서랍 안에 같은 칸
// 모두 링크(주소를 바꾼다) — 자바스크립트 없이도 · 새로고침 · 뒤로 가기 · 공유에 남는다(브라우저 점검 1 · 2 · 14). 쪽 번호는 지운다(hrefWith)
// 고른 것은 aria-current="true"(지금 걸린 조건)
import Link from "next/link"
import { CheckIcon } from "lucide-react"

import { type QueryRecord, hrefWith } from "@/components/kit/list-query"
import type { Category } from "@/lib/api/types"
import { cn } from "@/lib/utils"
import {
  componentsProductsFilterPanel as tx,
  common as tc,
} from "@/lib/copy/ko"

const ROW =
  "flex min-h-10 items-center gap-2 rounded-(--radius) px-2 text-sm hover:bg-default aria-[current=true]:font-semibold aria-[current=true]:text-accent-soft-foreground"

export function FilterPanel({
  path,
  sp,
  categories,
  category,
  inStock,
  idPrefix,
}: {
  path: string
  sp: QueryRecord
  categories: Category[]
  category: string | undefined
  inStock: boolean
  /** 같은 칸이 왼쪽 칸 · 서랍에 둘 — 제목 id가 겹치지 않게 */
  idPrefix: string
}) {
  const shown = categories.filter((c) => c.count > 0)
  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby={`${idPrefix}-cat`}
        className="flex flex-col gap-1"
      >
        <h2 id={`${idPrefix}-cat`} className="px-2 text-sm font-bold">
          {tx.kategori}
        </h2>
        <ul className="flex flex-col">
          <li>
            <Link
              href={hrefWith(path, sp, { category: null })}
              aria-current={!category ? "true" : undefined}
              className={ROW}
              scroll={false}
            >
              {tc.jeonche}
            </Link>
          </li>
          {shown.map((c) => (
            <li key={c.id}>
              <Link
                href={hrefWith(path, sp, { category: c.id })}
                aria-current={category === c.id ? "true" : undefined}
                className={ROW}
                scroll={false}
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section
        aria-labelledby={`${idPrefix}-stock`}
        className="flex flex-col gap-1"
      >
        <h2 id={`${idPrefix}-stock`} className="px-2 text-sm font-bold">
          {tx.jaego}
        </h2>
        <Link
          href={hrefWith(path, sp, { inStock: inStock ? null : "1" })}
          aria-current={inStock ? "true" : undefined}
          className={ROW}
          scroll={false}
        >
          <span
            aria-hidden
            className={cn(
              "grid size-5 place-items-center rounded-(--radius) border",
              inStock
                ? "border-accent bg-accent text-accent-foreground"
                : "border-(--field-border)"
            )}
          >
            {inStock && <CheckIcon className="size-3.5" />}
          </span>
          {tx.jaegoIteumman}
        </Link>
      </section>
    </div>
  )
}
