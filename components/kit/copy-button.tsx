"use client"

// 복사 버튼 — 글 하나를 클립보드에(주문 상세 송장번호 — W10 · 택배사 조회 화면에 붙여 넣기). 결과는 알림(토스트 — components/kit/notify.ts)으로
//   6차 고침 29(2026-11-14): 전에는 버튼 옆 글(role=status)이라 좁은 폭에서 flex-wrap으로 줄이 바뀌어 아래 칸을 밀었다.
//   성공 「○○ 복사했습니다」(3초) · 실패는 직접 복사 안내라 닫을 때까지 남긴다(주소 복사 실패와 같은 꼴 — save-share.tsx)
// 클립보드 API(navigator.clipboard)가 막힌 브라우저 · 안전하지 않은 주소는 숨은 글 칸 + execCommand("copy")로 한 번 더 · 둘 다 안 되면 「직접 선택」 안내
import { Button } from "@heroui/react"
import { CopyIcon } from "lucide-react"

import { notify } from "@/components/kit/notify"
import { componentsKitCopyButton as tx } from "@/lib/copy/ko"

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement("textarea")
    area.value = text
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.opacity = "0"
    document.body.append(area)
    area.select()
    try {
      return document.execCommand("copy")
    } catch {
      return false
    } finally {
      area.remove()
    }
  }
}

export function CopyButton({
  text,
  label = tx.boksa,
  accessibleLabel,
  what,
}: {
  /** 복사할 글 */
  text: string
  /** 보이는 글 */
  label?: string
  /** 접근 이름 — 무엇을 복사하는지(보이는 글을 포함 · WCAG 2.5.3) */
  accessibleLabel: string
  /** 알림 글의 대상 — 「○○을 복사했습니다」 */
  what: string
}) {
  return (
    <Button
      size="sm"
      variant="outline"
      aria-label={accessibleLabel}
      data-command="copy"
      onPress={async () => {
        if (await copyText(text)) notify.success(tx.boksahaetseupnida(what))
        else notify.danger(tx.boksahajiMothaetseupnida, { timeout: 0 })
      }}
    >
      <CopyIcon aria-hidden className="size-3.5" />
      {label}
    </Button>
  )
}
