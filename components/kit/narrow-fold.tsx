"use client"

// 좁은 폭만 접는 칸(W8 개선 단골-19 — 폰 주문 내역 첫 화면을 상태 · 기간이 차지해 첫 주문이 반쯤만 보였다) — <details>(자바스크립트 없이도 펼침)
// - 넓은 폭(md 이상)은 펼친 채 · 펼친 동안 펼치는 단추(summary)를 숨긴다. 좁은 폭은 접힘(defaultOpen이면 펼친 채 — 걸린 조건이 보이게)
// - 서버는 늘 펼쳐 그린다(자바스크립트가 없으면 펼친 채 — 좁은 폭에서도 다 쓸 수 있다). 좁은 폭이면 그리기 전에 접는다:
//   첫 불러오기는 바로 뒤 인라인 스크립트(HTML을 읽는 중 — 깜빡임 없음), 링크 이동(스크립트가 돌지 않음)은 useLayoutEffect
//   (Next 문서 01-app/02-guides/preventing-flash-before-hydration.md 「Extracting a reusable component」 꼴)
// - 인라인 스크립트에는 요청의 CSP nonce(nonce prop — 부르는 서버 화면이 lib/nonce.ts로 읽어 넘김). 없으면 배포의 엄격한 CSP(proxy.ts · lib/csp.ts)가
//   막는다(스테이징 회귀 1.10.0 후속 C2 — /my/orders script-src-elem 위반 · 막혀도 펼친 채라 쓸 수는 있었다)
// - CSS로만 접는 길(::details-content의 content-visibility)은 웹킷이 따르지 않아(Playwright 웹킷 26.6 실측 — 넓은 폭에서 칸이 안 보임) 쓰지 않는다
import { useId, useLayoutEffect, useRef } from "react"
import { ChevronDownIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/** md(48rem) 아래 */
const NARROW = "(max-width: 47.98rem)"

export function NarrowFold({
  summary,
  defaultOpen = false,
  nonce,
  className,
  children,
}: {
  /** 펼치는 단추 안 — 이름(예 「기간」) · 걸린 값 */
  summary: React.ReactNode
  /** 좁은 폭에서도 펼친 채로 시작(걸린 조건이 있을 때) */
  defaultOpen?: boolean
  /** 요청의 CSP nonce(서버 화면이 lib/nonce.ts cspNonce()로 읽어 넘김) — 인라인 스크립트에 붙는다 */
  nonce?: string
  className?: string
  children: React.ReactNode
}) {
  const id = useId()
  const ref = useRef<HTMLDetailsElement>(null)
  useLayoutEffect(() => {
    if (!defaultOpen && ref.current && matchMedia(NARROW).matches)
      ref.current.open = false
  }, [defaultOpen])
  return (
    <>
      <details
        id={id}
        ref={ref}
        open
        suppressHydrationWarning
        data-slot="narrow-fold"
        className={cn("group/fold", className)}
      >
        <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1 rounded-full border border-separator px-4 text-sm hover:bg-default md:group-open/fold:hidden [&::-webkit-details-marker]:hidden">
          {summary}
          <ChevronDownIcon
            aria-hidden
            className="size-4 transition-transform group-open/fold:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        {children}
      </details>
      {!defaultOpen && (
        <script
          // 서버에서만 실행되는 꼴(type) — 클라이언트 렌더에서 React가 <script>를 경고하지 않게(같은 문서)
          type={
            typeof window === "undefined" ? "text/javascript" : "text/plain"
          }
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `{var d=document.getElementById(${JSON.stringify(id)});if(d&&matchMedia(${JSON.stringify(NARROW)}).matches)d.open=false}`,
          }}
        />
      )}
    </>
  )
}
