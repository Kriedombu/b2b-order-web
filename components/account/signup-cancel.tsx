"use client"

// 가입 신청 취소(계약 1.10.0 cancelSignup · 정책 ⑬) — 승인 대기 · 반려 계정만 · 비밀번호 없이 지금 세션으로. 되돌릴 수 없는 명령 — 확인 창(검수 4-5)
// 되면 서버가 세션을 지운다 — 담을 목록도 지우고 첫 화면으로 + 알림(6차 고침 22 — 전: 가입 화면 /signup?canceled=1 맨 위 한 줄 · 결정 ⑨ 다시 가입 안내)
// 거절(409 NOT_PENDING — 그 사이 승인 · 반려가 바뀜)은 알림 + 화면을 다시 읽는다. 끊기면 「다시 시도」(같은 키)
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Alert, Button } from "@heroui/react"

import { useAttemptKey } from "@/components/command/attempt"
import { ConfirmDialog } from "@/components/kit/confirm"
import { notify } from "@/components/kit/notify"
import { forgetPicks } from "@/components/product/pick-store"
import { cancelSignup, isRetryable } from "@/lib/api/client"
import {
  componentsAccountSignupCancel as tx,
  common as tc,
} from "@/lib/copy/ko"

type Result = { title: string; text?: string; retry: boolean } | null

export function SignupCancel({ company }: { company: string }) {
  const router = useRouter()
  const attempt = useAttemptKey()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState<Result>(null)

  const confirm = async () => {
    if (pending) return
    setPending(true)
    const r = await cancelSignup(attempt.keyFor("cancel"))
    attempt.settle(r.ok || !isRetryable(r))
    setPending(false)
    setOpen(false)
    if (r.ok) {
      forgetPicks()
      notify.success(tx.gaipSincheongeul)
      router.replace("/")
      return router.refresh()
    }
    setResult({
      title: r.problem.title,
      text: r.problem.detail,
      retry: isRetryable(r),
    })
    if (!isRetryable(r)) router.refresh()
  }

  return (
    <section
      aria-labelledby="signup-cancel-title"
      className="flex flex-col gap-3"
    >
      <h2 id="signup-cancel-title" className="text-lg font-bold">
        {tx.gaipSincheongChwiso}
      </h2>
      <p className="text-sm break-keep text-muted">{tx.georaecheoroGaiphaji}</p>
      <div aria-live="polite" className="empty:hidden">
        {result && (
          <Alert status="danger" data-slot="form-result" data-result="error">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{result.title}</Alert.Title>
              {result.text && (
                <Alert.Description>{result.text}</Alert.Description>
              )}
            </Alert.Content>
          </Alert>
        )}
      </div>
      <Button
        variant="outline"
        className="self-start"
        data-slot="signup-cancel"
        onPress={() => {
          setResult(null)
          setOpen(true)
        }}
      >
        {result?.retry ? tc.dasiSido : tx.gaipSincheongChwiso}
      </Button>
      <ConfirmDialog
        isOpen={open}
        onOpenChange={(next) => {
          if (!next) setOpen(false)
        }}
        pending={pending}
        onConfirm={confirm}
        action={tx.sincheongChwiso}
        pendingLabel={tx.chwisohaneunJung}
        confirmData={{ "data-slot": "signup-cancel-confirm" }}
        title={<>{tx.gaipSincheongeul2}</>}
        body={
          <>
            <p>
              {company}
              {tx.uiGeoraecheoGaip}
            </p>
            <ul className="mt-3 flex list-disc flex-col gap-1 ps-5 text-sm">
              <li>{tx.hanBeonHamyeonDoedolrilSu}</li>
              <li>{tx.gateunImeil}</li>
            </ul>
          </>
        }
        icon="danger"
      />
    </section>
  )
}
