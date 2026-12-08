"use client"

// 검토 막대(브라우저 쪽) — 사용자는 시험 로그인(loginUrl — 서버가 로그인 쿠키를 준다 · 손님은 null)으로, 상태는 주소의 ?state=를 바꾼다.
// 처음 상태로는 목 리셋 뒤 새로 고침. 쿠키를 화면에서 쓰지 않는다(document.cookie) — 일반 빌드에는 시험 로그인이 없어 로그인할 길이 없다(backlog 55)
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useTransition } from "react"

import { cn } from "@/lib/utils"

import type { ReviewScreen } from "./mode"

export type ReviewBarProps = {
  /** 막대 왼쪽 이름 */
  label: string
  /** 고를 수 있는 사용자 — label에 상태 설명까지(예: 「이름(등급) — 진행 2 · 하나 더면 한도」) */
  users: { id: string; label: string }[]
  /** 지금 쿠키가 가리키는 사용자 id — 로그인하지 않았으면 null */
  currentUserId: string | null
  /** 화면마다 고를 수 있는 상태 */
  screens: ReviewScreen[]
  /** 검토할 화면 사이를 오가는 링크 */
  links?: { href: string; label: string }[]
  /** 목 리셋 주소 */
  resetUrl?: string
  /** 시험 로그인 주소 — POST { userId }(손님이면 null) → 로그인 쿠키 */
  loginUrl?: string
  /** 화면이 더하는 검토 도구(예: 목 시계 옮기기) — 「처음 상태로」 앞에 놓인다 */
  tools?: React.ReactNode
}

const control =
  "h-8 min-w-0 rounded-md border border-white/40 bg-zinc-800 px-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"

export function ReviewBarClient({
  label,
  users,
  currentUserId,
  screens,
  links = [],
  resetUrl = "/api/review/reset",
  loginUrl = "/api/review/login",
  tools,
}: ReviewBarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const [busy, start] = useTransition()
  const screen = screens.find((s) => new RegExp(s.pattern).test(pathname))
  const state = sp.get("state") ?? ""

  const setUser = async (id: string) => {
    await fetch(loginUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId: id || null }),
    })
    start(() => router.refresh())
  }
  const setState = (id: string) => {
    const next = new URLSearchParams(sp.toString())
    if (id) next.set("state", id)
    else next.delete("state")
    const q = next.toString()
    start(() => router.replace(q ? `${pathname}?${q}` : pathname))
  }
  const reset = async () => {
    await fetch(resetUrl, { method: "POST" })
    start(() => router.refresh())
  }

  return (
    <section
      aria-label="검토 도구"
      data-slot="review-bar"
      className="bg-zinc-900 text-sm text-white"
    >
      <div className="mx-auto flex max-w-(--page-max) flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
        <p className="font-semibold">{label}</p>
        {links.length > 0 && (
          // 화면 링크는 접어 둔다(details — 자바스크립트 없이 열림) — 화면이 늘면 막대가 길어져 좁은 폭에서 머리글을 밀어낸다(19개)
          <details className="group">
            <summary className="inline-flex h-8 cursor-pointer items-center rounded-md px-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-white">
              검토할 화면 {links.length}개
            </summary>
            <nav aria-label="검토할 화면" className="pt-1">
              <ul className="flex flex-wrap gap-1">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      aria-current={pathname === l.href ? "page" : undefined}
                      className="inline-flex h-8 items-center rounded-md px-2 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-white aria-[current=page]:underline"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </details>
        )}
        <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 md:ml-auto md:w-auto">
          <label className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
            <span className="shrink-0 text-white/80">사용자</span>
            {/* min-w-0 · overflow-hidden — 웹킷은 select 안 글(가장 긴 계정 이름)을 문서 넘침에 넣어 320에서 가로 스크롤(504px)이 났다(W6 W-03 실측) */}
            <select
              className={cn(
                control,
                "min-w-0 flex-1 overflow-hidden sm:max-w-[20rem]"
              )}
              value={currentUserId ?? ""}
              onChange={(e) => setUser(e.target.value)}
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
              <option value="">로그인 안 함</option>
            </select>
          </label>
          {screen && (
            <label className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 text-white/80">상태</span>
              <select
                className={cn(control, "min-w-0 overflow-hidden")}
                value={state}
                onChange={(e) => setState(e.target.value)}
              >
                <option value="">기본</option>
                {screen.states.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {tools}
          <button
            type="button"
            onClick={reset}
            className={cn(control, "px-3 hover:bg-white/10")}
          >
            처음 상태로
          </button>
          <span aria-live="polite" className="text-white/80">
            {busy ? "바꾸는 중…" : ""}
          </span>
        </div>
      </div>
    </section>
  )
}
