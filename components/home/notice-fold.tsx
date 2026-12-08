"use client"

// 첫 화면 공지 접기(1.11.0 바 ① — 계약 1.11.0 변경안 1절 「공지 접기」 · 계약 변경 없음).
// 접힌 띠에 게시일이 가장 늦은 공지 하나(고정 순서가 아니라 「최신」 — publishedAt) · 펼치면 첫 쪽 공지(listNotices 첫 쪽 — 고정 먼저 → 최근) + 공지사항 모두 보기.
// 전(W8 개선 처음-19)에는 고정 공지만 늘 펼쳐 보이고 고정이 없으면 구역째 빠졌다 — 이제 공지가 하나라도 있으면 띠가 있다(조회가 실패하면 빠진다).
// 펼치기는 HeroUI Disclosure(단추 aria-expanded · 패널) — 단추 글은 펼치기 · 접기
import { useState } from "react"
import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"
import { Disclosure } from "@heroui/react"

import { StatusBadge } from "@/components/kit/status-badge"
import { kstDateTime } from "@/components/order/format"
import { MARK_TONES } from "@/components/order/status-tones"
import type { Notice } from "@/lib/api/types"
import { cn } from "@/lib/utils"
import { componentsHomeHomeSections as tx } from "@/lib/copy/ko"
import { TextLink, textLinkColor } from "@/components/kit/text-link"

const CARD = "rounded-(--card-radius) border border-border bg-surface"

/** 게시일이 가장 늦은 공지 */
export const latestOf = (notices: Notice[]) =>
  notices.reduce<Notice | null>(
    (a, n) => (!a || n.publishedAt > a.publishedAt ? n : a),
    null
  )

export function NoticeFold({ notices }: { notices: Notice[] }) {
  const [open, setOpen] = useState(false)
  const latest = latestOf(notices)
  if (!latest) return null
  return (
    <section
      aria-labelledby="home-notices"
      data-slot="notice-fold"
      className={cn("px-4 py-3", CARD)}
    >
      <Disclosure isExpanded={open} onExpandedChange={setOpen}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h2
            id="home-notices"
            className="shrink-0 text-sm font-bold text-accent-soft-foreground"
          >
            {tx.gongji}
          </h2>
          <Link
            href={`/notices/${latest.id}`}
            data-slot="notice-latest"
            className="inline-flex min-h-8 min-w-0 flex-1 items-center text-sm break-keep underline-offset-4 hover:underline"
          >
            {latest.title}
          </Link>
          <Disclosure.Heading className="ml-auto shrink-0 text-sm">
            <Disclosure.Trigger
              data-slot="notice-toggle"
              aria-label={open ? tx.gongjiJeopgi : tx.gongjiPyeolchigi}
              className={cn(
                "inline-flex min-h-8 items-center gap-1 text-sm",
                textLinkColor
              )}
            >
              {open ? tx.jeopgi : tx.pyeolchigi}
              <Disclosure.Indicator />
            </Disclosure.Trigger>
          </Disclosure.Heading>
        </div>
        <Disclosure.Content>
          <Disclosure.Body className="flex flex-col gap-2 pt-2">
            <ul
              data-slot="notice-list"
              className="flex flex-col divide-y divide-separator"
            >
              {notices.map((n) => (
                <li key={n.id}>
                  <Link
                    href={`/notices/${n.id}`}
                    className="flex min-h-10 flex-col gap-0.5 py-1.5 text-sm underline-offset-4 hover:underline sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {n.pinned && (
                        <StatusBadge
                          status={tx.jungyo}
                          tone={MARK_TONES.pinned}
                          data-mark="pinned"
                        />
                      )}
                      <span className="break-keep">{n.title}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {kstDateTime(n.publishedAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <TextLink
              href="/notices"
              className="inline-flex min-h-8 items-center gap-1 self-start"
            >
              {tx.gongjisahangModuBogi}
              <ArrowRightIcon aria-hidden className="size-4" />
            </TextLink>
          </Disclosure.Body>
        </Disclosure.Content>
      </Disclosure>
    </section>
  )
}
