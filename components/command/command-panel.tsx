"use client"

// 명령 패널 — 고르기 → 옵션 → 확인 창 → 처리 중 → 결과 (backlog 21 · B34)
//   결과: 성공 · 성공 + 경고 · 거절 · 연결 오류 + 다시 시도
// - 막힌 선택지는 꺼지고 이유 줄이 남는다. 이유(미리 알림)는 서버가 계산한 것을 쓰는 쪽이 화면 말로 바꿔 넘긴다(blockedReason)
// - 처음에는 열린 첫 선택지를 고른다. 모두 막혔으면 아무것도 고르지 않는다(위 안내 notice가 까닭을 말한다 · backlog 46)
// - 같은 시도는 같은 Idempotency-Key(attempt.ts) — 확인을 두 번 눌러도, 연결 오류 뒤 다시 시도해도 서버에서는 한 번
// - 결과는 패널 위 알림 자리(aria-live)에 남는다. 확인 창은 처리 중에 닫히지 않는다
// - 모양은 안쪽 칸마다 classNames로 바꾼다(backlog 28 · B42). 도메인이 없다 — 무엇을 보내는지는 onSubmit이 정한다
import { useId, useState } from "react"
import {
  Alert,
  Button,
  Description,
  Label,
  Radio,
  RadioGroup,
  Spinner,
  ToggleButton,
  ToggleButtonGroup,
} from "@heroui/react"

import { cn } from "@/lib/utils"

import { ConfirmDialog } from "@/components/kit/confirm"
import { useAttemptKey } from "./attempt"
import {
  componentsCommandCommandPanel as tx,
  common as tc,
} from "@/lib/copy/ko"

export type CommandChoice = {
  id: string
  /** 선택지 이름(한 줄) */
  label: React.ReactNode
  /** 보조 줄 — 상태 등 */
  detail?: React.ReactNode
  /** 있으면 이 선택지는 꺼지고 이 이유가 보인다 */
  blockedReason?: React.ReactNode
}

export type CommandOption = {
  id: string
  label: string
  detail?: React.ReactNode
  blockedReason?: React.ReactNode
}

export type CommandSelection = { choice: string; option: string | null }

export type CommandOutcome =
  | {
      kind: "success"
      title: React.ReactNode
      text?: React.ReactNode
      /** 성공 + 경고 — 예: 이번 명령으로 한도에 닿음 */
      warning?: React.ReactNode
      action?: React.ReactNode
    }
  | {
      kind: "rejected"
      title: React.ReactNode
      /** 이유 + 다음에 할 일 */
      text: React.ReactNode
      action?: React.ReactNode
    }
  | {
      /** 연결 오류 등 — 같은 키로 다시 시도한다 */
      kind: "error"
      title: React.ReactNode
      text: React.ReactNode
    }

export type CommandPanelSlot =
  | "root"
  | "heading"
  | "outcome"
  | "notice"
  | "choices"
  | "choice"
  | "reason"
  | "options"
  | "option"
  | "summary"
  | "submit"
  | "dialog"
  | "dialogBody"
  | "dialogFooter"

export type CommandPanelProps = {
  /** 칸 제목. null이면 제목 없이 label을 접근 이름으로 */
  heading?: React.ReactNode | null
  label?: string
  /** 고르기 */
  choiceLabel: React.ReactNode
  choices: CommandChoice[]
  defaultChoice?: string
  /** 옵션 — 없으면 옵션 칸이 없다 */
  optionLabel?: React.ReactNode
  options?: CommandOption[]
  /** 라디오 · 두 칸 토글 */
  optionControl?: "radio" | "toggle"
  defaultOption?: string
  /** 고른 것 요약 — 보내기 전에 무엇이 일어날지 */
  summary?: (sel: CommandSelection) => React.ReactNode
  /** 고를 수 있는 선택지가 하나도 없을 때 위에 보이는 안내(쓰는 쪽이 이유 + 다음에 할 일로) */
  notice?: React.ReactNode
  submitLabel: string
  /** 지금 고른 것으로는 할 수 없을 때 단추 문구 */
  blockedSubmitLabel?: string
  confirm: {
    title: React.ReactNode
    body: (sel: CommandSelection) => React.ReactNode
    confirmLabel: string
    pendingLabel: string
    cancelLabel?: string
  }
  /** 보내기 — 결과를 화면 말로 돌려준다. key는 같은 시도면 같다 */
  onSubmit: (sel: CommandSelection, key: string) => Promise<CommandOutcome>
  /** 결과가 나온 뒤(새로 고침 등) */
  onSettled?: (outcome: CommandOutcome) => void
  retryLabel?: string
  /** 검토 상태(?state=) — 처음 값만 쓴다. 상태가 바뀌면 쓰는 쪽이 key로 다시 그린다 */
  review?: {
    open?: boolean
    pending?: boolean
    outcome?: CommandOutcome | null
  }
  classNames?: Partial<Record<CommandPanelSlot, string>>
  id?: string
}

/** 처음 고른 것 — 열린 첫 선택지. 모두 막혔으면 없음(막힌 것을 고른 채로 두면 고른 표시가 「이것으로 할 수 있다」로 읽힌다) */
const firstOpen = <T extends { id: string; blockedReason?: unknown }>(
  list: T[]
) => list.find((x) => !x.blockedReason)

export function CommandPanel({
  heading,
  label = tx.myeongryeong,
  choiceLabel,
  choices,
  defaultChoice,
  optionLabel = tx.opsyeon,
  options = [],
  optionControl = "radio",
  defaultOption,
  summary,
  notice,
  submitLabel,
  blockedSubmitLabel = submitLabel,
  confirm,
  onSubmit,
  onSettled,
  retryLabel = tc.dasiSido,
  review,
  classNames: cx = {},
  id,
}: CommandPanelProps) {
  const headingId = useId()
  const optionLabelId = useId()
  const optionNoteId = useId()
  const attempt = useAttemptKey()
  const [choice, setChoice] = useState(
    () => defaultChoice ?? firstOpen(choices)?.id ?? ""
  )
  const [option, setOption] = useState<string | null>(
    () => defaultOption ?? firstOpen(options)?.id ?? null
  )
  const [open, setOpen] = useState(!!(review?.open || review?.pending))
  const [pending, setPending] = useState(!!review?.pending)
  const [outcome, setOutcome] = useState<CommandOutcome | null>(
    review?.outcome ?? null
  )

  const picked = choices.find((c) => c.id === choice)
  const pickedOption = options.find((o) => o.id === option)
  const choiceOk = !!picked && !picked.blockedReason
  const optionOk =
    options.length === 0 || (!!pickedOption && !pickedOption.blockedReason)
  const canSubmit = choiceOk && optionOk
  const sel: CommandSelection = {
    choice,
    option: options.length ? option : null,
  }
  const anyOpen = choices.some((c) => !c.blockedReason)

  const pick = (v: string) => {
    setChoice(v)
    setOutcome(null)
  }

  const pickOption = (v: string) => {
    setOption(v)
    setOutcome(null)
  }

  async function send() {
    setPending(true)
    const key = attempt.keyFor(JSON.stringify(sel))
    // onSubmit이 던져도 처리 중에 갇히지 않게 — 같은 키로 다시 시도할 수 있는 오류로 본다
    let out: CommandOutcome
    try {
      out = await onSubmit(sel, key)
    } catch {
      out = {
        kind: "error",
        title: tx.cheorihajiMothaetseupnida,
        text: tc.jamsiDwiDasiSidohae2,
      }
    }
    attempt.settle(out.kind !== "error")
    setPending(false)
    setOpen(false)
    setOutcome(out)
    onSettled?.(out)
  }

  return (
    <section
      id={id}
      data-slot="command-panel"
      aria-labelledby={heading ? headingId : undefined}
      aria-label={heading ? undefined : label}
      className={cn("flex flex-col gap-5", cx.root)}
    >
      {heading && (
        <h2 id={headingId} className={cn("text-xl font-bold", cx.heading)}>
          {heading}
        </h2>
      )}

      {/* 결과 알림 자리 — 늘 있어야 바뀔 때 읽힌다(aria-live). 비었으면 흐름에서 빠져 칸 사이를 벌리지 않는다 */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className={cn("empty:absolute", cx.outcome)}
      >
        {outcome && (
          <OutcomeAlert
            outcome={outcome}
            retryLabel={retryLabel}
            pending={pending}
            onRetry={send}
          />
        )}
      </div>

      {!anyOpen && !outcome && notice && (
        <div className={cx.notice}>{notice}</div>
      )}

      <RadioGroup
        value={choice}
        onChange={pick}
        className={cn("gap-2", cx.choices)}
      >
        <Label className="font-semibold">{choiceLabel}</Label>
        {choices.map((c) => (
          <Radio
            key={c.id}
            value={c.id}
            isDisabled={!!c.blockedReason}
            data-command="choice"
            className={cn(
              "group mt-0 w-full rounded-lg border border-separator data-[disabled=true]:opacity-100 data-[selected=true]:border-accent",
              cx.choice
            )}
          >
            <Radio.Content className="w-full px-3 py-2.5">
              <Radio.Control className="group-data-[disabled=true]:opacity-50">
                <Radio.Indicator />
              </Radio.Control>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="group-data-[disabled=true]:text-muted">
                  {c.label}
                </span>
                {c.detail && (
                  <span className="text-sm font-normal text-muted">
                    {c.detail}
                  </span>
                )}
              </span>
            </Radio.Content>
            {c.blockedReason && (
              <Description
                data-command="reason"
                className={cn(
                  "-mt-1 ps-10 pe-3 pb-2.5 text-sm text-danger-soft-foreground opacity-100",
                  cx.reason
                )}
              >
                {c.blockedReason}
              </Description>
            )}
          </Radio>
        ))}
      </RadioGroup>

      {options.length > 0 &&
        (optionControl === "toggle" ? (
          <div className={cn("flex flex-col gap-2", cx.options)}>
            <p id={optionLabelId} className="font-semibold">
              {optionLabel}
            </p>
            <ToggleButtonGroup
              aria-labelledby={optionLabelId}
              aria-describedby={optionNoteId}
              selectionMode="single"
              disallowEmptySelection
              isDetached
              fullWidth
              isDisabled={!choiceOk}
              selectedKeys={option ? [option] : []}
              onSelectionChange={(keys) => {
                const k = [...keys][0]
                if (k !== undefined) pickOption(String(k))
              }}
            >
              {options.map((o) => (
                <ToggleButton
                  key={o.id}
                  id={o.id}
                  isDisabled={!!o.blockedReason}
                  data-command="option"
                  className={cn("flex-1", cx.option)}
                >
                  {o.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <ul id={optionNoteId} className="flex flex-col gap-0.5 text-sm">
              {options.map((o) =>
                o.blockedReason ? (
                  <li key={o.id} className="text-danger-soft-foreground">
                    {o.label} — {o.blockedReason}
                  </li>
                ) : o.detail ? (
                  <li key={o.id} className="text-muted">
                    {o.label} — {o.detail}
                  </li>
                ) : null
              )}
            </ul>
          </div>
        ) : (
          <RadioGroup
            value={option ?? ""}
            onChange={pickOption}
            isDisabled={!choiceOk}
            className={cn("gap-2", cx.options)}
          >
            <Label className="font-semibold">{optionLabel}</Label>
            {options.map((o) => (
              <Radio
                key={o.id}
                value={o.id}
                isDisabled={!!o.blockedReason}
                data-command="option"
                className={cn(
                  "group mt-0 data-[disabled=true]:opacity-100",
                  cx.option
                )}
              >
                {/* 누르는 곳 = 줄 전체(Radio.Content가 누르는 칸 — 글 폭이면 줄의 빈 자리를 눌러도 고르지 않는다 · 고르기 줄과 같게 · backlog 47) */}
                <Radio.Content className="w-full">
                  <Radio.Control className="group-data-[disabled=true]:opacity-50">
                    <Radio.Indicator />
                  </Radio.Control>
                  <span className="group-data-[disabled=true]:text-muted">
                    {o.label}
                    {o.detail && (
                      <span className="font-normal text-muted">
                        {" "}
                        — {o.detail}
                      </span>
                    )}
                  </span>
                </Radio.Content>
                {o.blockedReason && (
                  <Description
                    data-command="reason"
                    className={cn(
                      "text-sm text-danger-soft-foreground opacity-100",
                      cx.reason
                    )}
                  >
                    {o.blockedReason}
                  </Description>
                )}
              </Radio>
            ))}
          </RadioGroup>
        ))}

      {canSubmit && summary && (
        <p className={cn("text-sm", cx.summary)}>{summary(sel)}</p>
      )}

      <ConfirmDialog
        isOpen={open}
        onOpenChange={setOpen}
        pending={pending}
        onConfirm={send}
        tone="primary"
        cancel={confirm.cancelLabel ?? tx.dasiSeontaek}
        action={confirm.confirmLabel}
        pendingLabel={confirm.pendingLabel}
        confirmData={{ "data-command": "confirm" }}
        classNames={{
          dialog: cx.dialog,
          body: cx.dialogBody,
          footer: cx.dialogFooter,
        }}
        trigger={
          <Button
            size="lg"
            fullWidth
            isDisabled={!canSubmit}
            data-command="submit"
            className={cx.submit}
          >
            {canSubmit ? submitLabel : blockedSubmitLabel}
          </Button>
        }
        title={<>{confirm.title}</>}
        body={<>{confirm.body(sel)}</>}
        icon="accent"
      />
    </section>
  )
}

function OutcomeAlert({
  outcome,
  retryLabel,
  pending,
  onRetry,
}: {
  outcome: CommandOutcome
  retryLabel: string
  pending: boolean
  onRetry: () => void
}) {
  // 성공 + 경고도 성공이다(일어났다) — 경고는 굵은 줄로 덧붙인다
  const status = outcome.kind === "success" ? "success" : "danger"
  return (
    <Alert status={status} data-command="outcome" data-outcome={outcome.kind}>
      <Alert.Indicator />
      <Alert.Content className="gap-1">
        <Alert.Title>{outcome.title}</Alert.Title>
        {outcome.kind === "success" && outcome.text && (
          <Alert.Description>{outcome.text}</Alert.Description>
        )}
        {outcome.kind === "success" && outcome.warning && (
          <Alert.Description className="font-medium text-warning-soft-foreground">
            {outcome.warning}
          </Alert.Description>
        )}
        {outcome.kind !== "success" && (
          <Alert.Description>{outcome.text}</Alert.Description>
        )}
        {outcome.kind !== "error" && outcome.action && (
          <div className="mt-1 text-sm">{outcome.action}</div>
        )}
        {outcome.kind === "error" && (
          <Button
            size="sm"
            variant="outline"
            className="mt-2"
            isPending={pending}
            onPress={onRetry}
            data-command="retry"
          >
            {pending && <Spinner aria-hidden size="sm" color="current" />}
            {retryLabel}
          </Button>
        )}
      </Alert.Content>
    </Alert>
  )
}
