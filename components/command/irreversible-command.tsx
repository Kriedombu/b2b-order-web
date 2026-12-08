"use client"

// 되돌릴 수 없는 명령 — 단추 → 확인 창 → 처리 중 → 결과는 목록 위 알림 자리(CommandResultSlot) (backlog 22 · B35)
// 확인 창은 셋을 말한다: 무엇을 · 되돌릴 수 없음 · 그사이 다른 사람이 먼저 할 수 있음
// 같은 시도는 같은 Idempotency-Key(연결 오류 뒤 다시 눌러도 같은 키) · 처리 중에는 창이 닫히지 않는다
// CommandResultProvider 안에서 쓴다. 도메인이 없다 — 무엇을 보내는지는 onConfirm이 정한다
// 창 틀은 공용 확인 창(components/kit/confirm.tsx — × 닫기 · 알림 영역 비우기 · 6차 ④ 3)
import { useState } from "react"
import { Button } from "@heroui/react"

import { ConfirmDialog } from "@/components/kit/confirm"

import { useAttemptKey } from "./attempt"
import { type CommandResult, useCommandResult } from "./command-result"
import {
  componentsCommandIrreversibleCommand as tx,
  common as tc,
} from "@/lib/copy/ko"

export type IrreversibleCommandSlot =
  "trigger" | "dialog" | "body" | "footer" | "keep" | "confirm"

export type IrreversibleCommandProps = {
  /** 단추 문구 */
  label: string
  /** 단추 접근 이름 — 목록 줄마다 무엇인지 붙인다(보이는 문구를 포함해야 한다 · WCAG 2.5.3) */
  accessibleLabel?: string
  /** 확인 창 제목 — 「…할까요?」 */
  title: React.ReactNode
  /** 무엇을 */
  what: React.ReactNode
  /** 되돌릴 수 없음 */
  irreversible?: React.ReactNode
  /** 그사이 다른 사람이 먼저 할 수 있음 */
  race?: React.ReactNode
  confirmLabel: string
  pendingLabel: string
  keepLabel?: string
  /** 보내기 — 결과를 화면 말로. key는 같은 시도면 같다 */
  onConfirm: (key: string) => Promise<CommandResult>
  onSettled?: (result: CommandResult) => void
  variant?: "outline" | "secondary" | "tertiary" | "ghost" | "danger"
  size?: "sm" | "md" | "lg"
  /** 검토 상태(?state=) — 처음 값만 쓴다 */
  review?: { open?: boolean; pending?: boolean }
  classNames?: Partial<Record<IrreversibleCommandSlot, string>>
}

export function IrreversibleCommand({
  label,
  accessibleLabel,
  title,
  what,
  irreversible = tx.hanBeonHamyeonDoedolrilSu,
  race = tx.geusaiDareunSaramiMeonjeo,
  confirmLabel,
  pendingLabel,
  keepLabel = tc.datgi,
  onConfirm,
  onSettled,
  variant = "outline",
  size = "sm",
  review,
  classNames: cx = {},
}: IrreversibleCommandProps) {
  const show = useCommandResult()
  const attempt = useAttemptKey()
  const [open, setOpen] = useState(!!(review?.open || review?.pending))
  const [pending, setPending] = useState(!!review?.pending)

  async function confirm() {
    setPending(true)
    // onConfirm이 던져도 처리 중에 갇히지 않게 — 같은 키로 다시 할 수 있는 오류로 본다
    let result: CommandResult
    try {
      result = await onConfirm(attempt.keyFor("once"))
    } catch {
      result = {
        kind: "error",
        title: tx.cheorihajiMothaetseupnida,
        text: tc.jamsiDwiDasiSidohae2,
        retryable: true,
      }
    }
    attempt.settle(!result.retryable)
    setPending(false)
    setOpen(false)
    // 성공하면 줄이 사라질 수 있다 — 초점을 알림 자리로
    show(result, { focus: result.kind === "success" })
    onSettled?.(result)
  }

  return (
    <ConfirmDialog
      isOpen={open}
      onOpenChange={setOpen}
      pending={pending}
      trigger={
        <Button
          size={size}
          variant={variant}
          aria-label={accessibleLabel}
          data-command="irreversible"
          className={cx.trigger}
        >
          {label}
        </Button>
      }
      title={title}
      body={<div>{what}</div>}
      notes={[irreversible, race]}
      action={confirmLabel}
      pendingLabel={pendingLabel}
      cancel={keepLabel}
      onConfirm={confirm}
      confirmData={{ "data-command": "irreversible-confirm" }}
      classNames={{
        dialog: cx.dialog,
        body: cx.body,
        footer: cx.footer,
        keep: cx.keep,
        confirm: cx.confirm,
      }}
    />
  )
}
