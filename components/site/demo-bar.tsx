"use client"

// 데모 띠(데모 전환 2026-11-17 — lib/demo.ts) — 모든 화면 맨 위 한 줄: 데모 사이트 · 매시 정각에 처음 모습으로 · 다음 정각까지 N분 · 메일 없음.
// 남은 분은 브라우저 시계로(서버 · 사람마다 시계가 달라 서버에서 그리지 않는다) — 붙은 뒤 채우고 분이 바뀔 때마다(다음 분 경계에 맞춰) 고친다.
// 높이는 한 줄 고정(좁은 폭은 줄인 글 · 넘치면 말줄임 — 360에서도 두 줄로 꺾이지 않는다)이라 분이 채워져도 아래가 밀리지 않는다.
// 크기는 어드민 데모 띠와 같다(2026-11-17 — 크기는 어드민 쪽 · 색은 웹 쪽 — 어드민 components/demo/demo-band.tsx ·
//   app/globals.css --demo-h): 높이 768 아래 36 · 이상 32 · 글 12/16px 중간 굵기 · 여백 12 → 16 · 사이 8 · 링크 단추 24(테두리 · 여백 6 → 8 · 아이콘 12) ·
//   긴 글은 768부터(어드민과 같은 폭) · 색은 웹 그대로(--hero)
// 링크 글은 모든 폭 「관리자 화면 보기」 + 아이콘(2026-11-17 — 괄호 설명을 빼고 짧게 · 320에서도 한 줄 · 36px) ·
//   새 탭 · 체험 계정 안내는 화면에 보이지 않게 — 어드민 띠처럼 title · aria-describedby(숨긴 글)
// 오른쪽에 데모 어드민으로 가는 얇은 링크(빌드 값 NEXT_PUBLIC_DEMO_ADMIN_URL — 데모 띠에서 어드민과 웹을 오가는 얇은 링크). 띠는 문서 흐름 안(고정 머리글 위 — 내리면 같이 올라간다)이라
//   떠 있는 요소 높이 변수(--header-h · --float-h)를 늘리지 않는다
import { useEffect, useId, useState } from "react"

import { ExternalLinkIcon } from "lucide-react"

import { DEMO_ADMIN_URL, minutesToNextHour } from "@/lib/demo"
import { componentsSiteDemoBar as tx } from "@/lib/copy/ko"

export function DemoBar() {
  const [left, setLeft] = useState<number | null>(null)
  const hintId = useId()
  // 남은 분은 두 자리(01-60 — 어드민 데모 띠와 같은 꼴 · 2026-11-17 「04분 남음」으로 통일) · 붙기 전은 「--」(같은 글자 수)
  const mm = left === null ? "--" : String(left).padStart(2, "0")
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const tick = () => {
      const now = new Date()
      setLeft(minutesToNextHour(now))
      // 다음 분 경계(+50ms)에 다시
      t = setTimeout(
        tick,
        60_000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50
      )
    }
    tick()
    return () => clearTimeout(t)
  }, [])
  return (
    <div
      role="note"
      aria-label={tx.demoSaiteu}
      data-slot="demo-bar"
      data-print-hide
      // 한 줄 고정(h-9 → md:h-8 · nowrap) — 좁은 폭(md 아래)은 줄인 글 · 글이 넘치면 말줄임(링크는 줄지 않는다)
      className="flex h-9 items-center justify-center gap-2 bg-(--hero) px-3 text-xs leading-4 font-medium whitespace-nowrap text-(--hero-foreground) md:h-8 md:px-4"
    >
      <p className="min-w-0 truncate">
        <span className="md:hidden">
          <span data-slot="demo-left" className="tabular-nums">
            {tx.jjalbeun(mm)}
          </span>
        </span>
        <span className="hidden md:inline">
          {tx.demoSaiteuImnida}
          <span data-slot="demo-left-wide" className="tabular-nums">
            {/* 붙기 전에는 같은 너비의 「--분 남음」(글자 수가 같아야 자리가 바뀌지 않는다) */}
            {tx.bunNameum(mm)}
          </span>
          {tx.mailEunBonaeji}
        </span>
      </p>
      {/* 데모 어드민(빌드 값 NEXT_PUBLIC_DEMO_ADMIN_URL — 없으면 그리지 않음) · 새 탭 · 접근 이름 = 보이는 글 · 안내(새 탭 · 체험 계정)는 설명(aria-describedby) · title */}
      {DEMO_ADMIN_URL && (
        <a
          href={DEMO_ADMIN_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-slot="demo-admin-link"
          aria-describedby={hintId}
          title={tx.gwanrijaAnnae}
          className="inline-flex h-6 shrink-0 items-center gap-1 rounded-sm border border-current/40 px-1.5 underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-(--hero-foreground) focus-visible:ring-offset-1 focus-visible:ring-offset-(--hero) md:px-2"
        >
          {tx.gwanrijaHwamyeon}
          <ExternalLinkIcon aria-hidden className="size-3" />
          <span id={hintId} hidden>
            {tx.gwanrijaAnnae}
          </span>
        </a>
      )}
    </div>
  )
}
