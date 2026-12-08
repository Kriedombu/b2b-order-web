"use client"

// 검토 막대의 시계 도구(W1 단위 11 — 시간 규칙) — 목 시계를 옮겨 화면에서 시간 규칙을 본다:
// 입금 · 카드 결제 기한 자동 취소(A10 · A27 · A40) · 견적 유효기한(A8) · 반품 기한(A32). 시험 약속(x-test-only) testSetClock · testRunExpireJob을 부른다
// 시계를 옮기면 기한 작업도 바로 돌린다 — 실제로는 서버가 몇 분마다 도는 작업이라 시간이 지나면 저절로 취소된다(W2 판정 1회차 9번 —
// 시계만 옮기고 작업을 따로 누르게 했더니 「기간 지나도 계속 결제 대기」로 보였다). 검토 모드에서만 그린다(검토 막대 안)
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"

import { kstDateTime } from "@/components/order/format"
import { cn } from "@/lib/utils"

const control =
  "h-8 min-w-0 rounded-md border border-white/40 bg-zinc-800 px-2 text-sm text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"

const post = (path: string, body?: unknown) =>
  fetch(`/api/review/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

export function ClockTools({
  now,
  shiftDays,
}: {
  now: string
  shiftDays: number
}) {
  const router = useRouter()
  const [, start] = useTransition()
  const [note, setNote] = useState("")

  /** 시계를 옮기고(되돌리고) 기한 작업을 돌린다 — 알림은 「○일 옮김 · 자동 취소 ○건」 */
  const move = async (body: { shiftDays?: number }, done: string) => {
    const clock = await post("clock", body)
    const job = clock.ok ? await post("jobs/expire-transfers") : null
    const canceled = job?.ok
      ? ((await job.json().catch(() => null))?.canceled as number | undefined)
      : undefined
    setNote(
      !clock.ok || !job?.ok
        ? `실패(${clock.ok ? job?.status : clock.status})`
        : `${done}${canceled ? ` · 자동 취소 ${canceled}건` : ""}`
    )
    start(() => router.refresh())
  }

  return (
    <div
      role="group"
      aria-label="목 시계"
      data-slot="clock-tools"
      className="flex flex-wrap items-center gap-2"
    >
      <span className="text-white/80">
        시계{" "}
        <span data-slot="clock-now" className="text-white tabular-nums">
          {kstDateTime(now)}
        </span>
        {shiftDays !== 0 && (
          <span className="text-amber-300">
            {" "}
            ({shiftDays > 0 ? "+" : ""}
            {shiftDays}일)
          </span>
        )}
      </span>
      <button
        type="button"
        className={control}
        onClick={() => move({ shiftDays: 1 }, "하루 옮김")}
      >
        +1일
      </button>
      <button
        type="button"
        className={control}
        onClick={() => move({ shiftDays: 7 }, "7일 옮김")}
      >
        +7일
      </button>
      <button
        type="button"
        className={cn(control, shiftDays === 0 && "hidden")}
        onClick={() => move({}, "실제 시각으로")}
      >
        시계 되돌리기
      </button>
      <span aria-live="polite" className="text-white/80">
        {note}
      </span>
    </div>
  )
}
