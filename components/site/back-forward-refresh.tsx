"use client"

// 브라우저 뒤로 · 앞으로로 돌아온 쪽은 서버에서 다시 받는다(이미지 W1-5 — 2026-10-28 뒤로 · 앞으로에서는 새로고침해야만 반영되던 결함)
// - 까닭: Next는 뒤로 · 앞으로에 클라이언트 캐시의 쪽을 다시 쓴다(glossary 「Pages are not cached by default but are reused during browser back/forward
//   navigation」 · staleTimes로도 바뀌지 않는다) — 그사이 어드민이 바꾼 사진 · 대표 · 가격 · 재고가 보이지 않았다
// - 부르는 때: Next가 돌아온 쪽을 다 그린 뒤 router.refresh() 한 번 — 돌아오는 이동 중에 부르면 이동이 앞선다(Next app-router-instance
//   「Navigations … take priority over any pending actions」). 실측(Next 16.4.2): 캐시에 쪽이 있으면 Next의 popstate 처리가 그 쪽을 같은 일(task) 안에서
//   그려(그린 effect가 이 파일의 popstate보다 먼저 돈다) — popstate에서 「방금 이 쪽을 그렸나」를 보고 부른다
//   · 캐시에 쪽이 없으면(앞서 refresh가 캐시를 비웠을 때 — use-router 「clears the Client Cache」) Next가 서버에서 새로 받아 늦게 그린다(popstate가 먼저) —
//     받은 것이 이미 새 값이라 부르지 않는다(두 번 받지 않게)
// - 해시만 바뀐 돌아옴(경로 + 질의 그대로 — 그린 것이 없다)은 부르지 않는다 · 링크 · router.push · 거르기는 popstate가 없어 부르지 않는다 · 한 번 돌아옴 = 한 번
// - refresh는 받은 서버 화면을 합칠 뿐 클라이언트 상태(입력 칸 · useState)와 스크롤을 잃지 않는다(use-router 「without losing unaffected client-side
//   React (e.g. useState) or browser state (e.g. scroll position)」) — 그래서 잠깐 옛 모습이 보였다가 새 값으로 바뀐다
// (site) 레이아웃이 한 번 둔다. 상세 사진 칸은 사진 목록 · 대표가 바뀌면 다시 시작한다(products/[id]/page.tsx key — 새 대표에서 열리게)
import { useEffect, useRef } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

/** 쪽 열쇠 — 경로 + 정리한 질의(location · useSearchParams의 인코딩 차이를 없앤다) */
function pageKey(pathname: string, search: string) {
  const q = new URLSearchParams(search).toString()
  return q ? `${pathname}?${q}` : pathname
}

export function BackForwardRefresh() {
  const router = useRouter()
  const pathname = usePathname()
  const search = useSearchParams().toString()
  /** 이번 일(task)에 막 그린 쪽 — 다음 일에서 지운다 */
  const fresh = useRef<string | null>(null)

  useEffect(() => {
    const onPop = () => {
      const target = pageKey(location.pathname, location.search)
      if (fresh.current !== target) return
      fresh.current = null
      router.refresh()
    }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [router])

  useEffect(() => {
    const now = pageKey(pathname, search)
    fresh.current = now
    const t = setTimeout(() => {
      if (fresh.current === now) fresh.current = null
    }, 0)
    return () => clearTimeout(t)
  }, [pathname, search])

  return null
}
