// U01 홈 — 구역 · 근거는 components/home/home-sections.tsx 머리. 데이터는 모두 계약 조회(lib/api/server.ts)로
// 본 조회(분류 · 신상품 · 추천)가 실패하면 홈 전체를 오류 칸으로(다시 시도), 보조 조회(배너 · 내 거래 수 · 설정)는 그 구역만 빠지거나 오류 글
// 보는 사람: 손님 · 승인 전(대기 · 반려) · 거래처 — 내 정보(getMe)로 가른다(401이면 손님)
import { NoticeFold } from "@/components/home/notice-fold"
import { HOME_STATES } from "@/components/home/states"
import {
  Banners,
  CategoryTiles,
  HomeSkeleton,
  MyDeals,
  OrderNotice,
  ProductRow,
} from "@/components/home/home-sections"
import type { Viewer } from "@/components/product/format"
import { reviewState } from "@/components/review/mode"
import { ErrorBlock } from "@/components/screen/states"
import { Container } from "@/components/site/container"
import {
  getMe,
  getMySummary,
  getSettings,
  listBanners,
  listCategories,
  listNotices,
  listProducts,
} from "@/lib/api/server"
import { siteConfig } from "@/lib/site"
import { appPage as tx, common as tc } from "@/lib/copy/ko"

export default async function Page(props: PageProps<"/">) {
  const sp = await props.searchParams
  const state = reviewState(HOME_STATES, sp.state)
  // 탈퇴하고 돌아오면(?withdrawn=1) 맨 위에 한 줄(U26)
  const withdrawn = sp.withdrawn === "1"
  // 검토 모드에서만 — 화면 오류를 일부러 내 500 화면(app/(site)/error.tsx)을 본다
  if (state === "crash") throw new Error(tx.geomtoyongHwamyeonOryu)
  if (state === "loading")
    return (
      <Shell withdrawn={withdrawn}>
        <HomeSkeleton />
      </Shell>
    )

  const [me, banners, categories, fresh, picks, settings, notices] =
    await Promise.all([
      getMe(),
      listBanners(),
      listCategories(),
      listProducts({ tab: "new", size: 5 }),
      listProducts({ tab: "pick", size: 5 }),
      getSettings(),
      // 공지 접기(1.11.0 바 ① — 접힌 띠에 게시일이 가장 늦은 공지 · 펼치면 첫 쪽 공지 · 보조 조회 — 실패하면 띠가 빠진다)
      listNotices({ page: 1, size: 5 }),
    ])
  const noticeItems = notices.ok ? notices.data.items : []
  const viewer: Viewer = !me.ok
    ? "guest"
    : me.data.status === "approved"
      ? "dealer"
      : "waiting"
  const summary =
    viewer !== "dealer"
      ? null
      : state === "aux-error"
        ? "error"
        : await getMySummary().then((r) => (r.ok ? r.data : "error"))

  if (state === "error" || !categories.ok || !fresh.ok || !picks.ok)
    return (
      <Shell withdrawn={withdrawn}>
        <ErrorBlock
          title={tx.homeulBulreooji}
          text={tc.jamsiDwiDasiSidohae}
          retryHref="/"
        />
      </Shell>
    )

  const bannerList = !banners.ok
    ? []
    : state === "banners-0"
      ? []
      : state === "banners-1"
        ? banners.data.slice(0, 1)
        : banners.data
  return (
    <Shell withdrawn={withdrawn}>
      <NoticeFold notices={noticeItems} />
      <Banners banners={bannerList} />
      <MyDeals viewer={viewer} me={me.ok ? me.data : null} summary={summary} />
      <CategoryTiles categories={categories.data} />
      <ProductRow
        id="home-new"
        title={tc.sinsangpum}
        tab="new"
        products={state === "empty-new" ? [] : fresh.data.items}
        viewer={viewer}
        eager
        empty={{
          title: tx.saeroDeuleoonSangpumi,
          text: tx.jeoncheSangpumeseoPilyohan,
        }}
      />
      <ProductRow
        id="home-pick"
        title={tx.chucheonSangpum}
        tab="pick"
        products={picks.data.items}
        viewer={viewer}
        empty={{
          title: tx.chucheonSangpumi,
          text: tx.jeoncheSangpumeseoPilyohan,
        }}
      />
      {settings.ok && <OrderNotice settings={settings.data} />}
    </Shell>
  )
}

function Shell({
  children,
  withdrawn,
}: {
  children: React.ReactNode
  withdrawn: boolean
}) {
  return (
    <Container className="flex flex-col gap-10 py-6 md:gap-12 md:py-8">
      <h1 className="sr-only">
        {siteConfig.name}
        {tx.georaecheoJumunHom}
      </h1>
      {withdrawn && (
        <p role="status" data-slot="withdrawn" className="text-sm text-muted">
          {tx.taltoehaetseupnida}
        </p>
      )}
      {children}
    </Container>
  )
}
