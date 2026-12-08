"use client"

// 상세 구역(보기 → 수정 — 1.11.0 바 ② · 고침 19): 어드민 components/kit/detail-section.tsx(읽기만 · 기준)를 웹에 옮긴 꼴.
//  - 구역 카드 머리 「수정」 → 그 구역만 입력 칸 + [취소][저장](폼은 쓰는 쪽 — 웹 저장 폼(settings-forms useSave)이 검사 · 한 시도 한 키 · 알림을 이미 갖는다)
//  - 한 번에 한 구역: 다른 구역이 수정 중이면 「수정」이 잠긴다(locked)
//  - 초점: 「수정」을 누르면 그 구역의 첫 칸에 · 끝나면(취소 · 저장 성공) 이 구역의 「수정」 단추로
//  - 보기 글과 입력 칸은 높이 · 너비가 같다(DetailValues — 이름표는 칸 이름표와 같은 자리 · 값은 입력 칸과 같은 높이(40px) · 너비(max-w-xl) · 안쪽 여백) — 바꿔도 자리가 뛰지 않게
// 어드민과 다른 점: 저장 · 취소 단추는 폼 안(쓰는 쪽 — 웹 폼이 단추 글 · 다시 시도를 갖는다) · 「수정」 글은 어드민 common.action.edit와 같음
import { useEffect, useId, useRef, type ReactNode } from "react"
import { Button, Card } from "@heroui/react"

import { cn } from "@/lib/utils"
import { componentsKitDetailSection as tx } from "@/lib/copy/ko"

export function DetailSection({
  title,
  description,
  editing,
  locked,
  onEdit,
  view,
  form,
  slot,
}: {
  title: string
  description?: ReactNode
  /** 이 구역이 수정 중 */
  editing: boolean
  /** 다른 구역이 수정 중 — 「수정」 잠김 */
  locked?: boolean
  onEdit: () => void
  /** 보기(DetailValues) */
  view: ReactNode
  /** 수정 폼(취소 · 저장 단추 포함) */
  form: ReactNode
  /** 흐름 시험 손잡이(data-section) */
  slot?: string
}) {
  const hid = useId()
  const editBtn = useRef<HTMLButtonElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const was = useRef(editing)
  // 수정을 열면 첫 칸에 · 끝나면 「수정」으로(DOM 초점만)
  useEffect(() => {
    if (!was.current && editing)
      body.current
        ?.querySelector<HTMLElement>(
          "input:not([type=hidden]):not([readonly]), textarea, select"
        )
        ?.focus()
    if (was.current && !editing) editBtn.current?.focus()
    was.current = editing
  }, [editing])
  return (
    <Card
      role="region"
      aria-labelledby={hid}
      data-slot="detail-section"
      data-section={slot}
      data-editing={editing || undefined}
    >
      <Card.Header className="flex-row items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Card.Title id={hid} className="text-lg font-bold">
            {title}
          </Card.Title>
          {description && (
            <Card.Description className="text-sm break-keep">
              {description}
            </Card.Description>
          )}
        </div>
        {!editing && (
          <Button
            ref={editBtn}
            size="sm"
            variant="secondary"
            isDisabled={locked}
            onPress={onEdit}
            aria-label={tx.sujeongLabel(title)}
            data-slot="section-edit"
          >
            {tx.sujeong}
          </Button>
        )}
      </Card.Header>
      <Card.Content>
        <div ref={body}>{editing ? form : view}</div>
      </Card.Content>
    </Card>
  )
}

/** 보기 값 — 이름표(칸 이름표 자리) + 값(입력 칸과 같은 높이 · 너비 · 안쪽 여백 · 글 크기). 값이 없으면 dash 대신 「없음」 글(쓰는 쪽) */
export function DetailValues({
  items,
  className,
}: {
  items: { label: string; value: ReactNode; slot?: string }[]
  className?: string
}) {
  return (
    <dl className={cn("flex max-w-xl flex-col gap-4", className)}>
      {items.map((it) => (
        <div key={it.label} className="flex flex-col gap-1">
          <dt className="text-sm font-medium">{it.label}</dt>
          <dd
            data-slot={it.slot}
            data-detail-value
            className="flex min-h-10 items-center rounded-(--field-radius,var(--radius)) border border-transparent px-3 py-2 text-base [overflow-wrap:anywhere] break-keep"
          >
            {it.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
