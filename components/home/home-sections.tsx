// U01 홈 구역 — 순서는 운영 사이트 15곳 빈도(docs/레이아웃-근거.md) + 시안 D3 판정(2026-10-23):
// 낮은 배너 띠(14/15 · 꽉 찬 첫 화면 0/15) → 내 거래(로그인 뒤 — 근거 없음 · 해석) → 분류 타일(10/15) → 신상품 · 추천 줄(11/15) → 주문 안내 띠(9/15)
// 모양은 시안 D3: 큰 배너 하나(진녹색 --hero) + 작은 배너 둘(회색 --panel) · 흰 카드 · 연두 강조. 값은 모두 계약 응답에서(화면에 숫자를 박지 않는다)
import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"
import { Skeleton } from "@heroui/react"

import { QtyPicker } from "@/components/product/cart-picker"
import { CategoryIcon } from "@/components/product/category-icon"
import type { Viewer } from "@/components/product/format"
import { ProductCard } from "@/components/product/product-card"
import { EmptyBlock, LoadingCards } from "@/components/screen/states"
import type {
  Banner,
  Category,
  Me,
  MySummary,
  ProductSummary,
  Settings,
} from "@/lib/api/types"
import { cn } from "@/lib/utils"
import { componentsHomeHomeSections as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

const CARD = "rounded-(--card-radius) border border-border bg-surface"

function SectionHead({
  title,
  id,
  more,
}: {
  title: string
  id: string
  more?: { href: string; label: string }
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <h2 id={id} className="text-lg font-bold md:text-xl">
        {title}
      </h2>
      {more && (
        <TextLink
          href={more.href}
          className="inline-flex min-h-10 items-center gap-1"
        >
          {more.label}
          <ArrowRightIcon aria-hidden className="size-4" />
        </TextLink>
      )}
    </div>
  )
}

/** ⓪ 공지 띠는 components/home/notice-fold.tsx(1.11.0 바 ① — 접기 · 최신 공지) */

/** ① 낮은 배너 띠 — 없으면 구역째 빠지고, 하나면 넓게, 여럿이면 큰 하나 + 작은 둘(넓은 폭 · 그 밖은 버림) */
export function Banners({ banners }: { banners: Banner[] }) {
  if (!banners.length) return null
  const [first, ...rest] = banners
  return (
    <section
      aria-label={tx.baeneo}
      className={cn("grid gap-3", rest.length && "md:grid-cols-3")}
    >
      <Link
        href={first.href}
        className="flex min-h-36 flex-col justify-end gap-1 rounded-(--card-radius) bg-(--hero) p-5 text-(--hero-foreground) md:col-span-2 md:min-h-44"
      >
        {first.sub && (
          <span className="text-sm text-(--hero-muted)">{first.sub}</span>
        )}
        <span className="text-xl font-bold break-keep md:text-2xl">
          {first.title}
        </span>
      </Link>
      {rest.length > 0 && (
        <div className="grid gap-3">
          {rest.slice(0, 2).map((b) => (
            <Link
              key={b.id}
              href={b.href}
              className="flex min-h-16 flex-col justify-center gap-0.5 rounded-(--card-radius) bg-(--panel) px-5 py-3"
            >
              <span className="font-semibold break-keep">{b.title}</span>
              {b.sub && <span className="text-sm text-muted">{b.sub}</span>}
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

const DEALS: { key: keyof MySummary; label: string; href: string }[] = [
  {
    key: "quotesInProgress",
    label: tx.jinhaengJungGyeonjeok,
    href: "/my/quotes",
  },
  {
    key: "awaitingPayment",
    label: tx.ipgeumGyeoljeDaegi, // 무통장 · 카드를 함께 센다(판단 가)
    href: "/my/orders?status=awaiting_payment",
  },
  // 출고된 주문(shipped)을 센다 — 주문 상태 이름과 같은 말(판단 나 · 2026-11-10 · 링크는 배송 현황 그대로)
  { key: "shipping", label: tx.chulgoWanryo, href: "/my/shipping" },
  { key: "cartLines", label: tc.jangbaguni, href: "/cart" },
]

/** ② 내 거래 — 거래처: 수 넷(눌러서 그 화면으로) / 승인 대기 · 반려: 가입 상태 / 손님: 가입 · 로그인 안내.
 *  수 조회만 실패하면 이 칸만 오류 글(본 조회와 따로 — 홈 전체를 오류로 만들지 않는다) */
export function MyDeals({
  viewer,
  me,
  summary,
}: {
  viewer: Viewer
  me: Me | null
  summary: MySummary | "error" | null
}) {
  if (viewer === "guest")
    return (
      <section
        aria-label={tx.georaecheoGaipAnnae}
        className={cn(
          "flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between",
          CARD
        )}
      >
        <p>
          <strong className="block">{tx.georaecheoroGaiphamyeon}</strong>
          <span className="text-sm text-muted">
            {tx.saeopjadeungrokjeungeul}
          </span>
        </p>
        <div className="flex gap-2">
          <Link
            href="/login"
            className="inline-flex h-11 items-center rounded-(--radius) border border-border px-4 text-sm font-medium"
          >
            {tc.rogeuin}
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-11 items-center rounded-(--radius) bg-(--action) px-4 text-sm font-semibold text-(--action-foreground) hover:bg-(--action-hover)"
          >
            {tc.georaecheoGaip}
          </Link>
        </div>
      </section>
    )
  if (viewer === "waiting") {
    const rejected = me?.status === "rejected"
    return (
      <section
        aria-label={tc.gaipSangtae}
        className={cn(
          "flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between",
          CARD
        )}
      >
        <p>
          <strong className="block">
            {rejected
              ? tx.gaipiBanryeodoeeotseupnida
              : tx.gaipSincheongeulHwakinhago}
          </strong>
          <span className="text-sm text-muted">
            {rejected
              ? tx.banryeoSayureulHwakinhago
              : tx.seungindoemyeonGeoraecheo}
          </span>
        </p>
        <Link
          href="/my/status"
          className="inline-flex h-11 items-center self-start rounded-(--radius) border border-border px-4 text-sm font-medium md:self-auto"
        >
          {tc.gaipSangtaeBogi}
        </Link>
      </section>
    )
  }
  return (
    <section aria-labelledby="my-deals" className="flex flex-col gap-3">
      <h2 id="my-deals" className="text-sm text-muted">
        {me?.company.name}
        {me?.grade && ` · ${me.grade}`}
        {tx.georaeHyeonhwang}
      </h2>
      {summary === "error" || !summary ? (
        <p
          data-slot="deals-error"
          className={cn("p-4 text-sm text-muted", CARD)}
        >
          {tx.georaeHyeonhwangeul}{" "}
          <TextLink href="/">{tx.saerogochim}</TextLink>
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {DEALS.map((d) => (
            <li key={d.key}>
              <Link
                href={d.href}
                data-deal={d.key}
                className={cn(
                  "flex min-h-16 items-center justify-between gap-2 px-4 hover:border-accent",
                  CARD
                )}
              >
                <span className="text-sm">{d.label}</span>
                <span className="text-xl font-bold tabular-nums">
                  {summary[d.key]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** ③ 분류 타일 — 보이는 상품이 0개인 분류는 숨긴다(거래처에 열리지 않은 분류 — 사용자 결정 2026-10-24) */
export function CategoryTiles({ categories }: { categories: Category[] }) {
  const shown = categories.filter((c) => c.count > 0)
  if (!shown.length) return null
  return (
    <section aria-labelledby="home-categories" className="flex flex-col gap-4">
      <SectionHead title={tx.kategori} id="home-categories" />
      <ul className="grid grid-cols-4 gap-2 md:grid-cols-8">
        {shown.map((c) => (
          <li key={c.id}>
            <Link
              href={`/products?category=${c.id}`}
              data-category={c.id}
              className={cn(
                "flex h-full min-h-24 flex-col items-center justify-center gap-1.5 px-1 py-3 text-center text-xs hover:border-accent",
                CARD
              )}
            >
              <CategoryIcon icon={c.icon} className="size-6 text-accent" />
              {/* 이름은 한 줄 + 말줄임(4차 검토 2 — 줄바꿈되면 그 칸만 길어졌다) · 잘린 이름은 hover에 전체(title) · 화면 읽기는 글 그대로 전체 */}
              <span
                data-slot="category-name"
                title={c.name}
                className="w-full truncate"
              >
                {c.name}
              </span>
              <span className="text-muted tabular-nums">
                {c.count}
                {tc.gae}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** ④ ⑤ 상품 줄 — 넓이마다 2 · 3 · 5개(나머지는 「모두 보기」로) */
export function ProductRow({
  id,
  title,
  tab,
  products,
  viewer,
  empty,
  eager = false,
}: {
  id: string
  title: string
  tab: "new" | "pick"
  products: ProductSummary[]
  viewer: Viewer
  empty: { title: string; text: string }
  /** 홈의 첫 상품 줄 — 사진을 바로 받는다 */
  eager?: boolean
}) {
  const more = `/products?tab=${tab}`
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <SectionHead
        id={id}
        title={title}
        more={{ href: more, label: tx.moduBogi(title) }}
      />
      {products.length ? (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {products.slice(0, 5).map((p, i) => (
            <li
              key={p.id}
              className={cn(
                i >= 2 && "hidden md:block",
                i >= 3 && "md:hidden lg:block"
              )}
            >
              <ProductCard
                product={p}
                viewer={viewer}
                eager={eager}
                // 거래처는 목록처럼 수량 칸 — 넣으면 담기 막대(W8 개선 N-01 · 막대는 홈에서도 보인다 — 2차 검토 7)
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
      ) : (
        <EmptyBlock
          title={empty.title}
          text={empty.text}
          action={{ label: tc.jeoncheSangpumBogi, href: "/products" }}
        />
      )}
    </section>
  )
}

/** ⑥ 주문 안내 띠 — 숫자는 운영 설정값(M13). 입금 기한 A10 · A40 · 부가세 A26 · 반품 A32(출고일부터 — 사용자 승인 2026-10-23) */
export function OrderNotice({ settings }: { settings: Settings }) {
  const rows = [
    [
      tc.mutongjangIpgeum,
      tx.jumunilrobuteoIlHuJajeong(settings.transferDeadlineDays),
    ],
    [tx.gagyeok, tx.mokrokSangseGagyeokeun(Math.round(settings.vatRate * 100))],
    [tc.banpum, tx.chulgoilrobuteoIlInaee(settings.returnPeriodDays)],
  ]
  return (
    <section
      aria-label={tx.jumunAnnae}
      className={cn(
        "grid grid-cols-1 divide-y divide-separator overflow-hidden md:grid-cols-3 md:divide-x md:divide-y-0",
        CARD
      )}
    >
      {rows.map(([t, d]) => (
        <div key={t} className="flex flex-col gap-1 p-5">
          <strong className="text-sm">{t}</strong>
          <span className="text-sm break-keep text-muted">{d}</span>
        </div>
      ))}
    </section>
  )
}

/** 불러오는 중 — 배너 · 분류 · 상품 줄의 자리(검토 상태 ?state=loading) */
export function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-10 md:gap-12">
      <div aria-hidden className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Skeleton className="min-h-36 rounded-(--card-radius) md:col-span-2 md:min-h-44" />
        <Skeleton className="hidden rounded-(--card-radius) md:block" />
      </div>
      <div aria-hidden className="grid grid-cols-4 gap-2 md:grid-cols-8">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="min-h-24 rounded-(--card-radius)" />
        ))}
      </div>
      <LoadingCards label={tx.homeulBulreooneun} />
    </div>
  )
}
