import { NotFoundBody } from "@/components/site/not-found-body"

// 사이트 화면의 notFound()(없는 상품 · 주문 · 견적 …) — 사이트 레이아웃(PresetShell)이 이미 셸을 그리므로 본문만.
// 이것이 없으면 Next가 가장 가까운 경계로 루트 app/not-found.tsx(셸을 스스로 그림)를 써서 머리글 · 메뉴 줄 · main이 둘이 됐다(W6 재검토 WR-07)
export default function SiteNotFound() {
  return <NotFoundBody />
}
