"use client"

// 확인 창 — 웹 확인 창 여섯(되돌릴 수 없는 명령 · 취소 · 반품 요청 · 환불 계좌 · 탈퇴 · 가입 신청 취소 · 담을 목록 비우기 · 명령 패널)이 같이 쓰는 틀
// (6차 ④ 3 — 2026-11-14 · W8 컴포넌트 교차 점검 1절 3). 바탕은 어드민 components/kit/confirm.tsx ConfirmDanger:
//   × 닫기(「창 닫기」) · Esc · 「닫기」로 닫히고 바깥 누르기로는 닫히지 않는다(폼 창에 친 글을 잃지 않게) · 처리 중에는 어느 것으로도 닫히지 않는다
//   ClearAnnouncer — 처리 단추의 isPending은 react-aria가 알림 영역(live announcer)에 role=img + aria-labelledby(그 단추 id)로 알린다.
//     창이 닫혀 단추가 없어지면 이름 없는 role=img가 남아 axe role-img-alt(웹에서도 실측 — 「요청 거두기」 뒤 2개) — 창 내용이 사라질 때 assertive 줄을 비운다
//   바깥 제어로 연 창(트리거 단추 없음)은 닫힌 뒤 연 자리(opener)로 초점을 돌려준다(refocusAfterDialog — 연 자리가 사라졌으면 본문 #main)
// 그 위에 웹 꼴: 위험 · 경고 · 강조 아이콘 · 본문 아래 점 목록(notes — 되돌릴 수 없음 · 그사이 다른 사람이 먼저 할 수 있음 같은 줄) ·
//   처리 중 글(pendingLabel — Spinner와 함께) · 폼 창(onSubmit — 창 내용을 form으로 감싸고 확인 단추가 제출) · 시도 키는 쓰는 쪽(useAttemptKey)
import { useEffect, useState, type ReactNode } from "react"
import { AlertDialog, Button, Spinner } from "@heroui/react"
// react-aria-components Button(HeroUI 3.2.6 → react-aria 3.52)이 쓰는 같은 알림 영역 모듈(공개 하위 경로 react-aria/* — 판을 올리면 typecheck가 잡는다)
import { clearAnnouncer } from "react-aria/private/live-announcer/LiveAnnouncer"

import { cn } from "@/lib/utils"
import { common as tc } from "@/lib/copy/ko"

/** 창 내용이 사라질 때 react-aria 알림 영역의 assertive 줄을 비운다 — 닫힌 창의 단추를 가리키던 「진행 중」 알림(이름 없는 role=img)이 남지 않게 */
function ClearAnnouncer() {
  useEffect(() => () => clearAnnouncer("assertive"), [])
  return null
}

export type ConfirmSlot = "dialog" | "body" | "footer" | "keep" | "confirm"

export type ConfirmDialogProps = {
  /** 여는 단추 — 있으면 그 단추가 연다(닫히면 react-aria가 초점을 돌려준다) */
  trigger?: ReactNode
  /** 바깥이 열고 닫는다(트리거가 없을 때 · 폼 흐름) */
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** 제목 — 질문 */
  title: ReactNode
  /** 본문(무엇을 · 폼 칸) */
  body?: ReactNode
  /** 본문 아래 점 목록(되돌릴 수 없음 · 그사이 다른 사람이 먼저 할 수 있음 …) */
  notes?: ReactNode[]
  /** 머리 아이콘 — 없으면 null */
  icon?: "danger" | "warning" | "accent" | null
  size?: "sm" | "md"
  /** 확인 단추 글 — 동사 */
  action: ReactNode
  /** 처리 중 확인 단추 글(Spinner와 함께) — 없으면 action 그대로(CSS 처리 중 표시) */
  pendingLabel?: ReactNode
  /** 닫는 단추 글(기본 「닫기」) */
  cancel?: ReactNode
  /** 확인 단추 색 — 되돌릴 수 없는 일은 danger(기본), 아니면 primary */
  tone?: "danger" | "primary"
  /** 처리 중(쓰는 쪽이 정함) — 없으면 onConfirm이 돌려준 약속이 끝날 때까지 */
  pending?: boolean
  /** 확인을 눌렀을 때(폼 창이면 onSubmit) */
  onConfirm?: () => Promise<unknown> | void
  /** 폼 창 — 창 내용을 form(noValidate)으로 감싸고 확인 단추가 제출한다 */
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void
  /** 바깥 제어로 닫힌 뒤 연 자리로 초점(기본 켬 — 쓰는 쪽이 초점을 따로 옮기면 끈다) */
  refocus?: boolean
  /** 확인 단추에 붙일 data-* (흐름 시험의 손잡이) */
  confirmData?: Record<`data-${string}`, string>
  /** 확인 단추를 막음(아직 보낼 수 없는 폼 창 — 7차 다시 요청 창) */
  confirmDisabled?: boolean
  classNames?: Partial<Record<ConfirmSlot, string>>
}

export function ConfirmDialog({
  trigger,
  isOpen,
  onOpenChange,
  title,
  body,
  notes,
  icon = "danger",
  size = "sm",
  action,
  pendingLabel,
  cancel = tc.datgi,
  tone = "danger",
  pending,
  onConfirm,
  onSubmit,
  refocus = true,
  confirmData,
  confirmDisabled = false,
  classNames: cx = {},
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false)
  const working = pending ?? busy
  // 바깥 제어로 연 창 — 연 자리를 기억했다가 닫힌 뒤 돌려준다. 여는 그림(render)에서 잡는다 — 효과(effect)에서는 이미 창 안으로 초점이 옮겨 있다
  // (자식 효과가 먼저 돈다 — 실측: 효과에서 잡으면 창이 잡혀 닫힌 뒤 #main으로 갔다). 바깥 값이 바뀔 때 그리는 중에 맞춘다(React 문서 「props가 바뀔 때 상태 맞추기」)
  const [seenOpen, setSeenOpen] = useState(isOpen)
  const [opener, setOpener] = useState<HTMLElement | null>(null)
  if (seenOpen !== isOpen) {
    setSeenOpen(isOpen)
    if (isOpen && typeof document !== "undefined") {
      const a = document.activeElement
      setOpener(a instanceof HTMLElement && a !== document.body ? a : null)
    }
  }
  useEffect(() => {
    if (trigger || !refocus || isOpen !== false || !opener) return
    refocusAfterDialog(opener)
  }, [isOpen, opener, trigger, refocus])

  const confirmButton = (
    <Button
      type={onSubmit ? "submit" : "button"}
      variant={tone}
      isPending={working}
      isDisabled={confirmDisabled && !working}
      onPress={
        onSubmit
          ? undefined
          : async () => {
              if (working) return
              const r = onConfirm?.()
              if (pending === undefined && r instanceof Promise) {
                setBusy(true)
                try {
                  await r
                } catch {
                  // 열린 채 둔다 — 이유는 쓰는 쪽이 본문으로 보인다
                } finally {
                  setBusy(false)
                }
              }
            }
      }
      className={cx.confirm}
      {...confirmData}
    >
      {working && pendingLabel ? (
        <>
          <Spinner aria-hidden size="sm" color="current" />
          {pendingLabel}
        </>
      ) : (
        action
      )}
    </Button>
  )

  const content = (
    <>
      <ClearAnnouncer />
      <AlertDialog.CloseTrigger
        aria-label={tc.changDatgi}
        isDisabled={working}
        className="end-3 top-3 size-8 rounded-(--radius)"
      />
      <AlertDialog.Header>
        {icon && <AlertDialog.Icon status={icon} />}
        <AlertDialog.Heading className="pe-8">{title}</AlertDialog.Heading>
      </AlertDialog.Header>
      {(body || notes?.length) && (
        <AlertDialog.Body className={cx.body}>
          {body}
          {!!notes?.length && (
            <ul className="mt-3 flex list-disc flex-col gap-1 ps-5 text-sm">
              {notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}
        </AlertDialog.Body>
      )}
      <AlertDialog.Footer className={cx.footer}>
        <Button
          slot="close"
          variant="tertiary"
          isDisabled={working}
          className={cx.keep}
        >
          {cancel}
        </Button>
        {confirmButton}
      </AlertDialog.Footer>
    </>
  )

  // 제어 props는 줄 때만 — isOpen={undefined}를 넘기면 제어 모드로 읽힐 수 있다
  return (
    <AlertDialog
      {...(isOpen !== undefined
        ? {
            isOpen,
            onOpenChange: (v: boolean) => {
              if (!working) onOpenChange?.(v)
            },
          }
        : {})}
    >
      {trigger}
      {/* 바깥 누르기로는 닫히지 않는다(어드민 ConfirmDanger) · Esc는 처리 중 빼고 — HeroUI 3.2.6 AlertDialog는 Esc 닫기가 기본으로 꺼져 있다(backlog 48) */}
      <AlertDialog.Backdrop
        isDismissable={false}
        isKeyboardDismissDisabled={working}
      >
        <AlertDialog.Container size={size}>
          <AlertDialog.Dialog
            className={cn("rounded-(--card-radius)", cx.dialog)}
          >
            {onSubmit ? (
              <form noValidate onSubmit={onSubmit} className="contents">
                {content}
              </form>
            ) : (
              content
            )}
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </AlertDialog>
  )
}

/** 열린 메뉴(role=menu)가 다 닫힌 뒤에 fn — 몇 프레임 기다린다(20프레임 넘으면 그냥 연다). 돌려준 함수로 취소.
 *  메뉴 항목에서 확인 창을 열 때: afterMenusClose(() => setOpen(true)) — 메뉴와 창이 겹쳐 초점이 꼬이지 않게(어드민 꼴) */
export function afterMenusClose(fn: () => void): () => void {
  let tries = 0
  let raf = requestAnimationFrame(function tick() {
    if (!document.querySelector('[role="menu"]') || tries++ > 20) fn()
    else raf = requestAnimationFrame(tick)
  })
  return () => cancelAnimationFrame(raf)
}

/** 확인 창이 다 닫힌 뒤 연 자리(opener)로 초점 — 창이 닫히며 react-aria가 초점을 되돌리는 동작에 밀리지 않게, 열린 창(알림 제외)이 없어질 때까지
 *  기다렸다가 주고 다음 프레임에 한 번 더 본다. opener가 사라졌으면 본문(#main)으로 */
export function refocusAfterDialog(opener: HTMLElement | null): void {
  let tries = 0
  const target = () =>
    opener?.isConnected ? opener : document.getElementById("main")
  requestAnimationFrame(function tick() {
    const open = document.querySelector(
      '[role="alertdialog"]:not(.toast-region *)'
    )
    if (open && tries++ < 60) {
      requestAnimationFrame(tick)
      return
    }
    target()?.focus()
    requestAnimationFrame(() => {
      const el = target()
      if (el && document.activeElement !== el && tries++ < 64) el.focus()
    })
  })
}
