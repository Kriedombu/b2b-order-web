"use client"

// 은행 칸 — 설정의 은행 목록(계약 1.10.0 Settings.banks)에서 선택 + 「기타(직접 입력)」(결정 ⑭ · 왕복-21).
// 기타를 선택하면 「은행 이름」 칸이 열리고, 보내는 값은 「기타: 이름」(계약 BankAccount.bank — 30자까지).
// 폼 칸 둘: name(기본 bank)은 HeroUI Select의 숨은 select(목록 이름 또는 기타 표시 값) · `${name}Other`는 기타 이름 — readBank로 한 값으로 읽는다.
// 쓰는 곳: 취소 · 반품 요청 창 · 환불 계좌 변경 창(components/orders/order-actions.tsx)
import { useId, useState } from "react"
import { Input, Label, ListBox, Select } from "@heroui/react"
import { componentsKitBankField as tx } from "@/lib/copy/ko"

const OTHER = "__other__"
/** 「기타: 」 머리 — 계약 BankAccount.bank는 30자까지 */
const PREFIX = tx.gita
const OTHER_MAX = 30 - PREFIX.length

/** 폼 값 → 보낼 은행 이름(목록 이름 · 「기타: 이름」) 또는 안내 글(error) */
export function readBank(
  fd: FormData,
  name = "bank"
): { bank: string; error: null } | { bank: ""; error: string } {
  const pick = String(fd.get(name) ?? "")
  if (!pick) return { bank: "", error: tx.eunhaengeulSeontaekhae }
  if (pick !== OTHER) return { bank: pick, error: null }
  const other = String(fd.get(`${name}Other`) ?? "").trim()
  if (!other) return { bank: "", error: tx.eunhaengIreumeulIpryeokhae }
  return { bank: `${PREFIX}${other}`, error: null }
}

export function BankField({
  banks,
  name = "bank",
  error,
}: {
  /** 계약 Settings.banks */
  banks: string[]
  name?: string
  /** readBank가 준 안내 글 */
  error?: string
}) {
  const id = useId()
  const [value, setValue] = useState<string | null>(null)
  const other = value === OTHER
  const errorId = `${id}-e`
  return (
    <div className="flex min-w-0 flex-col gap-3" data-slot="bank-field">
      <Select
        name={name}
        value={value}
        onChange={(key) => setValue(key === null ? null : String(key))}
        placeholder={tx.eunhaengSeontaek}
        isRequired
        isInvalid={!!error && !other}
        className="w-full"
      >
        <Label>{tx.eunhaeng}</Label>
        <Select.Trigger
          aria-describedby={error && !other ? errorId : undefined}
        >
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {[...banks, OTHER].map((b) => (
              <ListBox.Item
                key={b}
                id={b}
                textValue={b === OTHER ? tx.gitaJikjeopIpryeok : b}
              >
                {b === OTHER ? tx.gitaJikjeopIpryeok : b}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      {other && (
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${id}-other`} isInvalid={!!error} isRequired>
            {tx.eunhaengIreum}
          </Label>
          <Input
            id={`${id}-other`}
            name={`${name}Other`}
            required
            maxLength={OTHER_MAX}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="text-base"
          />
        </div>
      )}
      {error && (
        <p id={errorId} className="text-sm text-danger-soft-foreground">
          {error}
        </p>
      )}
    </div>
  )
}
