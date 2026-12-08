"use client"

// 검색 칸 글 훅 — 화면 없는 동작 한 벌(7차 고침 #7 · 2026-11-15).
// 원본 = 사용자 웹(ddd-b2b-order-web lib/use-search-text.ts) · 어드민은 바이트 사본(check:copies) — 사본을 고치지 않는다(고칠 것은 원본에서 · 사본을 다시 받는다).
// 그래서 react 말고는 import하지 않는다(경로 별칭 · 문구 · 부품 라이브러리 없음 — 두 레포에서 바이트 그대로 돈다).
// 어드민 components/kit/instant-search.ts의 useInstantSearch(목록 거르기)와 이름이 겹치지 않게 useSearchText.
//
// 하는 일(웹 search-form.tsx 6차 고침에서 실측으로 정한 것을 뺐다):
//  - 칸 글은 제어 값(text) — 쓰는 쪽은 value={text} · onChange · 입력 칸에 ref={inputRef} · onCompositionEnd
//  - 입력이 멈추고 0.3초 뒤 한 번 알림(onInstant(검색어, 칸) — 앞뒤 빈칸 뗌) · 같은 값(검색어 + 칸)은 한 번만 —
//    한글 조합 중에도 칸에 보이는 글로(안드로이드 Gboard는 조합이 단어 끝까지 이어진다) · compositionend도 같은 길(엔진마다 끝 사건 차례가 다르다)
//  - 밖 값(value — 주소의 검색어)이 바뀌면 칸을 맞춘다 — 단 칸에 초점이 있으면 덮지 않는다(치는 중인 글이 늦게 온 옛 주소 값으로 지워졌다 — 7차 #1 어드민 실측
//    「bx0103」 → 「bx13」 · 글자 사이 350-400ms)
//  - 하이드레이션 전에 친 글 받기 — 느린 네트워크에서 칸(HTML)이 먼저 보이고 자바스크립트는 늦게 온다. 그사이 친 글을 제어 값이 처음 값으로 덮어 지웠다
//    (6차 「검색 중 글자 지워짐」 · 엔진 셋) → 붙은 직후(layout effect) 칸 글이 처음 값과 다르면 그 글을 받아 알린다
//  - flush() — Enter 등 지금 바로 알림(기다리던 것을 지금) · changeField(칸) — 칸을 바꾸면 바로 · cancel(글) — 기다리던 것을 버리고 그 글을 보낸 것으로
import { useEffect, useLayoutEffect, useRef, useState } from "react"

/** 입력이 멈춘 뒤 알리기까지 */
export const SEARCH_DEBOUNCE_MS = 300

type Sig = { q: string; field: string }
const same = (a: Sig, b: Sig) => a.q === b.q && a.field === b.field

export function useSearchText({
  value,
  field = "",
  onInstant,
  debounceMs = SEARCH_DEBOUNCE_MS,
}: {
  /** 밖 값(주소의 검색어) — 처음 값이자 따라갈 값 */
  value: string | undefined
  /** 지금 고른 검색 칸(없으면 "") — 같은 값 판단에 함께 */
  field?: string
  /** 멈춘 뒤 · flush · changeField 때 부른다 — 없으면 알리지 않는다(글만 맞춤) */
  onInstant?: (q: string, field: string) => void
  debounceMs?: number
}) {
  const [text, setText] = useState(value ?? "")
  const sent = useRef<Sig>({ q: (value ?? "").trim(), field })
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  const tell = (q: string, f: string) => {
    clearTimer()
    const next = { q: q.trim(), field: f }
    if (!onInstant || same(next, sent.current)) return
    sent.current = next
    onInstant(next.q, next.field)
  }
  const schedule = (v: string) => {
    if (!onInstant) return
    clearTimer()
    timer.current = setTimeout(() => tell(v, field), debounceMs)
  }

  useEffect(() => clearTimer, [])

  // 하이드레이션 전에 친 글 — 붙은 직후 칸 글이 처음 값과 다르면 받는다(제어 값이 덮기 전)
  useLayoutEffect(() => {
    const dom = inputRef.current?.value
    if (dom === undefined || dom === (value ?? "")) return
    setText(dom)
    tell(dom, field)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 밖 값이 바뀌면 맞춘다 — 초점이 있으면(치는 중) 덮지 않는다 · 처음 한 번은 건너뜀(위 하이드레이션 받기)
  const seen = useRef(value)
  useEffect(() => {
    if (seen.current === value) return
    seen.current = value
    if (
      typeof document !== "undefined" &&
      inputRef.current &&
      document.activeElement === inputRef.current
    )
      return
    clearTimer()
    setText(value ?? "")
    sent.current = { q: (value ?? "").trim(), field }
  }, [value, field])

  return {
    /** 칸 글(제어 값) */
    text,
    /** 입력 칸에 */
    inputRef,
    /** 입력 칸 onChange — 글을 바꾸고 멈춘 뒤 알림을 예약 */
    onChange: (v: string) => {
      setText(v)
      schedule(v)
    },
    /** 입력 칸 onCompositionEnd — 조합이 끝난 글로 한 번 더 예약(같은 값은 한 번) */
    onCompositionEnd: (e: { currentTarget: { value: string } }) =>
      schedule(e.currentTarget.value),
    /** 지금 바로 알림(Enter) — 기다리던 것을 지금 · 같은 값이면 부르지 않는다 */
    flush: () => tell(text, field),
    /** 칸을 바꿈 — 지금 글로 바로 알림 */
    changeField: (next: string) => tell(text, next),
    /** 지우기 — 글을 비우고 바로 알림 */
    clear: () => {
      setText("")
      tell("", field)
    },
    /** 기다리던 알림을 버리고 q를 이미 보낸 것으로(쓰는 쪽이 따로 보냈을 때 — 제출 · 지우기) */
    cancel: (q: string = text) => {
      clearTimer()
      sent.current = { q: q.trim(), field }
    },
  }
}
