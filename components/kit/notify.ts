"use client"

// 알림 띄우기 — HeroUI toast를 감싼다(2차 검토 8 · 결정 ② 2026-11-09)
// - 시계는 알림 안의 남은 시간 막대 하나(components/kit/toaster.tsx — 막대가 끝나면 닫는다). HeroUI 큐의 시계는 끈다(timeout 0)
//   까닭: HeroUI는 초점이 알림 안에 있는 동안 모든 알림 시계를 멈춘다 — 알림을 마우스로 누르거나 터치하면 초점이 남아, 다른 곳을 누를 때까지 닫히지 않았다(세 엔진 재현)
// - timeout(ms)은 막대 길이 — 기본 3000(3차 검토 4). 링크가 있어도 3000(6차 검토 1-② 2026-11-13 — 그 전 5000 · 4차 검토 6) · 0이면 막대 없이 닫기 전까지 남는다
//   오류(danger)는 기본 0 — 닫을 때까지 남는다(6차 ④ 4 · 어드민 규칙 · WCAG 2.2.1 시간 조절: 3초에 사라지면 못 읽는다). 전에는 0을 넘긴 곳(주소 복사 실패 · 세션 끊김 · 복사 실패)만 남고 로그아웃 실패는 3초
// 부르는 법: notify.success("담았습니다", { link: { href: "/cart", label: "장바구니 보기" } }) — 링크는 설명 뒤에 붙는다(components/kit/toast-link.tsx)
//   알림 안의 링크를 누르면 그 자리에서 닫힌다(toaster). 링크를 description에 직접 넣지 않는다 — 시간이 3초가 된다
import { createElement, Fragment } from "react"
import { toast } from "@heroui/react"

import { ToastLink } from "@/components/kit/toast-link"

type Options = Omit<Parameters<typeof toast.success>[1] & object, "timeout"> & {
  timeout?: number
  /** 알림 안 링크(설명 뒤) — 시간은 링크 없는 알림과 같다(기본 3초 · 오류는 닫을 때까지) */
  link?: { href: string; label: string }
}

const durations = new Map<string, number>()

/** 알림 키 → 막대 길이(ms). 이 도우미로 띄우지 않은 알림은 undefined(HeroUI 시계 그대로) */
export const toastDuration = (key: string) => durations.get(key)

function show(
  kind: "success" | "danger" | "warning" | "info",
  message: React.ReactNode,
  { timeout, link, description, onClose, ...rest }: Options = {}
) {
  const key = toast[kind](message, {
    ...rest,
    description: link
      ? createElement(
          Fragment,
          null,
          description ?? null,
          createElement(ToastLink, link)
        )
      : description,
    timeout: 0,
    onClose: () => {
      durations.delete(key)
      onClose?.()
    },
  })
  durations.set(key, timeout ?? (kind === "danger" ? 0 : 3000))
  return key
}

export const notify = {
  success: (message: React.ReactNode, options?: Options) =>
    show("success", message, options),
  danger: (message: React.ReactNode, options?: Options) =>
    show("danger", message, options),
  warning: (message: React.ReactNode, options?: Options) =>
    show("warning", message, options),
  info: (message: React.ReactNode, options?: Options) =>
    show("info", message, options),
  close: (key: string) => toast.close(key),
}
