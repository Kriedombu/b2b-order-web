"use client"

// 결과 알림 자리 — 명령의 결과를 목록 위에 남긴다 (backlog 22 · B35)
// 명령한 줄은 목록에서 사라질 수 있다(취소 → 목록에서 빠짐). 그래서 결과는 줄 안이 아니라 목록 위 자리(Slot)에 둔다.
// Provider가 값을 들고, 명령(IrreversibleCommand 등)은 useCommandResult()로 채우고, Slot이 aria-live로 읽어 준다.
// 명령한 단추가 사라질 때는 focus: true — 초점이 문서 처음(body)으로 떨어지지 않게 알림 자리로 옮긴다
import { createContext, useContext, useEffect, useRef, useState } from "react"
import { Alert } from "@heroui/react"

import { cn } from "@/lib/utils"

export type CommandResult = {
  kind: "success" | "error"
  title: React.ReactNode
  /** 이유 + 다음에 할 일 */
  text?: React.ReactNode
  /** 연결 오류 등 — 같은 시도(같은 Idempotency-Key)로 다시 할 수 있다 */
  retryable?: boolean
  /** 다음에 할 일 링크(예: 「화면 새로 고침」) */
  action?: React.ReactNode
}

type Show = (r: CommandResult | null, opts?: { focus?: boolean }) => void
type Value = { result: CommandResult | null; focusTick: number }

const ShowResult = createContext<Show>(() => {})
const ResultValue = createContext<Value>({ result: null, focusTick: 0 })

export function CommandResultProvider({
  initial = null,
  children,
}: {
  /** 검토 상태(?state=)로 미리 채울 때 */
  initial?: CommandResult | null
  children: React.ReactNode
}) {
  const [value, setValue] = useState<Value>({ result: initial, focusTick: 0 })
  const show: Show = (result, opts) =>
    setValue((v) => ({
      result,
      focusTick: opts?.focus ? v.focusTick + 1 : v.focusTick,
    }))
  return (
    <ShowResult.Provider value={show}>
      <ResultValue.Provider value={value}>{children}</ResultValue.Provider>
    </ShowResult.Provider>
  )
}

/** 결과를 알림 자리에 놓는다(null이면 비운다) */
export function useCommandResult() {
  return useContext(ShowResult)
}

/** 알림 자리 — 목록 위에 둔다. 늘 있어야 바뀔 때 읽힌다(aria-live). 비었으면 흐름에서 빠진다 */
export function CommandResultSlot({
  className,
  alertClassName,
}: {
  className?: string
  alertClassName?: string
}) {
  const { result: v, focusTick } = useContext(ResultValue)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!focusTick) return
    // 확인 창이 닫히며 초점을 단추로 돌려준 뒤에 옮긴다
    const id = requestAnimationFrame(() => ref.current?.focus())
    return () => cancelAnimationFrame(id)
  }, [focusTick])
  return (
    <div
      ref={ref}
      tabIndex={-1}
      aria-live="polite"
      aria-atomic="true"
      data-slot="command-result-slot"
      className={cn("rounded-2xl outline-none empty:absolute", className)}
    >
      {v && (
        <Alert
          status={v.kind === "success" ? "success" : "danger"}
          data-command="result"
          data-result={v.kind}
          className={alertClassName}
        >
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{v.title}</Alert.Title>
            {v.text && <Alert.Description>{v.text}</Alert.Description>}
            {v.action && <div className="mt-1 text-sm">{v.action}</div>}
          </Alert.Content>
        </Alert>
      )}
    </div>
  )
}
