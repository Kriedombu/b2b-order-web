"use client"

// 정지된 거래처의 앞문(계약 1.10.0 · 8-① — 정지 순간 세션이 지워지지만, 같은 순간에 들어온 세션 · 검토 막대 시험 로그인은 정지 계정으로 남는다)
// - 거래처 연산은 모두 403 ACCOUNT_SUSPENDED(계약 Suspended)라 화면마다 오류를 보이는 대신 사이트 레이아웃이 한 곳에서 안내로 바꾼다
// - 남기는 길: 로그아웃 · 고객센터(FAQ) · 공지 · 약관(문의 길 — 정지 사유 · 해제는 담당자에게). 내 문의(inquiries)는 거래처 연산이라 403 — 안내하지 않는다
// - 레이아웃은 화면을 옮겨도 다시 그리지 않는다 — 주소는 usePathname으로 본다(화면을 옮길 때마다 안내 · 화면을 고른다)
import { usePathname } from "next/navigation"

/** 정지 계정도 여는 화면 — 고객센터(1.11.0 /support — 전화 · 이메일) · FAQ · 공지 · 약관 · 개인정보 처리방침 */
const OPEN = ["/support", "/faq", "/notices", "/terms", "/privacy"]
const isOpen = (path: string) =>
  OPEN.some((p) => path === p || path.startsWith(`${p}/`))

export function SuspendedGate({
  active,
  fallback,
  children,
}: {
  /** 지금 계정이 정지된 거래처인가(레이아웃이 getMe로) */
  active: boolean
  /** 안내 화면(서버가 그린 것) */
  fallback: React.ReactNode
  children: React.ReactNode
}) {
  const path = usePathname()
  return active && !isOpen(path) ? fallback : children
}
