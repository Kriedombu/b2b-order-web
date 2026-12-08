"use client"

// 담당자 동작(검토 도구 — W2 판정 1회차 F8) — 어드민 웹이 없어, 검토하면서 새로 만든 견적 · 주문 · 가입이 「대기」에서 못 나아갔다.
// 시험 약속(x-test-only — testStaffOfferQuote · testStaffConfirmTransfer · testStaffAdvanceOrder · testStaffDecideSignup)을 부르는 단추.
// 검토 모드에서만 그린다(부르는 쪽이 REVIEW_MODE로 거른다 · 일반 빌드에서는 시험 약속이 404) — [data-review-only]는 check:review-off가 일반 빌드에 없음을 본다
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { Button } from "@heroui/react"

import { REVIEW_MODE } from "./mode"

export type StaffAction = {
  label: string
  /** /api/review/ 뒤 주소 */
  path: string
  body?: unknown
}

export function StaffActions({
  title,
  actions,
}: {
  title: string
  actions: StaffAction[]
}) {
  const router = useRouter()
  const [, start] = useTransition()
  const [pending, setPending] = useState<string | null>(null)
  const [note, setNote] = useState("")
  // 부르는 쪽이 거르지 않아도 일반 빌드에서는 그리지 않는다 — 일반 빌드는 로그인할 수 없어 check:review-off가 로그인 뒤 화면의 이 칸을 못 본다
  if (!REVIEW_MODE || !actions.length) return null

  const run = async (a: StaffAction) => {
    setPending(a.label)
    const r = await fetch(`/api/review/${a.path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: a.body === undefined ? undefined : JSON.stringify(a.body),
    })
    const problem = r.ok ? null : await r.json().catch(() => null)
    setPending(null)
    setNote(
      r.ok
        ? `「${a.label}」 했습니다`
        : `「${a.label}」 못 했습니다 — ${problem?.detail ?? r.status}`
    )
    start(() => router.refresh())
  }

  return (
    <aside
      aria-label="검토 도구 — 담당자 동작"
      data-review-only
      data-slot="staff-actions"
      className="flex flex-col gap-3 rounded-(--card-radius) border border-dashed border-separator p-4 text-sm"
    >
      <p className="font-semibold">
        검토 도구 — {title}
        <span className="block text-xs font-normal text-muted">
          어드민 웹 대신 담당자 동작을 흉내 냅니다(검토 모드에서만)
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button
            key={a.label}
            size="sm"
            variant="outline"
            isPending={pending === a.label}
            isDisabled={pending !== null}
            onPress={() => run(a)}
            data-staff={a.label}
          >
            {a.label}
          </Button>
        ))}
      </div>
      <p aria-live="polite" className="text-xs text-muted empty:hidden">
        {note}
      </p>
    </aside>
  )
}
