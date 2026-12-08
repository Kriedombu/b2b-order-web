"use client"

// 화면을 옮기는 동안 표시(W7 B13 · D05 — 서버에서 데이터를 기다리는 동안 앞 화면이 그대로 남아 눌렸는지 알 수 없었다 · 37곳)
// - 같은 사이트 링크를 누르면(새 창 · 내려받기 · 보조 키 · 같은 주소 · 해시만 바뀜은 빼고) 주소가 바뀔 때까지 맨 위에 얇은 막대 + 화면 읽기 「페이지를 불러오는 중이에요」
// - 150ms 안에 옮겨지면 보이지 않는다(미리 불러온 화면 — 깜빡임 막기 · Next 문서 use-link-status 「initial animation delay」 권고와 같은 값대)
// - loading.tsx(Suspense 뼈대)를 쓰지 않은 까닭: 스트리밍이 시작되면 상태 코드가 200으로 굳어 notFound()의 404가 200이 된다
//   (Next 문서 loading.md 「Status Codes」) — 상품 · 주문 · 견적 상세의 404를 지킨다. useLinkStatus는 Link 자식마다 달아야 해 37곳을 한 번에 덮지 못한다
// - 주소가 바뀌면 누른 때의 쪽을 바로 지운다(뒤로 · 앞으로로 돌아와도 막대 없음 — 손 시험 ⑦)
// - 클릭은 문서의 잡기 단계(capture)에서 본다 — Next 링크가 bubble에서 preventDefault하므로 그 전에. 15초 안에 옮겨지지 않으면 거둔다(취소된 이동)
// - 움직임 줄이기면 흐르지 않는 막대
// (site) 레이아웃이 한 번 둔다(useSearchParams — Suspense 안)
import { useEffect, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { componentsNavProgress as tx } from "@/lib/copy/ko"

const DELAY = 150
const GIVE_UP = 15_000

/** 쪽 열쇠 — 경로 + 정리한 질의(해시는 보지 않는다) */
function keyOf(pathname: string, search: string) {
  const q = new URLSearchParams(search).toString()
  return q ? `${pathname}?${q}` : pathname
}

export function NavProgress() {
  const here = keyOf(usePathname(), useSearchParams().toString())
  /** 누른 때의 쪽 — 지금 쪽이 그대로면 옮기는 중 */
  const [from, setFrom] = useState<string | null>(null)
  const [late, setLate] = useState<string | null>(null)
  // 주소가 바뀌면(옮겨짐) 누른 때의 쪽을 지운다 — 남겨 두면 15초 안에 뒤로 · 앞으로로 그 쪽에 돌아왔을 때 요청 없이 막대가 돌았다
  // (W7 사람 손 시험 ⑦ · 2026-11-08). 렌더 중 이전 값과 견줘 고친다(React 문서 「Adjusting some state when a prop changes」)
  const [seen, setSeen] = useState(here)
  if (seen !== here) {
    setSeen(here)
    if (from !== null) setFrom(null)
    if (late !== null) setLate(null)
  }

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return
      const a = (e.target as Element | null)?.closest?.("a[href]")
      if (!(a instanceof HTMLAnchorElement)) return
      if ((a.target && a.target !== "_self") || a.hasAttribute("download"))
        return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin) return
      const now = keyOf(location.pathname, location.search)
      if (keyOf(url.pathname, url.search) === now) return
      setFrom(now)
      setLate(null)
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [])

  useEffect(() => {
    if (from === null) return
    const show = setTimeout(() => setLate(from), DELAY)
    const stop = setTimeout(() => setFrom(null), GIVE_UP)
    return () => {
      clearTimeout(show)
      clearTimeout(stop)
    }
  }, [from])

  const moving = from !== null && from === here && late === here
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {moving ? tx.peijireulBulreooneun : ""}
      </div>
      {moving && (
        <div
          aria-hidden
          data-slot="nav-progress"
          className="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-accent/20"
        >
          <div className="nav-progress-bar h-full w-1/3 bg-accent" />
        </div>
      )}
    </>
  )
}
