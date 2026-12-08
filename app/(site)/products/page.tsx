// U02 상품 목록 — 구조는 운영 사이트 빈도(docs/레이아웃-근거.md): 왼쪽 칸(분류 + 거르기 5/8) · 결과 수 6/8 · 정렬 5/8 ·
// 카드 격자 6/8 · 카드에 품번 · 묶음 · 단위 가격 · 수량 + 담기(원문 R20 · R23 요구). 모양은 시안 D3(넓은 폭 4열 · 좁은 폭 2열)
// 조건은 모두 주소(category · tab · q · inStock · sort · page) — 서버가 주소로 그린다. 정렬은 거래처만 가격순(손님 가격순 — 사용자 결정 2026-10-24)
// 거래처는 카드마다 수량 칸 + 아래 고정 막대로 한꺼번에 담기(A19 — components/product/cart-picker.tsx)
// 1.11.0 라: 검색 칸 고르기(field — 전체 · 품명 · 품번 · 규격) · 쪽 안 검색 칸은 입력할 때마다 거른다(components/products/product-search.tsx) —
//   지금 거르기의 상품이 첫 쪽(계약 상한 48)에 다 들어오면 그 목록(pool)을 넘겨 브라우저가 같은 비교로 바로 세고, 넘으면 서버 질의 + 디바운스
import type { Metadata } from "next"

import {
  ActiveFilters,
  type ActiveFilter,
} from "@/components/kit/active-filters"
import { FilterDrawer } from "@/components/kit/filter-drawer"
import {
  type QueryRecord,
  keepFor,
  one,
  pageCountOf,
  pageOf,
} from "@/components/kit/list-query"
import { SortSelect } from "@/components/kit/list-filters"
import { PageLinks } from "@/components/kit/page-links"
import { QtyPicker } from "@/components/product/cart-picker"
import type { Viewer } from "@/components/product/format"
import { ProductCard } from "@/components/product/product-card"
import { FilterPanel } from "@/components/products/filter-panel"
import {
  ProductSearch,
  type PoolItem,
} from "@/components/products/product-search"
import { PRODUCT_FIELD_OPTIONS } from "@/components/products/search-fields"
import { PRODUCTS_STATES } from "@/components/products/states"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import type {
  Category,
  ProductQuery,
  ProductSearchField,
  ProductSort,
} from "@/lib/api/types"
import { PRODUCT_SEARCH_FIELDS } from "@/lib/search"
import { getMe, listCategories, listProducts } from "@/lib/api/server"
import { appProductsPage as tx, common as tc } from "@/lib/copy/ko"

const PATH = "/products"
const SIZE = 12
/** 브라우저 거르기를 볼 첫 쪽 크기 — 계약 listProducts size 상한 */
const POOL_SIZE = 48
const SORTS: { value: ProductSort; label: string; dealer?: true }[] = [
  { value: "recommended", label: tx.chucheonsun },
  { value: "new", label: tx.sinsangpumsun },
  { value: "price_asc", label: tx.gagyeokNateunSun, dealer: true },
  { value: "price_desc", label: tx.gagyeokNopeunSun, dealer: true },
  { value: "sku", label: tx.pumbeonsun },
]
const TAB_LABEL = { new: tc.sinsangpum, pick: tx.chucheonSangpum } as const

/** 검색 빈 결과의 안내(W8 개선 처음-03 — 검색은 품명 · 품번 · 규격에 그 글자가 든 것을 찾는다: 빈칸 · 하이픈 · 가운뎃점 · 밑줄은
 *  빼고도 맞추고(1.10.0 후속 — 백엔드 src/search.ts) 비슷한 말은 맞추지 않는다).
 *  6차 고침 ②(2026-11-14): 「품번은 하이픈까지 넣어 검색해 주세요」 줄과 품번 꼴 다시 검색 링크를 뺐다 — 이제 하이픈 없이도 찾는다 */
function SearchHint() {
  return (
    <ul data-slot="search-hint" className="list-disc pl-5 text-sm">
      <li>{tx.sangpumIreumeSseuinMalro}</li>
    </ul>
  )
}

/** 주소 → 조회 조건(틀린 값은 버린다 — 400 대신 그 조건 없이) */
function queryOf(sp: QueryRecord) {
  const tab = one(sp.tab)
  const sort = one(sp.sort)
  const field = one(sp.field)
  return {
    category: one(sp.category),
    tab: tab === "new" || tab === "pick" ? (tab as "new" | "pick") : undefined,
    q: one(sp.q)?.slice(0, 50),
    field: PRODUCT_SEARCH_FIELDS.includes(field as ProductSearchField)
      ? (field as ProductSearchField)
      : "all",
    inStock: one(sp.inStock) === "1",
    sort: SORTS.some((s) => s.value === sort)
      ? (sort as ProductSort)
      : undefined,
    page: pageOf(sp),
  }
}

function titleOf(q: ReturnType<typeof queryOf>, categories: Category[]) {
  if (q.q) return tx.geomsaekGyeolgwa(q.q)
  const cat = categories.find((c) => c.id === q.category)
  if (cat) return cat.name
  if (q.tab) return TAB_LABEL[q.tab]
  return tx.jeoncheSangpum
}

export async function generateMetadata(
  props: PageProps<"/products">
): Promise<Metadata> {
  const q = queryOf(await props.searchParams)
  const cats = await listCategories()
  return { title: titleOf(q, cats.ok ? cats.data : []) }
}

export default async function Page(props: PageProps<"/products">) {
  const sp = (await props.searchParams) as QueryRecord
  const state = reviewState(PRODUCTS_STATES, sp.state)
  const q = queryOf(sp)
  const [me, cats] = await Promise.all([getMe(), listCategories()])
  const viewer: Viewer = !me.ok
    ? "guest"
    : me.data.status === "approved"
      ? "dealer"
      : "waiting"
  const categories = cats.ok ? cats.data : []
  const title = titleOf(q, categories)
  const unknownCategory =
    q.category !== undefined && !categories.some((c) => c.id === q.category)

  // 끝 쪽보다 큰 쪽 번호는 끝 쪽으로(응답의 쪽 크기로 센다 — pageCountOf)
  const query: ProductQuery = {
    category: unknownCategory ? undefined : q.category,
    tab: q.tab,
    q: q.q,
    field: q.q && q.field !== "all" ? q.field : undefined,
    inStock: q.inStock || undefined,
    sort: q.sort,
    page: q.page,
    size: SIZE,
  }
  let list =
    state === "loading" || unknownCategory ? null : await listProducts(query)
  if (list?.ok && !list.data.items.length && list.data.total > 0)
    list = await listProducts({ ...query, page: pageCountOf(list.data) })
  // 쪽 안 검색의 브라우저 거르기 — 검색어 없이 지금 거르기의 첫 쪽(48)에 다 들어오면 그 목록(검토 쪽 크기 상한이 걸리면 size가 작아져 서버 길로)
  const poolList =
    state === "loading" || unknownCategory
      ? null
      : await listProducts({
          ...query,
          q: undefined,
          field: undefined,
          page: 1,
          size: POOL_SIZE,
        })
  const pool: PoolItem[] | null =
    poolList?.ok && poolList.data.total <= poolList.data.size
      ? poolList.data.items.map(({ id, name, sku, spec }) => ({
          id,
          name,
          sku,
          spec,
        }))
      : null
  const fieldLabel = PRODUCT_FIELD_OPTIONS.find(
    (f) => f.value === q.field
  )?.label

  const active: ActiveFilter[] = [
    ...(q.q
      ? [
          {
            key: "q",
            label:
              q.field !== "all"
                ? tx.geomsaekeoKan(q.q, fieldLabel)
                : tx.geomsaekeo(q.q),
          },
        ]
      : []),
    ...(q.category && !unknownCategory
      ? [
          {
            key: "category",
            label: tx.kategori(
              categories.find((c) => c.id === q.category)?.name
            ),
          },
        ]
      : []),
    ...(q.tab ? [{ key: "tab", label: TAB_LABEL[q.tab] }] : []),
    ...(q.inStock ? [{ key: "inStock", label: tx.jaegoIteumman }] : []),
  ]
  const sorts = SORTS.filter((s) => !s.dealer || viewer === "dealer")
  const panel = (prefix: string) => (
    <FilterPanel
      path={PATH}
      sp={sp}
      categories={categories}
      category={q.category}
      inStock={q.inStock}
      idPrefix={prefix}
    />
  )

  const items = state === "empty" || !list?.ok ? [] : list.data.items
  const total = state === "empty" || !list?.ok ? 0 : list.data.total
  const page = list?.ok ? list.data.page : 1
  const size = list?.ok ? list.data.size : SIZE
  const from = total ? (page - 1) * size + 1 : 0
  const to = Math.min(total, page * size)

  let body: React.ReactNode
  if (state === "loading")
    body = (
      <LoadingCards
        count={8}
        label={tx.sangpumMokrokeul}
        className="lg:grid-cols-4"
      />
    )
  else if (state === "error" || (list && !list.ok))
    body = (
      <ErrorBlock
        title={tx.sangpumMokrokeulBulreooji}
        text={tc.jamsiDwiDasiSidohae}
        retryHref={PATH}
      />
    )
  else if (unknownCategory)
    body = (
      <EmptyBlock
        title={tx.eopneunKategoriipnida}
        text={tx.jusogaBakkwieotgeonaI}
        action={{ label: tc.jeoncheSangpumBogi, href: PATH }}
      />
    )
  else if (!items.length)
    body = q.q ? (
      <EmptyBlock
        title={tx.eMatneunSangpumi(q.q)}
        text={tx.pummyeongPumbeon}
        action={{ label: tc.jeoncheSangpumBogi, href: PATH }}
      >
        <SearchHint />
      </EmptyBlock>
    ) : (
      <EmptyBlock
        title={tx.jogeoneMatneunSangpumi}
        text={tx.pilteoreulHaejehageona}
        action={{ label: tc.jeoncheSangpumBogi, href: PATH }}
      />
    )
  else {
    const grid = (
      <ul
        // 조건이 바뀌면 격자를 새로 그린다 — 두 목록에 같이 있는 카드(같은 key)가 자리를 옮기면 레이아웃 이동으로 잡혔다(CLS N04)
        key={JSON.stringify(query)}
        data-slot="product-grid"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4"
      >
        {items.map((p, i) => (
          <li key={p.id}>
            <ProductCard
              product={p}
              viewer={viewer}
              // 첫 줄(넓은 폭 4칸)만 사진을 바로 받는다
              eager={i < 4}
              // 좁은 폭 첫 줄(2칸)이 LCP 후보 — 그림을 head에서 먼저 받는다
              priority={i < 2}
              action={
                viewer === "dealer" ? (
                  <QtyPicker
                    id={p.id}
                    name={p.name}
                    moq={p.moq}
                    step={p.step}
                    out={p.stock === "out"}
                    packPrice={p.price?.packPrice ?? null}
                  />
                ) : undefined
              }
            />
          </li>
        ))}
      </ul>
    )
    body = (
      <div className="flex flex-col gap-6">
        {/* 담기 막대는 (site) 레이아웃이 둔다(PickBar — 2차 검토 7) */}
        {grid}
        <PageLinks
          path={PATH}
          sp={sp}
          page={page}
          pageCount={pageCountOf({ total, size })}
          summary={tx.gaeJung(total, from, to)}
        />
      </div>
    )
  }

  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <h1 className="text-2xl font-bold break-keep md:text-3xl">{title}</h1>
      <ProductSearch
        action={PATH}
        q={q.q}
        field={q.field}
        keep={keepFor(sp, "q")}
        pool={pool}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[13rem_1fr] lg:gap-8">
        <aside aria-label={tx.pilteo} className="hidden lg:block">
          {panel("side")}
        </aside>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted" data-slot="result-count">
              {state === "loading" ? tc.bulreooneunJung : tx.gae(total)}
            </p>
            <div className="ml-auto flex max-w-full min-w-0 items-center gap-2">
              <div className="lg:hidden">
                <FilterDrawer
                  count={active.length}
                  resultLabel={tx.gaeBogi(total)}
                  defaultOpen={state === "filters"}
                >
                  {panel("drawer")}
                </FilterDrawer>
              </div>
              <SortSelect
                options={sorts}
                defaultValue="recommended"
                className="min-w-0"
              />
            </div>
          </div>
          {/* 걸린 조건 줄 자리는 늘 한 줄 둔다 — 조건을 걸고 풀 때 아래 격자가 48px(줄이 생김) · 40px(두 줄 ↔ 한 줄) 밀려
              CLS 0.682(N04 · 좁은 폭 서랍)였다. 넘치면 줄바꿈 대신 옆으로 밀어 본다 */}
          <div data-slot="active-filters-row" className="min-h-8 min-w-0">
            <ActiveFilters
              path={PATH}
              sp={sp}
              items={active}
              className="flex-nowrap overflow-x-auto"
              classNames={{
                label: "shrink-0 whitespace-nowrap",
                list: "flex-nowrap",
                chip: "whitespace-nowrap",
                clear: "shrink-0 whitespace-nowrap",
              }}
            />
          </div>
          {body}
        </div>
      </div>
    </Container>
  )
}
