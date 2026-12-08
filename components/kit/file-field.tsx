"use client"

// 파일 고르기 칸 — 고르기 전 · 고른 뒤(이름 · 크기 · 바꾸기 · 빼기) · 오류(형식 · 크기 · 필수) (backlog 23 · B10)
// 근거: 참고 구현 2SI · 2WDI(작품 파일 — 점선 칸 + 「파일 고르기」 단추 모양 + 감춘 진짜 input)
// - 진짜 <input type="file" name>을 칸(label) 안에 감춘다(sr-only) — 폼과 함께 파일이 간다. 칸 어디를 눌러도 고르기 창
// - 접근 이름은 칸 이름(aria-labelledby) — label이 둘(칸 이름 · 감싼 칸)이면 이름이 길게 이어 붙는다
// - 고른 파일 · 도움말 · 오류는 aria-describedby. 키보드 포커스는 칸 테두리에 고리(:has(input:focus-visible))
// - 형식(accept) · 크기(maxSize)는 고르는 즉시 재고, 어기면 setCustomValidity로 폼 제출을 막는다.
//   필수인데 비었으면 제출 때 브라우저 말풍선 대신 칸 아래 한국어 오류(invalid 이벤트)
// - 빼기 단추는 칸(label) 밖 — label 안의 단추는 누르면 고르기 창이 열린다
// - HeroUI에 파일 고르기 부품이 없다. react-aria FileTrigger는 name을 받지 않고(전역 속성만 넘긴다) 누를 때마다 값을 비워
//   폼에 파일을 싣지 못한다(react-aria-components 1.21 원본) — 진짜 input을 쓴다. 끌어다 놓기는 없다
import { useId, useRef, useState } from "react"
import { Button, buttonVariants } from "@heroui/react"
import { PaperclipIcon, XIcon } from "lucide-react"

import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { componentsKitFileField as tx } from "@/lib/copy/ko"

export type PickedFile = { name: string; size?: number }

const UNITS = ["B", "KB", "MB", "GB"]

/** 1240000 → 「1.2MB」 */
export function formatBytes(n: number) {
  let v = n
  let i = 0
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024
    i++
  }
  return `${i === 0 || v >= 10 ? Math.round(v) : v.toFixed(1)}${UNITS[i]}`
}

/** input accept 규칙(.확장자 · 형식/* · 형식/세부)에 맞나 */
function accepted(file: File, accept: string) {
  const tokens = accept
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
  if (!tokens.length) return true
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  return tokens.some((t) =>
    t.startsWith(".")
      ? name.endsWith(t)
      : t.endsWith("/*")
        ? type.startsWith(t.slice(0, -1))
        : type === t
  )
}

export function FileField({
  name,
  label,
  description,
  accept,
  acceptLabel,
  maxSize,
  multiple = false,
  isRequired = false,
  current,
  errorMessage,
  buttonLabel = tx.pailSeontaek,
  placeholder = tx.seontaekdoenPailEopeum,
  onFilesChange,
  className,
  classNames,
}: {
  /** 폼으로 보낼 이름 */
  name: string
  label: string
  /** 도움말(형식 · 크기 안내) */
  description?: React.ReactNode
  /** 받을 형식 — input accept 그대로(예: 「.pdf,.jpg,image/png」) */
  accept?: string
  /** 형식 오류 글에 쓸 이름(예: 「PDF · JPG · PNG」) — 없으면 accept */
  acceptLabel?: string
  /** 한 파일 최대 크기(바이트) */
  maxSize?: number
  multiple?: boolean
  isRequired?: boolean
  /** 이미 올린 파일(고치기 화면) — 새로 고르지 않으면 그대로 둔다. 있으면 필수를 채운 것으로 본다 */
  current?: PickedFile
  /** 밖에서 주는 오류(서버 검사 결과 등) */
  errorMessage?: string
  buttonLabel?: string
  placeholder?: string
  onFilesChange?: (files: File[]) => void
  className?: string
  classNames?: SlotClassNames<
    "label" | "zone" | "status" | "button" | "remove" | "description" | "error"
  >
}) {
  const id = useId()
  const ids = {
    label: `${id}-label`,
    status: `${id}-status`,
    help: `${id}-help`,
    error: `${id}-error`,
  }
  const input = useRef<HTMLInputElement>(null)
  const [picked, setPicked] = useState<PickedFile[]>([])
  const [error, setError] = useState<string | null>(null)
  const shown = picked.length ? picked : current ? [current] : []
  const message = error ?? errorMessage ?? null

  const problemOf = (files: File[]) => {
    for (const f of files) {
      if (accept && !accepted(f, accept))
        return tx.pailmanCheombuhalSu(acceptLabel ?? accept, f.name)
      if (maxSize && f.size > maxSize)
        return tx.bodaKeunPaileunCheombuhal(
          formatBytes(maxSize),
          f.name,
          formatBytes(f.size)
        )
    }
    return null
  }

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.currentTarget.files ?? [])]
    const problem = problemOf(files)
    e.currentTarget.setCustomValidity(problem ?? "")
    setError(problem)
    setPicked(files.map((f) => ({ name: f.name, size: f.size })))
    onFilesChange?.(files)
  }

  // 폼 제출 때 막힘 — 브라우저 말풍선 대신 칸 아래 한국어로
  const onInvalid = (e: React.FormEvent<HTMLInputElement>) => {
    e.preventDefault()
    const v = e.currentTarget.validity
    setError(
      v.customError
        ? e.currentTarget.validationMessage
        : v.valueMissing
          ? tx.paileulSeontaekhaeJusipsio
          : tx.paileulDasiSeontaekhae
    )
  }

  const clear = () => {
    if (input.current) {
      input.current.value = ""
      input.current.setCustomValidity("")
    }
    setPicked([])
    setError(null)
    onFilesChange?.([])
  }

  return (
    <div
      data-slot="file-field"
      data-invalid={message ? "true" : undefined}
      className={cn("flex flex-col", className)}
    >
      <span
        id={ids.label}
        className={cn("mb-2 text-sm font-medium", classNames?.label)}
      >
        {label}
        {isRequired && (
          <span aria-hidden className="text-danger">
            {" "}
            *
          </span>
        )}
      </span>
      <div className="flex items-center gap-2">
        <label
          className={cn(
            "flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-(--field-radius,0.75rem) border border-dashed p-4 text-sm outline-offset-2 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-focus",
            message ? "border-danger" : "border-(--field-border)",
            classNames?.zone
          )}
        >
          <PaperclipIcon aria-hidden className="size-5 shrink-0 text-muted" />
          <span
            id={ids.status}
            className={cn(
              "min-w-0 flex-1 break-all",
              !shown.length && "text-muted",
              classNames?.status
            )}
          >
            {shown.length
              ? shown
                  .map((f) =>
                    f.size === undefined
                      ? f.name
                      : `${f.name} (${formatBytes(f.size)})`
                  )
                  .join(", ")
              : placeholder}
          </span>
          <span
            aria-hidden
            className={cn(
              buttonVariants({ size: "sm", variant: "outline" }),
              "shrink-0",
              classNames?.button
            )}
          >
            {shown.length ? tx.byeongyeong : buttonLabel}
          </span>
          <input
            ref={input}
            type="file"
            name={name}
            accept={accept}
            multiple={multiple}
            required={isRequired && !current}
            aria-labelledby={ids.label}
            aria-describedby={[
              ids.status,
              description ? ids.help : null,
              message ? ids.error : null,
            ]
              .filter(Boolean)
              .join(" ")}
            aria-invalid={message ? true : undefined}
            className="sr-only"
            onChange={onChange}
            onInvalid={onInvalid}
          />
        </label>
        {picked.length > 0 && (
          <Button
            variant="ghost"
            isIconOnly
            aria-label={tx.seontaekhanPailSakje(label)}
            onPress={clear}
            className={classNames?.remove}
          >
            <XIcon aria-hidden />
          </Button>
        )}
      </div>
      {description && (
        <p
          id={ids.help}
          className={cn("mt-2 text-sm text-muted", classNames?.description)}
        >
          {description}
        </p>
      )}
      {/* 알림 자리는 늘 있어야 새 오류를 읽어 준다 — 비면 높이 0 */}
      <div aria-live="polite">
        {message && (
          <p
            id={ids.error}
            className={cn("mt-2 text-sm text-danger", classNames?.error)}
          >
            {message}
          </p>
        )}
      </div>
    </div>
  )
}
