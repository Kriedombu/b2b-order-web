"use client"

// 검색 폼 — GET 폼이라 자바스크립트 없이도 action?q=… 주소로 간다 (backlog 11 · B3 · backlog 17 · B4)
// next/form: 자바스크립트가 있으면 페이지를 새로 불러오지 않고 옮긴다(머리글 · 서랍 상태가 남는다)
// keep — 검색어와 함께 보낼 지금 주소의 다른 조건(거르기 · 정렬). 쪽 번호 · 상태 스위치는 넣지 않는다(새 검색은 첫 쪽부터)
// 검색칸은 HeroUI SearchField(지우기 단추 · Esc로 비우기)
// 6차 ④ 7(2026-11-14 · 어드민 ToolbarSearch와 같은 동작 — 폼 구조는 그대로):
//   지우기 단추 24px(HeroUI 기본 20px — WCAG 2.5.8) · 보낼 때 앞뒤 빈칸을 자른다 · 결과 화면(검색어가 걸린 주소)에서 지우면 바로 검색어 없는 주소로(입력마다 거르는 어드민 검색과 같은 동작) ·
//   「검색」 단추는 윤곽(outline — 어드민과 같은 꼴). 자바스크립트가 없으면 앞뒤 빈칸 · 바로 적용 없이 폼 그대로
// 1.11.0 라(계약 1.11.0 변경안 1절 · 부록 라):
//   fields — 검색 칸 고르기 드롭다운(HeroUI Select · 고른 값은 hidden input fieldName으로 폼에 실린다 — 자바스크립트가 없으면 기본 값 그대로).
//   instant — 입력이 멈추고 0.3초 뒤 onInstant(검색어, 칸)를 부른다(6차 고침 16-18 · G② — 언제나 디바운스 · 받아 둔 목록이 있어도).
//     한글 조합 중에도 칸에 보이는 글로 부른다(안드로이드 Gboard는 조합이 단어 끝까지 이어진다 — 비교는 자모로 lib/search.ts) · compositionend도 같은 길 ·
//     같은 값은 한 번만(엔진마다 끝 사건 차례가 달라 — 웹킷은 compositionend 뒤 input이 한 번 더 온다). 칸을 바꾸면 바로 부른다.
//     Enter(제출)도 폼 GET 대신 onInstant로 바로(6차 고침 15 — 쓰는 쪽이 router.replace: 실시간 검색과 같게 기록이 쌓이지 않아 뒤로 가기는 언제나 검색 전 화면).
//     instant면 칸을 제어 값으로 두고 주소가 바뀌어도 새로 그리지 않는다(치는 동안 초점 · 커서를 잃지 않게) — 밖에서 검색어가 바뀌면(칩 풀기) 초점이 없을 때만 따라간다.
//   하이드레이션 전에 친 글(6차 「검색 중 글자 지워짐」 · 2026-11-15 실측): 느린 네트워크에서 칸(HTML)은 먼저 보이고 자바스크립트는 늦게 온다 — 그사이 친 글을
//     하이드레이션이 제어 값(처음 값)으로 덮어 지웠다(엔진 셋 모두 — 친 「박스테이프」가 빈 칸). 붙은 직후(layout effect) 칸의 글이 처음 값과 다르면 그 글을 상태로 받는다
//   이 동작들은 7차 #7(2026-11-15)에 화면 없는 훅 lib/use-search-text.ts로 뺐다(원본 — 어드민 ToolbarSearch가 바이트 사본으로 같이 쓴다) · 초점이 있으면 밖 값으로 덮지 않음은 instant가 아닌 칸에도
//   「검색」 단추(돋보기 제출형)는 그대로 둔다(hideSubmit로만 숨김 — 2026-11-14: 다른 화면이 쓸 수 있게)
import { useState } from "react"
import Form from "next/form"
import { useRouter } from "next/navigation"
import { Button, Label, ListBox, SearchField, Select } from "@heroui/react"

import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { useSearchText } from "@/lib/use-search-text"
import { componentsKitSearchForm as tx } from "@/lib/copy/ko"

export function SearchForm({
  action,
  name = "q",
  label = tx.geomsaek,
  placeholder,
  defaultValue,
  keep,
  submitLabel = tx.geomsaek,
  hideSubmit = false,
  autoFocus = false,
  onSubmit,
  fields,
  fieldName = "field",
  fieldValue,
  fieldLabel = tx.geomsaekKan,
  instant = false,
  onInstant,
  className,
  classNames,
}: {
  /** 결과 화면 주소 — 같은 화면이면 그 경로 */
  action: string
  name?: string
  /** 검색 영역 · 검색칸의 접근 이름 */
  label?: string
  placeholder?: string
  defaultValue?: string
  /** 함께 보낼 조건(hidden) — 값이 없는 것은 빠진다 */
  keep?: Record<string, string | undefined>
  submitLabel?: string
  /** 단추 없이 Enter로만(머리글 넓은 칸 등) */
  hideSubmit?: boolean
  autoFocus?: boolean
  onSubmit?: React.FormEventHandler<HTMLFormElement>
  /** 검색 칸 고르기(드롭다운) — 첫째가 기본(주소에 싣지 않는다) */
  fields?: readonly { value: string; label: string }[]
  fieldName?: string
  /** 지금 고른 칸(주소 값) — 없으면 첫째 */
  fieldValue?: string
  fieldLabel?: string
  /** 입력할 때마다 onInstant(한글 조합 중 제외) */
  instant?: boolean
  onInstant?: (q: string, field: string) => void
  className?: string
  classNames?: SlotClassNames<"field" | "group" | "input" | "submit" | "select">
}) {
  const router = useRouter()
  // 결과 화면 — 주소에 검색어가 걸려 있다
  const applied = !!defaultValue?.trim()
  const firstField = fields?.[0]?.value ?? ""
  const [field, setField] = useState(
    fields?.some((f) => f.value === fieldValue) ? fieldValue! : firstField
  )
  // 칸 글 · 0.3초 디바운스 · 같은 값 한 번 · 조합 끝 · 초점 있으면 덮지 않기 · 하이드레이션 전 글 받기 — 화면 없는 훅 한 곳(7차 #7 · lib/use-search-text.ts · 어드민은 바이트 사본)
  const {
    text,
    inputRef,
    onChange: onText,
    onCompositionEnd,
    flush,
    changeField,
    clear,
  } = useSearchText({
    value: defaultValue,
    field,
    onInstant: instant ? onInstant : undefined,
  })
  return (
    <Form
      action={action}
      role="search"
      aria-label={label}
      onSubmit={(e) => {
        // instant — Enter도 실시간 검색과 같은 길(router.replace — 기록이 쌓이지 않는다 · 6차 고침 15). 기다리던 디바운스는 지금 보낸다
        if (instant && onInstant) {
          e.preventDefault()
          flush()
          onSubmit?.(e)
          return
        }
        const input = e.currentTarget.elements.namedItem(name)
        if (input instanceof HTMLInputElement) input.value = input.value.trim()
        onSubmit?.(e)
      }}
      className={cn("flex w-full items-center gap-2", className)}
    >
      {keep &&
        Object.entries(keep).map(([k, v]) =>
          v && !(fields && k === fieldName) ? (
            <input key={k} type="hidden" name={k} value={v} />
          ) : null
        )}
      {fields && (
        <>
          {field !== firstField && (
            <input type="hidden" name={fieldName} value={field} />
          )}
          <Select
            value={field}
            onChange={(key) => {
              const next = String(key ?? firstField)
              setField(next)
              changeField(next)
            }}
            // 높이는 검색칸 줄을 따른다(HeroUI 고르기 단추 42px > 검색칸 40px — 머리글이 2px 늘어 폰 첫 화면이 밀렸다 · 단골-19)
            className={cn("w-24 shrink-0 self-stretch", classNames?.select)}
            data-slot="search-field-select"
          >
            <Label className="sr-only">{fieldLabel}</Label>
            <Select.Trigger className="h-full min-h-0 items-center py-0">
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                {fields.map((f) => (
                  <ListBox.Item key={f.value} id={f.value} textValue={f.label}>
                    {f.label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        </>
      )}
      <SearchField
        // 주소의 검색어가 바뀌면(걸린 조건 풀기 등) 칸을 새로 그린다 — 남은 글자가 주소와 어긋나지 않게(instant는 제어 값이라 새로 그리지 않는다)
        key={instant ? "instant" : (defaultValue ?? "")}
        name={name}
        aria-label={label}
        value={text}
        onChange={onText}
        autoFocus={autoFocus}
        onClear={() => {
          clear()
          if (instant) return
          if (!applied) return
          const qs = new URLSearchParams(
            Object.entries(keep ?? {}).filter(
              (e): e is [string, string] => !!e[1]
            )
          ).toString()
          router.push(qs ? `${action}?${qs}` : action)
        }}
        fullWidth
        className={cn("min-w-0 flex-1", classNames?.field)}
      >
        <SearchField.Group className={classNames?.group}>
          <SearchField.SearchIcon />
          <SearchField.Input
            ref={inputRef}
            placeholder={placeholder}
            className={cn("min-w-0", classNames?.input)}
            onCompositionEnd={onCompositionEnd}
          />
          {/* HeroUI 기본 지우기 단추는 20px — 24px로(WCAG 2.5.8) */}
          <SearchField.ClearButton
            aria-label={tx.geomsaekeoJiugi}
            className="size-6"
          />
        </SearchField.Group>
      </SearchField>
      {!hideSubmit && (
        <Button
          type="submit"
          variant="outline"
          className={cn("shrink-0", classNames?.submit)}
        >
          {submitLabel}
        </Button>
      )}
    </Form>
  )
}
