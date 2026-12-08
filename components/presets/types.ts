// 프리셋 변형이 받는 값 — 도메인이 없다 (backlog 30 · B39 · backlog 31 · B38)
// 셸(머리글 · 바닥글)은 ShellSite. 화면 넷의 모델(HomeModel · ListModel · DetailModel · MeModel)은 이 레포에서 지웠다 — 화면은 페이지(app/(site))가 계약 타입으로 그린다(W1 단위 1)
import type { NavItem } from "@/lib/site"

export type ShellSite = {
  /** 로고 글자 */
  name: string
  /** 로고가 가는 곳 */
  home: string
  nav: NavItem[]
  /** 머리글 검색(GET 폼) — 없으면 머리글에서 빠진다 */
  search?: { action: string; label: string; placeholder: string }
  /** 주요 행동 단추 — 계정(account)이 없을 때 그 자리에 */
  cta?: { label: string; href: string }
  /** 계정 — 로그인했으면 「○○ 님」, 아니면 「로그인」. initial이 있으면 동그란 머리글자(앱형 머리글) */
  account?: {
    label: string
    href: string
    initial?: string
    items?: NavItem[]
    /** 제목 옆 상태 표시 — 있을 때만 그린다(승인 전 계정) */
    status?: { label: string; color: "warning" | "danger" }
  }
  /** 보조 줄(머리글 위 얇은 줄) — 안내 한 줄 + 오른쪽 링크. 쓰는 머리글만 그린다(d-b3) */
  utility?: { note?: string; links: NavItem[] }
  /** 머리글 오른쪽 아이콘 링크(견적함 · 장바구니 · 마이페이지 등) — icon은 그 머리글이 아는 이름 · narrow면 좁은 폭에도 보인다 */
  actions?: (NavItem & { count?: number; narrow?: boolean })[]
  /** 전체 분류 단추 — 넓은 폭 메뉴 줄 왼쪽. items가 있으면 누르면 그 목록을 펼친다(레이아웃이 분류를 읽어 넘긴다) */
  browse?: { label: string; href: string }
  /** 고객센터 — 쓰는 머리글이 계정 메뉴 · 서랍에 둔다(W2 판정 2회차 1번 — 아이콘이 아니라 메뉴 항목) */
  support?: NavItem
  /** 바닥글 — business는 사업자 정보 표시(전자상거래 사이트의 상호 · 대표자 · 사업자등록번호 등 — 쓰는 바닥글만 그린다 · 이 레포 A36) */
  footer: {
    company: string
    note?: string
    links: NavItem[]
    business?: { label: string; value: string }[]
  }
}

export type ShellProps = { site: ShellSite }
