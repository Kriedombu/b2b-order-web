"use client"

// 승인 전 계정의 열린 화면을 서버 값으로 맞춘다 — 탭 · 창으로 돌아올 때 router.refresh()(30초에 한 번까지)
// - 까닭: 2026-11-06 — 어드민에서 승인돼도 새로고침 전까지 메뉴가 가입 상태 메뉴로 남았다 — 공통 레이아웃은
//   화면을 옮겨도 다시 그리지 않는다(Next 문서 layouts-and-pages 「On navigation, layouts preserve state, remain interactive, and do not rerender」) · 포커스로 다시 받는 동작도 없다
// - 승인 전 계정에만 그린다((site) 레이아웃) — 승인되면 다음 그림에서 사라져 요청이 늘지 않는다 · 주기 조회는 넣지 않는다(지시 2026-11-06)
// - 계정 메뉴를 열 때의 refresh는 account-menu.tsx — 사람이 누른 때라 간격을 두지 않는다
// - 탭으로 돌아오면 visibilitychange · focus가 함께 온다 — 간격이 하나로 묶는다. 처음 돌아옴은 바로 받는다(화면을 연 직후 다른 탭에서 승인하고 돌아온 때)
// - refresh는 입력 칸 · 스크롤을 잃지 않는다(use-router 「without losing unaffected client-side React … or browser state」 · scripts/flow/signup-refresh.mjs가 잰다)
import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"

const MIN_GAP_MS = 30_000

export function SignupStatusRefresh() {
  const router = useRouter()
  const last = useRef(0)

  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState !== "visible") return
      const now = Date.now()
      if (now - last.current < MIN_GAP_MS) return
      last.current = now
      router.refresh()
    }
    document.addEventListener("visibilitychange", onReturn)
    window.addEventListener("focus", onReturn)
    return () => {
      document.removeEventListener("visibilitychange", onReturn)
      window.removeEventListener("focus", onReturn)
    }
  }, [router])

  return null
}
