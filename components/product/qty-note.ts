"use client"

// 수량 칸이 값을 맞췄을 때 알림(W7 C02 · 결정 Q12 「맞추되 바뀐 사실을 말한다」) — 수량 칸(HeroUI NumberField)은 확정할 때(칸을 떠나거나 Enter)
// 최소 주문 수량 · 주문 단위에 맞춰 값을 바꾼다(12 → 10 · 13 → 15 · 0 → 10). 전에는 말없이 바뀌었다 — 입력한 글자와 확정된 값을 견줘 칸 아래에 한 줄
// 거절로 바꾸지 않는다(값은 맞춘 대로). +/− 버튼은 입력한 글자가 없어 알리지 않는다
import { useRef, useState } from "react"
import { componentsProductQtyNote as tx } from "@/lib/copy/ko"

/** 입력한 글자 · 확정된 값 → 알림 한 줄(같으면 null) */
export function adjustNote(
  typed: string,
  value: number,
  moq: number,
  step: number
): string | null {
  const t = typed.trim().replace(/,/g, "")
  if (!t) return null
  const n = Number(t)
  if (!Number.isFinite(value)) return tx.suryangeulSutjaro
  if (Number.isFinite(n) && n === value) return null
  return Number.isFinite(n) && n >= moq
    ? tx.jumunDanwiMukeumeMatchwo(step, value)
    : tx.choesoJumunSuryangMukeume(moq, value)
}

/** 칸 하나 — inputProps를 NumberField.Input에, settle(v)를 onChange에서 부른다 */
export function useQtyNote(moq: number, step: number) {
  const typed = useRef("")
  const [note, setNote] = useState<string | null>(null)
  return {
    note,
    inputProps: {
      onInput: (e: React.FormEvent<HTMLInputElement>) => {
        typed.current = e.currentTarget.value
      },
    },
    settle(value: number) {
      setNote(adjustNote(typed.current, value, moq, step))
      typed.current = ""
    },
    /** 다른 까닭의 안내 한 줄(예: 칸을 비웠지만 목록 수량을 지킴 — 2차 검토 4) */
    say(text: string | null) {
      setNote(text)
      typed.current = ""
    },
  }
}
