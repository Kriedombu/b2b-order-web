"use client"

// 저장 토글 · 주소 복사 공유 · 손님 로그인 안내 (backlog 25 · B12)
// 근거: 참고 구현 3SI · 3WDI(저장 · 공유 · 손님이면 로그인 안내)
// - 저장은 HeroUI ToggleButton(aria-pressed). 글은 늘 「저장」 — 고르면 채운 아이콘 · 강조색 칸(globals.css ④ 고른 칸 보정).
//   글을 「저장됨」으로 바꾸지 않는다: 토글은 상태가 바뀌어도 이름이 그대로여야 한다(WAI-ARIA APG Button 패턴) —
//   바꾸면 읽기 프로그램이 「저장됨, 눌림」처럼 상태를 두 번 말하고, 보이는 이름과 접근 이름이 어긋난다
// - 손님이면 눌러도 바꾸지 않고 바로 아래 로그인 안내(로그인 뒤 돌아올 주소 next=지금 경로) — 안내 자리는 늘 있는 role=status
// - 공유는 주소 복사 + 알림(Toast 「주소를 복사했어요」). 복사가 막히면(권한 · 보안 연결 아님) 닫을 때까지 남는 알림에 주소를 보인다
//   — 알림을 쓰므로 레이아웃에 Toaster가 있어야 한다(components/kit/toaster.tsx)
// - 로그인 안내(GuestNotice)는 HeroUI Alert + 로그인 링크
import { useState } from "react"
import { usePathname } from "next/navigation"
import { Alert, Button, ToggleButton } from "@heroui/react"
import { notify } from "@/components/kit/notify"
import { BookmarkCheckIcon, BookmarkIcon, Share2Icon } from "lucide-react"

import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { componentsKitSaveShare as tx, common as tc } from "@/lib/copy/ko"
import { ButtonLink } from "@/components/kit/button-link"

/** 로그인 안내 — 손님이 회원 기능을 눌렀을 때. 로그인 뒤 지금 경로로 돌아오게 next를 붙인다 */
export function GuestNotice({
  title = tx.rogeuinhamyeonIyonghalSu,
  text,
  loginHref = "/login",
  loginLabel = tc.rogeuin,
  className,
  classNames,
}: {
  title?: string
  text?: React.ReactNode
  loginHref?: string
  loginLabel?: string
  className?: string
  classNames?: SlotClassNames<"title" | "description" | "action">
}) {
  const pathname = usePathname()
  const href = `${loginHref}${loginHref.includes("?") ? "&" : "?"}next=${encodeURIComponent(pathname)}`
  return (
    <Alert status="accent" className={className}>
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title className={classNames?.title}>{title}</Alert.Title>
        {text && (
          <Alert.Description className={classNames?.description}>
            {text}
          </Alert.Description>
        )}
        <ButtonLink
          href={href}
          size="sm"
          className={cn("mt-2 self-start", classNames?.action)}
        >
          {loginLabel}
        </ButtonLink>
      </Alert.Content>
    </Alert>
  )
}

/** 저장 토글 — itemLabel을 주면 접근 이름이 「<항목> 저장」(한 화면에 여럿일 때) */
export function SaveToggle({
  itemLabel,
  label = tx.jeojang,
  defaultSelected = false,
  isGuest = false,
  loginHref,
  guestText = tx.jeojanghanGeoteunNae,
  size = "md",
  onChange,
  className,
  classNames,
}: {
  itemLabel?: string
  label?: string
  defaultSelected?: boolean
  /** 손님이면 누를 때 바꾸지 않고 로그인 안내 */
  isGuest?: boolean
  loginHref?: string
  guestText?: string
  size?: "sm" | "md" | "lg"
  onChange?: (saved: boolean) => void
  className?: string
  classNames?: SlotClassNames<"button" | "notice">
}) {
  const [saved, setSaved] = useState(defaultSelected)
  const [askLogin, setAskLogin] = useState(false)
  return (
    <div className={cn("flex flex-col items-start", className)}>
      <ToggleButton
        size={size}
        isSelected={saved}
        aria-label={itemLabel ? `${itemLabel} ${label}` : undefined}
        onChange={(next) => {
          if (isGuest) {
            setAskLogin(true)
            return
          }
          setSaved(next)
          onChange?.(next)
        }}
        className={classNames?.button}
      >
        {saved ? (
          <BookmarkCheckIcon aria-hidden />
        ) : (
          <BookmarkIcon aria-hidden />
        )}
        {label}
      </ToggleButton>
      {/* 알림 자리는 늘 있어야 새 안내를 읽어 준다 — 비면 높이 0 */}
      <div role="status" className="w-full">
        {askLogin && (
          <GuestNotice
            title={tx.rogeuinhamyeonHalSu(label)}
            text={guestText}
            loginHref={loginHref}
            className={cn("mt-2", classNames?.notice)}
          />
        )}
      </div>
    </div>
  )
}

/** 주소 복사 공유 — url이 없으면 지금 주소. itemLabel을 주면 접근 이름이 「<항목> 공유」 */
export function ShareButton({
  url,
  itemLabel,
  label = tx.gongyu,
  size = "md",
  className,
}: {
  url?: string
  itemLabel?: string
  label?: string
  size?: "sm" | "md" | "lg"
  className?: string
}) {
  const copy = async () => {
    const href = url
      ? new URL(url, window.location.href).href
      : window.location.href
    try {
      await navigator.clipboard.writeText(href)
      notify.success(tx.jusoreulBoksahaetseupnida, {
        description: tx.wonhaneunGoteButyeoNeoteo,
      })
    } catch {
      notify.danger(tx.jusoreulBoksahaji, {
        description: tx.iJusoreulJikjeopBoksahae(href),
        timeout: 0,
      })
    }
  }
  return (
    <Button
      size={size}
      variant="outline"
      aria-label={itemLabel ? `${itemLabel} ${label}` : undefined}
      onPress={copy}
      className={className}
    >
      <Share2Icon aria-hidden />
      {label}
    </Button>
  )
}
