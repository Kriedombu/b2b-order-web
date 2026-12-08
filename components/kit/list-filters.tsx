"use client"

// 목록 거르기 · 정렬 — 바꾸면 바로 주소가 바뀐다 (backlog 17 · B4)
// router.replace(…, { scroll: false }) — 뒤로 가기 기록을 쌓지 않고, 보던 자리에 머문다. 쪽 번호 · 상태 스위치(?state=)는 지운다
// 값은 주소(useSearchParams)에서 읽는다 — 목록 화면은 searchParams를 읽어 동적이므로 Suspense 없이 쓴다(정적 화면에서 쓰면 Suspense로 감싼다)
// ListQueryProvider로 감싸면 바꾸는 동안(isPending) ListPending이 HeroUI Spinner를 보인다
// 고르기 · 라디오 · 체크는 HeroUI Select · RadioGroup · Checkbox. 칩 · 걸린 조건 · 쪽 번호는 링크(서버에서 그린다 — 자바스크립트 없이도 간다)
// 「전체」는 주소에 없는 값 — 고르기 부품 안에서는 ALL 표지로 다룬다(빈 문자열 키는 react-aria가 「고른 것 없음」과 섞일 수 있다)
import { createContext, use, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  Checkbox,
  Label,
  ListBox,
  Radio,
  RadioGroup,
  Select,
  Spinner,
} from "@heroui/react"

import { RESET_ON_CHANGE } from "@/components/kit/list-query"
import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { componentsKitListFilters as tx, common as tc } from "@/lib/copy/ko"

export type FilterOption = { value: string; label: string }

const ALL = "_all"

const PendingContext = createContext<{
  isPending: boolean
  start: (fn: () => void) => void
} | null>(null)

/** 목록 영역을 감싼다 — 안의 거르기가 주소를 바꾸는 동안 isPending을 같이 본다 */
export function ListQueryProvider({ children }: { children: React.ReactNode }) {
  const [isPending, start] = useTransition()
  return (
    <PendingContext value={{ isPending, start }}>{children}</PendingContext>
  )
}

/** 주소의 조건을 읽고 바꾼다. set({ 이름: 값 | null }) — null · 빈 값은 지운다 */
export function useListQuery() {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const shared = use(PendingContext)
  const [ownPending, ownStart] = useTransition()
  const start = shared?.start ?? ownStart
  return {
    sp,
    isPending: shared?.isPending ?? ownPending,
    set(changes: Record<string, string | null>) {
      const next = new URLSearchParams(sp.toString())
      for (const k of RESET_ON_CHANGE) next.delete(k)
      for (const [k, v] of Object.entries(changes)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      const s = next.toString()
      start(() =>
        router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false })
      )
    },
  }
}

/** 바꾸는 중 표시 — ListQueryProvider 안에서 주소가 바뀌는 동안만 보인다 */
export function ListPending({
  label = tx.mokrokeulBulreooneunJung,
  className,
}: {
  label?: string
  className?: string
}) {
  const shared = use(PendingContext)
  if (!shared?.isPending) return null
  return <Spinner size="sm" aria-label={label} className={className} />
}

/** 고르기(Select) — 하나만. allLabel을 고르면 주소에서 지운다 */
export function FilterSelect({
  param,
  label,
  options,
  allLabel = tc.jeonche,
  hideLabel = false,
  className,
  classNames,
}: {
  param: string
  label: string
  options: FilterOption[]
  /** 아무것도 고르지 않은 값의 이름 — null이면 없음(늘 하나를 고른다) */
  allLabel?: string | null
  hideLabel?: boolean
  className?: string
  classNames?: SlotClassNames<"label" | "trigger" | "popover">
}) {
  const { sp, set } = useListQuery()
  const items =
    allLabel === null ? options : [{ value: ALL, label: allLabel }, ...options]
  const raw = sp.get(param)
  const value = items.some((o) => o.value === raw) ? raw : items[0]?.value
  return (
    <Select
      value={value ?? null}
      onChange={(key) =>
        set({ [param]: key && key !== ALL ? String(key) : null })
      }
      className={cn("w-full", className)}
    >
      <Label className={cn(hideLabel && "sr-only", classNames?.label)}>
        {label}
      </Label>
      <Select.Trigger className={classNames?.trigger}>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover className={classNames?.popover}>
        <ListBox>
          {items.map((o) => (
            <ListBox.Item key={o.value} id={o.value} textValue={o.label}>
              {o.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  )
}

/** 정렬 — 기본값(defaultValue)을 고르면 주소에서 지운다 */
export function SortSelect({
  options,
  defaultValue,
  param = "sort",
  label = tx.jeongryeol,
  hideLabel = true,
  className,
  classNames,
}: {
  options: FilterOption[]
  defaultValue: string
  param?: string
  label?: string
  hideLabel?: boolean
  className?: string
  classNames?: SlotClassNames<"label" | "trigger" | "popover">
}) {
  const { sp, set } = useListQuery()
  const raw = sp.get(param)
  const value = options.some((o) => o.value === raw) ? raw! : defaultValue
  return (
    <Select
      value={value}
      onChange={(key) =>
        set({ [param]: key && key !== defaultValue ? String(key) : null })
      }
      className={cn("w-44", className)}
    >
      <Label className={cn(hideLabel && "sr-only", classNames?.label)}>
        {label}
      </Label>
      <Select.Trigger className={classNames?.trigger}>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover className={classNames?.popover}>
        <ListBox>
          {options.map((o) => (
            <ListBox.Item key={o.value} id={o.value} textValue={o.label}>
              {o.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  )
}

/** 라디오 — 하나만, 고를 것이 적고 늘 보여야 할 때(거르기 칸 · 서랍) */
export function FilterRadio({
  param,
  label,
  options,
  allLabel = tc.jeonche,
  className,
  classNames,
}: {
  param: string
  label: string
  options: FilterOption[]
  allLabel?: string | null
  className?: string
  classNames?: SlotClassNames<"label" | "option">
}) {
  const { sp, set } = useListQuery()
  const items =
    allLabel === null ? options : [{ value: ALL, label: allLabel }, ...options]
  const raw = sp.get(param)
  const value = items.some((o) => o.value === raw) ? raw : items[0]?.value
  return (
    <RadioGroup
      value={value ?? null}
      onChange={(v) => set({ [param]: v && v !== ALL ? v : null })}
      className={className}
    >
      <Label className={classNames?.label}>{label}</Label>
      {items.map((o) => (
        <Radio key={o.value} value={o.value} className={classNames?.option}>
          <Radio.Content>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            {o.label}
          </Radio.Content>
        </Radio>
      ))}
    </RadioGroup>
  )
}

/** 체크 하나 — 켜면 param=value, 끄면 지운다(「자리 남은 것만」 같은 켜고 끄기) */
export function FilterCheck({
  param,
  label,
  value = "1",
  className,
  classNames,
}: {
  param: string
  label: string
  value?: string
  className?: string
  classNames?: SlotClassNames<"content" | "control">
}) {
  const { sp, set } = useListQuery()
  return (
    <Checkbox
      isSelected={sp.get(param) === value}
      onChange={(on) => set({ [param]: on ? value : null })}
      className={className}
    >
      <Checkbox.Content className={classNames?.content}>
        <Checkbox.Control className={classNames?.control}>
          <Checkbox.Indicator />
        </Checkbox.Control>
        {label}
      </Checkbox.Content>
    </Checkbox>
  )
}
