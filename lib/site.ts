// 사이트 값은 이 파일 한 곳에만 둔다 — 가상 회사 대런패키징의 거래처 주문. 화면 주소는 README.md의 「화면」 표

import type { ShellSite } from "@/components/presets/types"

// 데모 모드(lib/demo.ts DEMO와 같은 식) — 여기서는 lib/demo를 불러오지 않는다: 흐름 시험(scripts/flow — node가 .ts를 바로 읽음)이 이 파일을 불러
// 「@/」 경로 별칭을 풀지 못한다(실측 — w8-111-support · w8-imp-print 「Cannot find package '@/lib'」). 타입만 쓰는 import는 지워져 괜찮다
const DEMO = process.env.NEXT_PUBLIC_DEMO === "1"

export type NavItem = {
  title: string
  href: string
  /** 아이콘 이름(components/site/nav-icons.tsx) — 아이콘 + 글자 탭 머리글(앱형)만 그린다 */
  icon?: string
  /** 한 칸만 강조색 글자 — 띠형 머리글만 그린다(가장 중요한 메뉴 하나) */
  emphasis?: boolean
}

export type SiteConfig = {
  name: string
  description: string
  /** 프리셋 — lib/presets/registry.json의 id. 테마(색 · 모서리 · 글꼴) + 머리글 · 바닥글 배치가 바뀐다 */
  preset: string
  nav: NavItem[]
  cta: { label: string; href: string }
  /** 머리글 검색(GET 폼) — 결과 화면 주소 · 접근 이름 · 칸 안내. 검색이 없는 사이트는 지우면 머리글에서 빠진다 */
  search?: { action: string; label: string; placeholder: string }
  /** 보조 줄 · 머리글 아이콘 링크 · 전체 분류 단추 — 쓰는 머리글(d-b3)만 그린다. 모양은 components/presets/types.ts ShellSite */
  utility?: ShellSite["utility"]
  actions?: ShellSite["actions"]
  browse?: ShellSite["browse"]
  support?: ShellSite["support"]
  /** 고객센터 연락처(1.11.0 마 — /support 「고객센터 안내」 · 정지 계정 로그인 알림 · 바닥글이 같이 쓴다) — 값은 COMPANY 한 곳 */
  contact: { phone: string; hours: string; email: string }
  footer: ShellSite["footer"]
}

/** 회사 값 한 곳 — 일반 빌드(COMPANY) / 데모 빌드(NEXT_PUBLIC_DEMO=1 — DEMO_COMPANY). 둘 다 가상 회사 「대런패키징」(영문 Darren Packaging)이다.
 *  상호에 「(가상 회사)」를 붙여 실존 업체가 아님을 드러낸다. 사업자 정보는 지어 낸 번호 대신 「(예시 …)」 자리로 둔다(실제 번호와 겹치지 않게).
 *  데모는 데모 띠 · 「— 데모」 설명 · 「(가상 …)」 자리로 데모임을 드러낸다. 화면 밖 자리 — 파비콘 · 홈 화면 아이콘은 데모면 분류 「골판지 박스」 아이콘(public/demo — proxy.ts가 바꿔 냄) ·
 *  약관 본문 자리(lib/copy/ko.ts) · 목 메일 제목([이름]) — docs/데모-배포.md */
const SITE_COMPANY = {
  name: "대런패키징",
  /** 영문 이름(없으면 "") — 데모 바닥글 · 앱 정보 */
  nameEn: "",
  legalName: "대런패키징(가상 회사)",
  description: "포장재 · 산업 소모품 거래처 전용 주문",
  ceo: "(예시 대표)",
  bizNo: "(예시 번호)",
  mailOrderNo: "(예시 번호)",
  address: "(예시 주소)",
  phone: "(예시 번호)",
  email: "(예시 메일)",
  hours: "평일 9시-18시",
}
const DEMO_COMPANY: typeof SITE_COMPANY = {
  name: "대런패키징",
  nameEn: "Darren Packaging",
  legalName: "대런패키징(가상 회사)",
  description: "포장재 · 산업 소모품 거래처 전용 주문 — 데모",
  ceo: "(가상 대표)",
  bizNo: "(가상 번호)",
  mailOrderNo: "(가상 번호)",
  address: "(가상 주소)",
  phone: "(가상 번호)",
  email: "(가상 메일)",
  hours: "평일 9시-18시",
}
export const COMPANY = DEMO ? DEMO_COMPANY : SITE_COMPANY

// 고객센터 연락처 — 바닥글 사업자 정보와 같은 출처(COMPANY). 운영 시간은 바닥글에 있던 값(범위는 하이픈)
const CONTACT = {
  phone: COMPANY.phone,
  hours: COMPANY.hours,
  email: COMPANY.email,
}

export const siteConfig: SiteConfig = {
  name: COMPANY.name,
  description: COMPANY.description,
  // 프리셋 고르기 — 대장(lib/presets/registry.json)의 id 한 줄. 사이트 화면 · 404가
  // 그 프리셋의 테마 블록(app/presets.css) · 머리글 · 바닥글 변형(components/presets)으로 그려진다 (backlog 30 · B39)
  // 시안 D3(W0 시안 고르기) → 프리셋 d-b3
  preset: "d-b3",
  // 구조는 운영 사이트 15곳 빈도(docs/레이아웃-근거.md) · 시안 D3 — 가로 글자 메뉴 9/15 · 전체 분류 12/15 · 보조 줄 13/15 · 머리글 검색 칸 13/15
  // 화면이 아직 없는 주소는 화면 단위에서 생긴다(W1 단위 3~15) — 그때까지 레이아웃 게이트의 메뉴 이동이 404를 센다
  nav: [
    { title: "전체 상품", href: "/products" },
    { title: "신상품", href: "/products?tab=new" },
    { title: "추천 상품", href: "/products?tab=pick" },
  ],
  // d-b3 머리글 · 계정 메뉴는 그리지 않는다 — 로그인은 하나뿐이고 가입은 로그인 화면 안 링크로 간다(W2 결정 2026-10-25)
  cta: { label: "거래처 가입", href: "/signup" },
  // 머리글 검색 칸은 뺐다(6차 #6 · 2026-11-15) — 상품 검색은 /products 쪽 안 칸
  // 보조 줄은 두지 않는다(W2 결정 2026-10-25) — 로그인 · 가입은 계정 메뉴, 고객센터는 아이콘
  actions: [
    // 견적함 · 장바구니는 가장 중요한 두 기능이라 모든 폭에(W2 판정 1회차 7번 — 1024 아래에서 견적함이 숨어 있었다)
    { title: "견적함", href: "/quote-basket", icon: "quote", narrow: true },
    { title: "장바구니", href: "/cart", icon: "cart", narrow: true },
    // 계정(마이페이지 · 화면 모드 · 로그아웃)은 아이콘 링크가 아니라 계정 메뉴 — 셸이 맨 오른쪽에 둔다(W2 판정 1회차 3 · 4 · 5번)
  ],
  // 고객센터 — 머리글 아이콘이 아니라 계정 메뉴 맨 아래 · 메뉴 서랍(W2 판정 2회차 1번 — W0: 보조 줄 글자 링크 13/15 · 오른쪽 아이콘은 검색 · 장바구니 · 계정 11/14)
  // 1.11.0 마: 고객센터 홈 /support(FAQ가 아니라 — 레퍼런스 11곳 권장 · 백엔드 레포 계약 1.11.0 변경안)
  support: { title: "고객센터", href: "/support" },
  contact: CONTACT,
  // 전체 분류 단추는 두지 않는다(W2 판정 2회차 3번 — 넓은 폭은 분류 칸 · 좁은 폭은 거르기가 같은 일)
  // 바닥글 사업자 정보(A36) — 값은 COMPANY 한 곳. 「(예시 …)」는 가상 회사의 자리 값
  footer: {
    company: COMPANY.nameEn
      ? `${COMPANY.legalName} · ${COMPANY.nameEn}`
      : COMPANY.legalName,
    links: [
      { title: "이용약관", href: "/terms" },
      { title: "개인정보 처리방침", href: "/privacy" },
      { title: "반품 안내", href: "/faq?category=%EB%B0%98%ED%92%88" },
      { title: "공지사항", href: "/notices" },
      { title: "자주 묻는 질문", href: "/faq" },
    ],
    business: [
      { label: "상호", value: COMPANY.legalName },
      { label: "대표자", value: COMPANY.ceo },
      { label: "사업자등록번호", value: COMPANY.bizNo },
      { label: "통신판매업 신고", value: COMPANY.mailOrderNo },
      { label: "주소", value: COMPANY.address },
      { label: "고객센터", value: `${CONTACT.phone} · ${CONTACT.hours}` },
    ],
  },
}
