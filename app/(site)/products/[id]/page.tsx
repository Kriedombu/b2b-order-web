// U03 상품 상세 — 구조는 운영 사이트 빈도(docs/레이아웃-근거.md): 브레드크럼 4/6 · 그림 왼쪽 · 정보와 행동 오른쪽 6/6 ·
// 가격 + 묶음 6/6 · 수량 5/6 · 큰 담기 단추 6/6(장바구니 + 견적 — R24) · 품번 · 정보 표 · 관련 상품 4/6 · 좁은 폭은 쌓기 5/5
// 아래 정보는 구역을 쌓고 맨 위에 바로가기(탭 아님 — 자바스크립트 없이도 모두 보임 · 사용자 결정 2026-10-24)
// 없는 상품은 404 화면, 거래처에 열리지 않은 상품은 안내 화면(이유 + 문의 · 전체 상품 — A4 · 사용자 결정 2026-10-24)
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Alert } from "@heroui/react"
import { StatusBadge } from "@/components/kit/status-badge"
import { MARK_TONES, STOCK_TONES } from "@/components/order/status-tones"

import { PageCrumbs } from "@/components/kit/page-crumbs"
import { DetailBuy } from "@/components/product/detail-buy"
import {
  STOCK_LABEL,
  type Viewer,
  num,
  packLabel,
} from "@/components/product/format"
import {
  PriceLine,
  PriceNotice,
  ProductCard,
} from "@/components/product/product-card"
import { ProductGallery } from "@/components/product/product-gallery"
import { DETAIL_STATES } from "@/components/products/states"
import { reviewState } from "@/components/review/mode"
import {
  EmptyBlock,
  ErrorBlock,
  LoadingCards,
} from "@/components/screen/states"
import { Container } from "@/components/site/container"
import {
  getMe,
  getProduct,
  getSettings,
  listCategories,
  listProducts,
} from "@/lib/api/server"
import { appProductsIdPage as tx, common as tc } from "@/lib/copy/ko"
import { ButtonLink } from "@/components/kit/button-link"
import { TextLink } from "@/components/kit/text-link"

export async function generateMetadata(
  props: PageProps<"/products/[id]">
): Promise<Metadata> {
  const r = await getProduct((await props.params).id)
  return { title: r.ok ? r.data.name : tc.sangpum }
}

export default async function Page(props: PageProps<"/products/[id]">) {
  const [{ id }, sp] = await Promise.all([props.params, props.searchParams])
  const state = reviewState(DETAIL_STATES, sp.state)
  if (state === "loading")
    return (
      <Container className="py-6 md:py-8">
        <LoadingCards count={2} label={tx.sangpumeulBulreooneun} />
      </Container>
    )
  if (state === "error")
    return (
      <Container className="py-6 md:py-8">
        <ErrorBlock
          title={tx.sangpumeulBulreooji}
          text={tc.jamsiDwiDasiSidohae}
          retryHref={`/products/${id}`}
        />
      </Container>
    )

  const [product, me, cats, settings] = await Promise.all([
    getProduct(id),
    getMe(),
    listCategories(),
    getSettings(),
  ])
  if (!product.ok) {
    if (product.problem.code === "PRODUCT_NOT_FOUND") notFound()
    return (
      <Container className="flex flex-col gap-6 py-6 md:py-8">
        <h1 className="text-2xl font-bold">{tx.sangpumeulBolSuEopseupnida}</h1>
        {product.problem.code === "PRODUCT_NOT_OFFERED" ? (
          <EmptyBlock
            title={product.problem.title}
            text={product.problem.detail ?? ""}
            action={{
              label: tx.iSangpumMunuihagi,
              href: `/my/inquiries/new?productId=${encodeURIComponent(id)}`,
            }}
          />
        ) : (
          <ErrorBlock
            title={tx.sangpumeulBulreooji}
            text={tc.jamsiDwiDasiSidohae2}
            retryHref={`/products/${id}`}
          />
        )}
        <TextLink href="/products">{tc.jeoncheSangpumBogi}</TextLink>
      </Container>
    )
  }
  // 검토 상태 blank — 재질 · 설명이 빈 상품(R02 · 검토 모드에서만)
  const p =
    state === "blank"
      ? { ...product.data, material: "", description: "" }
      : product.data
  const material = p.material.trim()
  const description = p.description.trim()
  const viewer: Viewer = !me.ok
    ? "guest"
    : me.data.status === "approved"
      ? "dealer"
      : "waiting"
  const category = cats.ok
    ? cats.data.find((c) => c.id === p.categoryId)
    : undefined
  const related = await listProducts({ category: p.categoryId, size: 5 })
  const others = related.ok
    ? related.data.items.filter((x) => x.id !== p.id).slice(0, 4)
    : []

  const facts = (
    [
      [tx.pumbeon, p.sku],
      [tx.gyugyeok, p.spec],
      [tx.jaejil, material],
      [tc.mukeum, packLabel(p)],
      [tx.choesoJumun, tx.mukeum(num(p.moq))],
      [tx.jumunDanwi, tx.mukeum(num(p.step))],
      [
        tc.banpum,
        !p.returnable
          ? tc.banpumBulgaPummok
          : settings.ok
            ? tx.ganeungChulgoilrobuteoIl(settings.data.returnPeriodDays)
            : tx.ganeung,
      ],
    ] as [string, string][]
  ).filter(([, v]) => v.trim()) // 빈 값은 줄째 뺀다(R02 — 빈 칸을 보이지 않는다)
  const sections = [
    ...(description ? [["detail-desc", tx.sangseSeolmyeong] as const] : []),
    ["detail-spec", tx.sangpumJeongbo],
    ["detail-ship", tx.baesongBanpum],
    ["detail-ask", tc.munui],
  ] as const

  return (
    <Container className="flex flex-col gap-8 py-6 md:py-8">
      <PageCrumbs
        items={[
          { title: tc.hom, href: "/" },
          ...(category
            ? [
                {
                  title: category.name,
                  href: `/products?category=${category.id}`,
                },
              ]
            : [{ title: tx.jeoncheSangpum, href: "/products" }]),
          { title: p.name },
        ]}
      />
      {/* 판매 중지(6차 고침 16) — 주소로 바로 들어와도 맞는 글(전: 「지난 주문 기록으로 보이는 화면입니다」 — 들어온 길을 가정했다) + 같은 카테고리 목록 링크(카테고리를 모르면 전체 상품) */}
      {p.discontinued && (
        <Alert status="warning" data-slot="discontinued">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{tx.hyeonjaePanmaehajiAnneun}</Alert.Title>
            <Alert.Description>{tx.gateunKategoriuiDareun}</Alert.Description>
            <TextLink
              href={
                category ? `/products?category=${category.id}` : "/products"
              }
              className="mt-1"
            >
              {category ? tx.sangpumBogi(category.name) : tc.jeoncheSangpumBogi}
            </TextLink>
          </Alert.Content>
        </Alert>
      )}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-10">
        <ProductGallery
          // 사진 목록 · 대표가 바뀌면 넘김을 다시 시작한다 — 뒤로 · 앞으로 뒤 다시 받은 화면이 새 순서의 첫 사진에서 열리게(이미지 W1-5 · W8 개선 처음-15)
          key={`${p.image?.key ?? ""}:${p.images.map((x) => x.key).join()}`}
          name={p.name}
          categoryId={p.categoryId}
          images={p.images}
          className="w-full md:sticky md:top-(--header-h) md:self-start"
        />
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1">
            <p className="text-sm text-muted tabular-nums">{p.sku}</p>
            <h1 className="text-2xl font-bold break-keep md:text-3xl">
              {p.name}
            </h1>
            <p className="text-sm text-muted">
              {[p.spec.trim(), material, packLabel(p)]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              status={STOCK_LABEL[p.stock]}
              tone={STOCK_TONES[p.stock]}
            />
            {p.isNew && (
              <StatusBadge status={tc.sinsangpum} tone={MARK_TONES.new} />
            )}
            {p.isPick && (
              <StatusBadge status={tx.chucheon} tone={MARK_TONES.pick} />
            )}
            {!p.returnable && (
              <StatusBadge
                status={tc.banpumBulga}
                tone={MARK_TONES.nonReturnable}
                data-mark="non-returnable"
              />
            )}
          </div>
          {viewer === "dealer" && p.price ? (
            <>
              <PriceLine price={p.price} pack={p.pack} size="lg" />
              <DetailBuy
                id={p.id}
                name={p.name}
                moq={p.moq}
                step={p.step}
                packPrice={p.price.packPrice}
                out={p.stock === "out"}
                discontinued={p.discontinued}
                canQuote={me.ok && me.data.permissions.quote}
              />
            </>
          ) : (
            <PriceNotice
              viewer={viewer === "guest" ? "guest" : "waiting"}
              next={`/products/${p.id}`}
            />
          )}
        </div>
      </div>

      <nav
        aria-label={tx.sangpumJeongboBarogagi}
        className="border-y border-separator"
      >
        <ul className="flex flex-wrap gap-x-6 gap-y-1 py-2 text-sm">
          {sections.map(([anchor, label]) => (
            <li key={anchor}>
              <a
                href={`#${anchor}`}
                className="inline-flex min-h-10 items-center hover:text-link"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {description && (
        <section aria-labelledby="detail-desc" className="flex flex-col gap-3">
          <h2 id="detail-desc" className="text-lg font-bold">
            {tx.sangseSeolmyeong}
          </h2>
          <p className="break-keep">{description}</p>
        </section>
      )}
      <section aria-labelledby="detail-spec" className="flex flex-col gap-3">
        <h2 id="detail-spec" className="text-lg font-bold">
          {tx.sangpumJeongbo}
        </h2>
        {/* 이름 칸은 가장 긴 이름 폭(auto — 6차 고침 ③: 10rem 고정이라 이름 글 끝 → 값이 108-136px. 회색 이름 칸 · 칸 안 여백 16px씩은 그대로) */}
        <dl className="grid grid-cols-1 overflow-hidden rounded-(--card-radius) border border-border sm:grid-cols-[auto_1fr]">
          {facts.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="bg-default px-4 py-2 text-sm text-muted">{k}</dt>
              <dd className="border-b border-separator px-4 py-2 text-sm last:border-b-0 sm:border-b">
                {v}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="detail-ship" className="flex flex-col gap-3">
        <h2 id="detail-ship" className="text-lg font-bold">
          {tx.baesongBanpum}
        </h2>
        <ul className="list-disc pl-5 text-sm break-keep">
          <li>{tx.baesongbineunBatji}</li>
          {settings.ok && (
            <>
              <li>
                {tx.mutongjangIpgeumeun}
                {settings.data.transferDeadlineDays}
                {tx.ilHuJajeong2400Kkaji}
              </li>
              <li>
                {p.returnable
                  ? tx.banpumeunChulgoilrobuteoIl(
                      settings.data.returnPeriodDays
                    )
                  : tx.iSangpumeunBanpumBulga}
              </li>
            </>
          )}
        </ul>
      </section>
      <section aria-labelledby="detail-ask" className="flex flex-col gap-3">
        <h2 id="detail-ask" className="text-lg font-bold">
          {tc.munui}
        </h2>
        <p className="text-sm text-muted">{tx.gyugyeokNapgiDaeryang}</p>
        {/* 글자 링크는 눌러지는 줄 몰랐다(W2 3회차 지적 — 견적서와 같은 단추 모양) */}
        <ButtonLink
          href={`/my/inquiries/new?productId=${encodeURIComponent(p.id)}`}
          data-slot="product-inquiry"
          tone="outline"
          size="sm"
          className="self-start"
        >
          {tx.iSangpumMunuihagi}
        </ButtonLink>
      </section>
      {others.length > 0 && (
        <section
          aria-labelledby="detail-related"
          className="flex flex-col gap-4"
        >
          <h2 id="detail-related" className="text-lg font-bold">
            {tx.gateunKategoriSangpum}
          </h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {others.map((x) => (
              <li key={x.id}>
                <ProductCard product={x} viewer={viewer} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Container>
  )
}
