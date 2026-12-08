"use client"

// 알림(Toast) 자리 — HeroUI Toast.Provider에 한국어 접근 이름을 붙여 둔다 (backlog 20 · B24 · 규칙 4)
// HeroUI 기본 그림은 닫기 단추 이름이 영어(「Close」)라 같은 모양을 다시 짜서 「알림 닫기」로 바꿨다
// 루트 레이아웃(app/layout.tsx)에 한 번 둔다
// 부르는 법: import { toast } from "@heroui/react" → toast.success("주소를 복사했어요", { description: "…" })
// 알림은 몇 초 뒤 사라진다 — 되돌리기처럼 사람이 눌러야 하는 것은 알림이 아니라 화면 안 알림 줄로(components/kit/undo-list.tsx)
// 2차 검토 8 · 결정 ②(2026-11-09) — 띄우기는 components/kit/notify.ts
// - 시계는 알림 위쪽의 남은 시간 막대 하나(data-slot=toast-timer — 오른쪽 끝에서 줄어듦). 막대 애니메이션이 끝나면 닫는다(끝나면 반드시 사라짐)
// - 멈춤은 CSS(app/globals.css 「알림 남은 시간 막대」): 마우스가 알림 위(hover 되는 기기만) · 초점이 알림 안 · 창이 숨음 — 떼면 남은 시간부터
// - 「가끔 안 사라짐」의 원인: 알림을 마우스로 누르거나 터치하면 초점이 알림 안에 남고, HeroUI가 그동안 모든 알림 시계를 멈췄다(세 엔진 재현).
//   그래서 마우스 · 터치로 누른 뒤 알림 안에 남은 초점은 푼다(키보드로 들어온 초점은 그대로 — 멈춤이 필요한 사람)
// - 움직임 줄이기면 막대는 줄지 않고 시간만 흐른다
// - 닫기 「×」는 늘 보인다(배경 없이 모양만 · 알림 안쪽 여백 · hover · 키보드 초점에 옅은 원형 배경 — globals.css) · 알림 안 링크는 hover에 밑줄 · 누르면 그 자리에서 닫음 · 노출 3초(notify 기본 — 링크가 있어도)
// - 장바구니(/cart) · 견적함(/quote-basket)에 들어서면 떠 있는 알림을 종류와 상관없이 모두 닫는다(6차 검토 1-③ 2026-11-13 — 「담았습니다」 알림이
//   그 화면 위에 남아 같은 말을 되풀이했다). 기준은 주소(경로) 바뀜 — 알림 링크 · 머리글 아이콘 · 뒤로 · 앞으로 모두. 주소창으로 들어오면 쪽을 새로 불러 알림이 원래 없다.
//   그 화면에 머무는 동안 새로 뜬 알림(장바구니 「견적함에 담았습니다」 등)은 닫지 않는다 — 경로가 바뀔 때만
import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { Spinner, Toast, toast as toastQueue } from "@heroui/react"

import { toastDuration } from "@/components/kit/notify"
import { componentsKitToaster as tx } from "@/lib/copy/ko"

/** 들어서면 알림을 모두 닫는 화면(6차 검토 1-③) */
const CLEAR_ON = ["/cart", "/quote-basket"]

export function Toaster({
  placement = "bottom",
}: {
  placement?:
    "top" | "bottom" | "top start" | "top end" | "bottom start" | "bottom end"
}) {
  const pathname = usePathname()
  useEffect(() => {
    if (CLEAR_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`)))
      toastQueue.clear()
  }, [pathname])
  useEffect(() => {
    // 마우스 · 터치로 누른 뒤 알림 안에 남은 초점을 푼다 — 링크 이동 · 닫기는 click에서 이미 끝났다(같은 일 뒤 다음 차례)
    // 크롬 터치는 pointerup → mousedown → focusin → click 순이라 pointerup 뒤에만 풀면 초점이 늦게 들어와 남는다(3차 검토 4 재현) — click 뒤에도 푼다
    const release = () =>
      setTimeout(() => {
        const a = document.activeElement
        if (a instanceof HTMLElement && a.closest(".toast-region")) a.blur()
      }, 0)
    const onPointerUp = () => release()
    // 창이 숨은 동안 막대를 멈춘다
    const onVisibility = () =>
      document.documentElement.toggleAttribute(
        "data-page-hidden",
        document.visibilityState === "hidden"
      )
    // 알림 안의 링크(「장바구니 보기」 등)를 누르면 그 자리에서 닫는다(3차 검토 4) — 링크 이동은 그대로
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null
      if (!t?.closest?.("a")) return
      const key = t.closest("[data-toast-key]")?.getAttribute("data-toast-key")
      if (key) toastQueue.close(key)
    }
    // 키보드(Enter · Space)로 생긴 click은 detail 0 — 그 초점은 그대로 둔다
    const onClickAfter = (e: MouseEvent) => {
      if (e.detail > 0) release()
    }
    document.addEventListener("click", onClick, true)
    document.addEventListener("click", onClickAfter)
    document.addEventListener("pointerup", onPointerUp)
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      document.removeEventListener("click", onClick, true)
      document.removeEventListener("click", onClickAfter)
      document.removeEventListener("pointerup", onPointerUp)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [])
  return (
    <Toast.Provider aria-label={tx.alrim} placement={placement}>
      {({ toast }) => {
        const c = toast.content ?? {}
        const ms = toastDuration(toast.key)
        return (
          <Toast
            toast={toast}
            variant={c.variant}
            placement={placement}
            data-toast-key={toast.key}
            // 「×」를 알림 안쪽 여백에 두므로 글이 그 밑으로 가지 않게(3차 검토 4)
            className="pe-11"
          >
            {ms ? (
              // 막대를 알림 모양(둥근 모서리)으로 자르는 틀(6차 검토 2 — 막대가 둥근 모서리 밖으로 떠 보였다 · globals.css 「알림 남은 시간 막대」)
              <span aria-hidden className="toast-timer-track">
                <span
                  data-slot="toast-timer"
                  className="toast-timer"
                  style={{ "--toast-ms": `${ms}ms` } as React.CSSProperties}
                  onAnimationEnd={() => toastQueue.close(toast.key)}
                />
              </span>
            ) : null}
            {c.indicator === null ? null : (
              <Toast.Indicator variant={c.variant}>
                {c.isLoading ? (
                  <Spinner
                    aria-label={tx.cheorihaneunJung}
                    color="current"
                    size="sm"
                  />
                ) : (
                  c.indicator
                )}
              </Toast.Indicator>
            )}
            <Toast.Content>
              {!!c.title && <Toast.Title>{c.title}</Toast.Title>}
              {!!c.description && (
                <Toast.Description>{c.description}</Toast.Description>
              )}
            </Toast.Content>
            {c.actionProps?.children ? (
              <Toast.ActionButton {...c.actionProps} />
            ) : null}
            <Toast.CloseButton aria-label={tx.alrimDatgi} />
          </Toast>
        )
      }}
    </Toast.Provider>
  )
}
