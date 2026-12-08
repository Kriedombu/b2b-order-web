"use client"

// 입력 칸 하나 — 처음 값만 주는 칸(uncontrolled · 제출할 때 FormData로 읽는다). HeroUI TextField는 값을 제 상태로 들고 있어
// 화면이 붙기 전에(하이드레이션 전) 적은 글을 처음 값으로 덮는다(실측 주문서) — 그래서 TextField 없이
// Label(htmlFor) · Input · TextArea를 id로 잇고, 설명 · 사유는 aria-describedby · 틀리면 aria-invalid. 글자는 16px(아이폰 확대 막기 — 브라우저 점검 16)
import { useId } from "react"
import { Description, Input, Label, TextArea } from "@heroui/react"

import { cn } from "@/lib/utils"
import { componentsKitFormField as tx } from "@/lib/copy/ko"

export type FormFieldProps = {
  name: string
  label: string
  defaultValue?: string
  /** 칸 밑 사유 — 글 하나 또는 링크가 든 글(가입 중복 — 로그인 · 비밀번호 재설정 링크 · W8 개선 N2-4) */
  error?: React.ReactNode
  description?: string
  optional?: boolean
  /** 필수이지만 * 를 붙이지 않는다 — 칸이 둘 이하이고 모두 당연히 필요한 화면(로그인 · 비밀번호 재설정 · 다시 확인 — 2차 검토 ① 2026-11-09). 칸은 그대로 required */
  quiet?: boolean
  multiline?: boolean
  rows?: number
  maxLength?: number
  placeholder?: string
  readOnly?: boolean
  onInput?: () => void
  className?: string
  /** 입력 칸 자체의 클래스(바깥 묶음은 className) */
  inputClassName?: string
} & Pick<
  React.ComponentProps<typeof Input>,
  | "type"
  | "inputMode"
  | "autoComplete"
  | "onClick"
  | "onKeyDown"
  | "onFocus"
  | "onMouseDown"
  | "tabIndex"
>

export function FormField({
  name,
  label,
  defaultValue,
  error,
  description,
  optional,
  quiet,
  multiline,
  rows = 3,
  maxLength,
  placeholder,
  readOnly,
  onInput,
  className,
  inputClassName,
  ...input
}: FormFieldProps) {
  const id = useId()
  const describedBy =
    [description && `${id}-d`, error && `${id}-e`].filter(Boolean).join(" ") ||
    undefined
  const common = {
    id,
    name,
    defaultValue,
    maxLength,
    placeholder,
    readOnly,
    required: !optional,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    onInput,
    className: cn("text-base", inputClassName),
  }
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      {/* 필수 칸은 이름표 끝에 빨간 *(HeroUI label--required — ::after · text-danger · 손 시험 ① 2026-11-08). 화면 읽기는 칸의 required로 「필수」 */}
      <Label htmlFor={id} isInvalid={!!error} isRequired={!optional && !quiet}>
        {label}
        {optional && <span className="text-muted">{tx.seontaek}</span>}
      </Label>
      {multiline ? (
        <TextArea rows={rows} {...common} />
      ) : (
        <Input {...common} {...input} />
      )}
      {description && <Description id={`${id}-d`}>{description}</Description>}
      {error && (
        <p id={`${id}-e`} className="text-sm text-danger-soft-foreground">
          {error}
        </p>
      )}
    </div>
  )
}

/** 폼 칸 읽기 — 앞뒤 빈칸을 뗀 글 */
export const fieldsOf = (form: HTMLFormElement) => {
  const fd = new FormData(form)
  return (name: string) => String(fd.get(name) ?? "").trim()
}

/** 첫 오류 칸에 초점 */
export function focusFirst(form: HTMLFormElement, errors: object) {
  const first = Object.keys(errors)[0]
  if (first) form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
  return Boolean(first)
}
