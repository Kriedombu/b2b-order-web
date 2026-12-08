"use client"

// HeroUI의 링크 부품(Link · Breadcrumbs · href 있는 Menu/Tabs 항목)이 Next 클라이언트 이동을 하게 잇는다 (backlog 20 · B24)
// HeroUI v3는 react-aria 링크라 이것 없이는 <a href>로 페이지를 새로 불러온다(머리글 · 서랍 · 알림 상태가 사라진다)
// 루트 레이아웃(app/layout.tsx)에 한 번 감싼다. HeroUI v3의 Provider가 아니라 react-aria의 RouterProvider 하나
import { useRouter } from "next/navigation"
import { RouterProvider } from "react-aria-components"

import { leaveTo, requestLeave } from "@/components/kit/leave-guard"

export function AriaRouter({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  return (
    // 떠날 때 안내(6차 결과 — components/kit/leave-guard.tsx): 입력한 칸이 있으면 묻는다 · 메뉴 항목처럼 누름이 클릭보다 먼저인 링크도
    <RouterProvider
      navigate={(href) => requestLeave(() => leaveTo(router, href))}
    >
      {children}
    </RouterProvider>
  )
}
