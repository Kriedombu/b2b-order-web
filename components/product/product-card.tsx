// 상품 카드 — 홈 상품 줄 · 목록(단위 4)이 같이 쓴다. 모양은 시안 D3 판정(흰 카드 · 회색 그림 칸 · 연두 강조)
// 카드 = 링크 구역(사진 + 품목 정보 — 품번 · 이름 · 규격 · 재고 표시 · 남는 높이까지) + 가격 · 수량 줄(링크 밖) — 5차 검토 · 2026-11-09
// - 링크 구역은 진짜 <a> 하나(새 탭 · 가운데 단추 — 브라우저 점검 4) · 화면 읽기 이름은 상품 이름(aria-label — 품번 · 규격까지 읽지 않게)
// - hover면 이름 밑줄 · 키보드 초점 테두리가 구역을 감싼다
// - 가격 · 수량 줄은 링크 밖이고 링크 구역과 사이에 여백(손가락이 빗나가도 링크에 닿지 않게). 4차 검토 1 — 전에는 제목 링크의 ::after가
//   카드 전체를 덮었다(수량 단추 근처를 누르면 상세로 감). 수량 줄 터치의 초점 스크롤 막기는 cart-picker.tsx QtyPicker
// 가격: 거래처는 묶음 공급가 + 낱개 단가(A26 · 근거는 싣지 않는다 — 계약 Price) / 승인 전 · 손님은 가격 대신 안내(A1 · A2)
import Link from "next/link"
import { StatusBadge } from "@/components/kit/status-badge"
import { STOCK_TONES } from "@/components/order/status-tones"

import type { ProductImage, ProductSummary } from "@/lib/api/types"
import { cn } from "@/lib/utils"

import { STOCK_LABEL, type Viewer, packLabel, won } from "./format"
import { ProductPhoto } from "./product-photo"
import { componentsProductProductCard as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

/** 그림 칸 — 정사각 틀 그대로 · 사진은 object-contain(계약 1.4.0 — 카드 · 줄은 대표 small · alt ""). 사진이 없거나 못 불러오면 분류 아이콘(장식) */
export function ProductThumb({
  categoryId,
  image = null,
  size = "small",
  alt = "",
  eager,
  priority,
  className,
}: {
  categoryId: string
  image?: ProductImage | null
  size?: "small" | "large"
  /** ""면 틀이 장식(aria-hidden) — 바로 옆에 상품 이름이 있는 카드 · 줄 */
  alt?: string
  eager?: boolean
  /** LCP 후보 그림 — ProductPhoto priority */
  priority?: boolean
  className?: string
}) {
  return (
    <div
      aria-hidden={alt ? undefined : true}
      data-slot="product-thumb"
      className={cn(
        "flex aspect-square items-center justify-center overflow-hidden rounded-(--radius) bg-default text-muted",
        className
      )}
    >
      <ProductPhoto
        image={image}
        size={size}
        categoryId={categoryId}
        alt={alt}
        eager={eager}
        priority={priority}
      />
    </div>
  )
}

/** 거래처 가격 — 묶음 공급가(부가세 별도) + 낱개 단가(낱개 이름으로 — 「장당」 · 「롤당」). 묶음에 하나뿐이면 낱개 단가는 묶음 가격과 같아 뺀다.
 *  맨 앞 이름표 「우리 회사 가격」(W8 개선 처음-16 · W7 질문 Q48 권고 답 「필요」 — 승인 전 「거래처 가격이 보입니다」 자리가
 *  승인 뒤에는 말이 없어, 이 값이 이 거래처에 정해진 가격인지 표준가인지 몰랐다. 요구 50 「해당 거래처에게만 보이는 가격 노출」) */
export function PriceLine({
  price,
  pack,
  size = "md",
}: {
  price: NonNullable<ProductSummary["price"]>
  pack: ProductSummary["pack"]
  size?: "md" | "lg"
}) {
  return (
    <p data-slot="price" className="flex flex-wrap items-baseline gap-x-2">
      <span
        data-slot="price-label"
        className={cn(
          "w-full font-semibold text-accent-soft-foreground",
          size === "lg" ? "text-sm" : "text-xs"
        )}
      >
        {tx.uriHoesaGagyeok}
      </span>
      <span
        className={cn(
          "font-bold tabular-nums",
          size === "lg" ? "text-3xl" : "text-base"
        )}
      >
        {won(price.packPrice)}
      </span>
      <span className="text-xs text-muted">
        {tx.mukeum}
        {pack.per > 1 && tx.dang(pack.unit, won(price.unitPrice))}{" "}
        {tx.bugaseByeoldo}
      </span>
    </p>
  )
}

/** 가격 자리 안내 — 손님은 로그인 · 승인 전은 가입 상태(A1 · A2) */
export function PriceNotice({
  viewer,
  next,
}: {
  viewer: Exclude<Viewer, "dealer">
  /** 로그인 뒤 돌아올 주소(손님 — 그 상품 · F가-01 · 02) */
  next: string
}) {
  // 손님: 로그인(돌아올 주소) · 거래처 가입 두 링크(W8 개선 F가-01 · 02 — 전에는 next 없는 로그인 하나)
  if (viewer === "guest")
    return (
      <p data-slot="price-notice" className="text-sm text-muted">
        <TextLink href={`/login?next=${encodeURIComponent(next)}`}>
          {tc.rogeuin}
        </TextLink>
        {tx.hamyeonGeoraecheoGagyeoki}{" "}
        <TextLink href="/signup">{tc.georaecheoGaip}</TextLink>
      </p>
    )
  return (
    <p data-slot="price-notice" className="text-sm text-muted">
      <TextLink href="/my/status">{tx.gaipSeungin}</TextLink>{" "}
      {tx.dwiGeoraecheoGagyeoki}
    </p>
  )
}

export function ProductCard({
  product,
  viewer,
  action,
  eager,
  priority,
  className,
}: {
  product: ProductSummary
  viewer: Viewer
  /** 첫 줄 카드 — 사진을 바로 받는다(나머지는 내려야) */
  eager?: boolean
  /** 첫 화면 가장 큰 그림 후보(목록 좁은 폭 첫 줄) — preload + fetchpriority=high */
  priority?: boolean
  /** 가격 아래 행동(목록의 수량 칸 — 단위 4) — 상세 링크 밖 */
  action?: React.ReactNode
  className?: string
}) {
  return (
    <article
      data-slot="product-card"
      className={cn(
        "flex h-full flex-col gap-3 rounded-(--card-radius) border border-border bg-surface p-3",
        className
      )}
    >
      <Link
        href={`/products/${product.id}`}
        aria-label={product.name}
        data-slot="product-link"
        className="group flex flex-1 flex-col gap-3 rounded-(--radius) outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus"
      >
        <ProductThumb
          categoryId={product.categoryId}
          image={product.image}
          eager={eager}
          priority={priority}
          className="w-full"
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="text-xs text-muted tabular-nums">{product.sku}</p>
          <h3 className="line-clamp-2 text-sm leading-snug font-medium break-keep underline-offset-4 group-hover:underline">
            {product.name}
          </h3>
          <p className="text-xs text-muted">
            {product.spec} · {packLabel(product)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              status={STOCK_LABEL[product.stock]}
              tone={STOCK_TONES[product.stock]}
            />
            {product.isNew && (
              <span className="text-xs font-medium text-accent-soft-foreground">
                {tc.sinsangpum}
              </span>
            )}
            {product.isPick && (
              <span className="text-xs font-medium text-accent-soft-foreground">
                {tx.chucheon}
              </span>
            )}
            {/* W8 개선 단골-05 — 반품 불가 상품(A42)을 담기 전에 */}
            {!product.returnable && (
              <span
                data-mark="non-returnable"
                className="text-xs font-medium text-danger-soft-foreground"
              >
                {tc.banpumBulga}
              </span>
            )}
          </div>
        </div>
      </Link>
      {/* 링크 밖 — 링크 구역과 사이 여백(gap 12 + pt 8) */}
      <div data-slot="product-buy" className="flex flex-col gap-2 pt-2">
        {viewer === "dealer" && product.price ? (
          <PriceLine price={product.price} pack={product.pack} />
        ) : (
          <PriceNotice
            viewer={viewer === "guest" ? "guest" : "waiting"}
            next={`/products/${product.id}`}
          />
        )}
        {action}
      </div>
    </article>
  )
}
