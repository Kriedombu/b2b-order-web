"use client"

// U25 문의하기 — 제목(2~80자) · 내용(5~2000자) · 붙인 상품 · 주문(A23 — 상세 · 주문 상세의 「문의하기」가 주소로 넘긴다)
// 칸은 처음 값만 주는 칸 · 보내기는 한 시도 한 키(두 번 눌러도 문의 하나) · 성공하면 그 문의로(?new=1 — 맨 위 알림)
import { useRef, useState, useSyncExternalStore } from "react"
import { Alert, Button } from "@heroui/react"

import { useAttemptKey } from "@/components/command/attempt"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { FormField, fieldsOf, focusFirst } from "@/components/kit/form-field"
import { createInquiry, isRetryable } from "@/lib/api/client"
import { componentsSupportInquiryForm as tx, common as tc } from "@/lib/copy/ko"

const noop = () => () => {}
/** 떠날 때 안내를 켜는 칸 — 제목 · 내용(6차 결과) */
const INQUIRY_DRAFT = ["subject", "body"] as const

export function InquiryForm({
  productId,
  orderId,
  subject,
  body: bodyDraft = "",
}: {
  productId: string | null
  orderId: string | null
  /** 붙인 것에서 만든 제목 처음 값 */
  subject: string
  /** 내용 처음 값(견적에서 온 문의 — 품목 · 이유) */
  body?: string
}) {
  const ready = useSyncExternalStore(
    noop,
    () => true,
    () => false
  )
  const attempt = useAttemptKey()
  const formRef = useRef<HTMLFormElement>(null)
  // 떠날 때 안내(6차 결과 — 초안 저장 대신)
  const draft = useLeaveGuard(formRef, INQUIRY_DRAFT)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState<{
    title: string
    text?: string
    retry: boolean
  } | null>(null)

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (pending) return
    const get = fieldsOf(e.currentTarget)
    const body = {
      subject: get("subject"),
      body: get("body"),
      productId,
      orderId,
    }
    const errs: Record<string, string> = {}
    if (body.subject.length < 2) errs.subject = tx.jemokeul2jaIsangIpryeokhae
    if (body.body.length < 5) errs.body = tx.naeyongeul5jaIsang
    setErrors(errs)
    if (focusFirst(e.currentTarget, errs)) return
    setPending(true)
    setNotice(null)
    const r = await createInquiry(body, attempt.keyFor(JSON.stringify(body)))
    attempt.settle(r.ok || !isRetryable(r))
    if (r.ok) {
      draft.done(`/my/inquiries/${r.data.id}?new=1`)
      return
    }
    setPending(false)
    setNotice({
      title: r.problem.title,
      text: r.problem.detail,
      retry: isRetryable(r),
    })
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={submit}
      aria-label={tc.munuihagi}
      className="flex flex-col gap-4"
    >
      <div aria-live="polite" className="empty:hidden">
        {notice && (
          <Alert status="danger" data-slot="form-alert">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{notice.title}</Alert.Title>
              {notice.text && (
                <Alert.Description>{notice.text}</Alert.Description>
              )}
            </Alert.Content>
          </Alert>
        )}
      </div>
      <FormField
        name="subject"
        label={tx.jemok}
        maxLength={80}
        defaultValue={subject}
        error={errors.subject}
      />
      <FormField
        name="body"
        label={tx.naeyong}
        multiline
        rows={8}
        maxLength={2000}
        defaultValue={bodyDraft}
        description={tx.n2000jakkajiGyugyeokSuryang}
        error={errors.body}
      />
      <Button
        type="submit"
        size="lg"
        isPending={pending}
        isDisabled={!ready}
        className="self-start"
        data-slot="inquiry-submit"
      >
        {notice?.retry ? tc.dasiSido : tc.munuihagi}
      </Button>
    </form>
  )
}
