"use client"

// U21 로그인 · U22 비밀번호 재설정(요청 · 새 비밀번호) — 칸은 처음 값만 주는 칸(components/kit/form-field.tsx)
// - 로그인: 성공하면 원래 가려던 곳(?next= — 같은 사이트 주소만 · 검수 2-3)으로 옮긴 뒤 화면을 다시 읽어 머리글이 따라온다
//   승인 전 계정은 가려던 곳이 없으면 가입 상태 화면(F가-05)
//   틀림 · 시도 초과(retryAfter 분 — 검수 7-7)는 칸 위 알림. 끊김은 「다시 시도」
//   정지 · 탈퇴(계약 1.10.0 · 비밀번호가 맞을 때만 403)는 문구 원본 글 + 다음 길 — 정지는 고객센터(정지 사유 · 해제 문의), 탈퇴는 「가입하기」(같은 사업자로 다시 — 결정 ⑨)
// - 재설정 요청: 없는 이메일이어도 같은 안내(가입 여부를 드러내지 않음)
// - 새 비밀번호: 토큰 만료 · 이미 씀은 다시 요청 링크
import { useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { Alert, Button } from "@heroui/react"

import { useAttemptKey } from "@/components/command/attempt"
import { FormField, fieldsOf, focusFirst } from "@/components/kit/form-field"
import {
  confirmPasswordReset,
  isRetryable,
  login,
  newIdempotencyKey,
  requestPasswordReset,
} from "@/lib/api/client"
import { SupportContact } from "@/components/support/contact"
import { siteConfig } from "@/lib/site"
import { componentsAccountAuthForms as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

const noop = () => () => {}
const useReady = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false
  )
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

type Notice = {
  title: string
  text?: string
  retry?: boolean
  /** 거절 코드 — 알림 밑 링크를 고른다(로그인) */
  code?: string
} | null

/** 로그인 거절 밑 다음 길 — 정지는 고객센터 · 탈퇴는 가입하기 · 그 밖(틀림 · 시도 초과)은 비밀번호 재설정 */
function LoginNext({ code }: { code?: string }) {
  if (code === "ACCOUNT_SUSPENDED") {
    const support = siteConfig.support ?? {
      title: tc.gogaeksenteo,
      href: "/faq",
    }
    // 정지 계정은 로그인 403 그대로(1.11.0 마 · 고를 것 ① 기본값 — 제한 세션 없음) — 알림에 전화 · 이메일을 직접 보이고 고객센터로
    return (
      <>
        <SupportContact compact className="mt-1 text-sm break-keep" />
        <TextLink href={support.href} className="mt-1">
          {support.title}
        </TextLink>
      </>
    )
  }
  if (code === "ACCOUNT_WITHDRAWN")
    return (
      <TextLink href="/signup" className="mt-1">
        {tx.gaiphagi}
      </TextLink>
    )
  return (
    <TextLink href="/password-reset" className="mt-1">
      {tc.bimilbeonhoJaeseoljeong}
    </TextLink>
  )
}

function FormAlert({
  notice,
  status = "danger",
  children,
}: {
  notice: Notice
  status?: "danger" | "success"
  children?: React.ReactNode
}) {
  return (
    <div aria-live="polite" className="empty:hidden">
      {notice && (
        <Alert status={status} data-slot="form-alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{notice.title}</Alert.Title>
            {notice.text && (
              <Alert.Description>{notice.text}</Alert.Description>
            )}
            {children}
          </Alert.Content>
        </Alert>
      )}
    </div>
  )
}

export function LoginForm({ next }: { next: string }) {
  const router = useRouter()
  const ready = useReady()
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (pending) return
    const form = e.currentTarget
    const get = fieldsOf(form)
    const email = get("email")
    const password = String(new FormData(e.currentTarget).get("password") ?? "")
    const errs: Record<string, string> = {}
    if (!isEmail(email)) errs.email = tc.imeileulHwakinhaeJusipsio
    if (!password) errs.password = tx.bimilbeonhoreulIpryeokhae
    setErrors(errs)
    if (focusFirst(e.currentTarget, errs)) return
    setPending(true)
    setNotice(null)
    const r = await login(email, password, newIdempotencyKey())
    if (r.ok) {
      // 승인 전(대기 · 반려) 계정은 가려던 곳이 없으면(기본 「/」) 가입 상태 화면으로(W8 개선 F가-05 — 첫 화면에서 상태를 다시 찾지 않게)
      const to =
        next === "/" && r.data.status !== "approved" ? "/my/status" : next
      router.replace(to)
      return router.refresh()
    }
    setPending(false)
    // 서버가 거절하면 비밀번호 칸을 비운다(W8 개선 F가-09 — 틀린 비밀번호가 칸에 남지 않게 · 이메일은 그대로). 끊김(다시 시도)은 그대로
    if (!isRetryable(r)) {
      const pw = form.querySelector<HTMLInputElement>("[name=password]")
      if (pw) pw.value = ""
    }
    const p = r.problem
    const wait =
      "retryAfter" in p && typeof p.retryAfter === "number"
        ? Math.max(1, Math.ceil(p.retryAfter / 60))
        : null
    setNotice({
      title: p.title,
      text:
        p.code === "TOO_MANY_ATTEMPTS" && wait
          ? tx.bunDwiDasiSidohaeJusipsio(wait)
          : p.detail,
      retry: isRetryable(r),
      code: p.code,
    })
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label={tc.rogeuin}
      data-form="login"
      className="flex flex-col gap-4"
    >
      <FormAlert notice={notice}>
        {notice && !notice.retry && <LoginNext code={notice.code} />}
      </FormAlert>
      <FormField
        quiet
        name="email"
        label={tx.imeil}
        type="email"
        autoComplete="username"
        inputMode="email"
        error={errors.email}
      />
      <FormField
        quiet
        name="password"
        label={tx.bimilbeonho}
        type="password"
        autoComplete="current-password"
        error={errors.password}
      />
      <Button
        type="submit"
        size="lg"
        fullWidth
        isPending={pending}
        isDisabled={!ready}
        data-slot="login-submit"
      >
        {notice?.retry ? tc.dasiSido : tc.rogeuin}
      </Button>
    </form>
  )
}

export function ResetRequestForm() {
  const ready = useReady()
  const attempt = useAttemptKey()
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (pending) return
    const email = fieldsOf(e.currentTarget)("email")
    if (!isEmail(email)) {
      setError(tc.imeileulHwakinhaeJusipsio)
      e.currentTarget.querySelector<HTMLElement>("[name=email]")?.focus()
      return
    }
    setError(undefined)
    setPending(true)
    setNotice(null)
    const r = await requestPasswordReset(email, attempt.keyFor(email))
    attempt.settle(r.ok || !isRetryable(r))
    setPending(false)
    if (r.ok) setSent(true)
    else
      setNotice({
        title: r.problem.title,
        text: r.problem.detail,
        retry: isRetryable(r),
      })
  }

  if (sent)
    return (
      <Alert status="success" data-slot="reset-sent">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.meileulHwakinhaeJusipsio}</Alert.Title>
          <Alert.Description>{tx.gaipdoenImeilimyeon}</Alert.Description>
        </Alert.Content>
      </Alert>
    )

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label={tx.bimilbeonhoJaeseoljeong}
      className="flex flex-col gap-4"
    >
      <FormAlert notice={notice} />
      <FormField
        quiet
        name="email"
        label={tx.gaiphanImeil}
        type="email"
        autoComplete="email"
        inputMode="email"
        error={error}
      />
      <Button
        type="submit"
        size="lg"
        fullWidth
        isPending={pending}
        isDisabled={!ready}
      >
        {notice?.retry ? tc.dasiSido : tx.jaeseoljeongRingkeuBatgi}
      </Button>
    </form>
  )
}

export function ResetConfirmForm({ token }: { token: string }) {
  const ready = useReady()
  const attempt = useAttemptKey()
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (pending) return
    const fd = new FormData(e.currentTarget)
    const password = String(fd.get("password") ?? "")
    const again = String(fd.get("again") ?? "")
    const errs: Record<string, string> = {}
    if (password.length < 8) errs.password = tc.n8jaIsangIpryeokhaeJusipsio
    else if (password !== again) errs.again = tc.bimilbeonhogaIlchihaji
    setErrors(errs)
    if (focusFirst(e.currentTarget, errs)) return
    setPending(true)
    setNotice(null)
    const r = await confirmPasswordReset(
      token,
      password,
      attempt.keyFor(password)
    )
    attempt.settle(r.ok || !isRetryable(r))
    setPending(false)
    if (r.ok) setDone(true)
    else
      setNotice({
        title: r.problem.title,
        text: r.problem.detail,
        retry: isRetryable(r),
      })
  }

  if (done)
    return (
      <Alert status="success" data-slot="reset-done">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.bimilbeonhoreul}</Alert.Title>
          <Alert.Description>{tx.dareunGigieseodoModu}</Alert.Description>
          <TextLink href="/login" className="mt-1">
            {tc.rogeuin}
          </TextLink>
        </Alert.Content>
      </Alert>
    )

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label={tx.saeBimilbeonho}
      className="flex flex-col gap-4"
    >
      <FormAlert notice={notice}>
        {notice && !notice.retry && (
          <TextLink href="/password-reset" className="mt-1">
            {tx.jaeseoljeongRingkeuDasi}
          </TextLink>
        )}
      </FormAlert>
      <FormField
        quiet
        name="password"
        label={tx.saeBimilbeonho}
        type="password"
        autoComplete="new-password"
        description={tc.n8jaIsang}
        error={errors.password}
      />
      <FormField
        quiet
        name="again"
        label={tx.saeBimilbeonhoHwakin}
        type="password"
        autoComplete="new-password"
        error={errors.again}
      />
      <Button
        type="submit"
        size="lg"
        fullWidth
        isPending={pending}
        isDisabled={!ready}
      >
        {notice?.retry ? tc.dasiSido : tc.bimilbeonhoByeongyeong}
      </Button>
    </form>
  )
}
