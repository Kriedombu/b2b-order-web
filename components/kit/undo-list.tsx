"use client"

// 지우기 + 되돌리기 목록 — 줄마다 지우기, 지운 바로 뒤 되돌리기 (backlog 24 · B11)
// 근거: 참고 구현 3SI · 3WDI(저장함 — 저장 취소 + 「되돌리기」)
// - 되돌리기는 HeroUI Toast가 아니라 목록 위 알림 줄 — Toast는 몇 초 뒤 사라져 되돌릴 시간을 사람이 정할 수 없다(WCAG 2.2.1).
//   알림 줄은 다음 지우기까지 남는다. 알림 글은 role=status(읽어 줌), 단추는 그 밖(살아 있는 영역에 누를 것을 넣지 않는다)
// - 되돌릴 수 있는 것은 마지막으로 지운 한 줄 — 되돌리면 원래 자리(순서)로 돌아온다
// - 포커스: 지우면 다음 줄의 지우기 단추로(마지막 줄이면 앞 줄, 다 지우면 되돌리기 단추로), 되돌리면 살린 줄의 지우기 단추로
//   — 누른 단추가 사라져 포커스가 문서 처음으로 튀지 않게
// - 서버에 알리는 일은 onRemove · onUndo(실패하면 화면을 되돌리는 일은 부르는 쪽 몫). 견본은 화면 상태만
import { useEffect, useRef, useState } from "react"
import { Button } from "@heroui/react"
import { Trash2Icon } from "lucide-react"

import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { componentsKitUndoList as tx, common as tc } from "@/lib/copy/ko"

export type UndoItem = {
  id: string
  /** 단추 · 알림에 쓰는 이름(예: 항목 제목) */
  label: string
  /** 줄 내용 — 카드 · 글 등(서버에서 그려 넘겨도 된다) */
  content: React.ReactNode
}

export function UndoList({
  items,
  label,
  removeLabel = tc.sakje,
  undoLabel = tx.silhaengChwiso,
  removedText = tx.labelHangmokeul,
  layout = "list",
  empty,
  onRemove,
  onUndo,
  className,
  classNames,
}: {
  items: UndoItem[]
  /** 목록의 접근 이름 */
  label: string
  removeLabel?: string
  undoLabel?: string
  /** 알림 글 — {label}이 지운 줄 이름으로 바뀐다 */
  removedText?: string
  /** list: 줄마다 오른쪽 단추 / grid: 칸 격자 · 칸 아래 단추 */
  layout?: "list" | "grid"
  /** 다 지웠을 때 */
  empty?: React.ReactNode
  onRemove?: (id: string) => void
  onUndo?: (id: string) => void
  className?: string
  classNames?: SlotClassNames<"notice" | "list" | "item" | "remove" | "undo">
}) {
  const [list, setList] = useState(items)
  const [removed, setRemoved] = useState<{
    item: UndoItem
    index: number
  } | null>(null)
  // 그린 뒤에 옮길 포커스(지운 줄의 단추는 이미 없다) — 상태가 아니라 ref: 효과 안에서 상태를 바꾸지 않는다
  const focusTo = useRef<string | null>(null)
  const removeButtons = useRef(new Map<string, HTMLButtonElement>())
  const undoButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const target = focusTo.current
    if (!target) return
    focusTo.current = null
    if (target === "_undo") undoButton.current?.focus()
    else removeButtons.current.get(target)?.focus()
  }, [list, removed])

  const remove = (item: UndoItem, index: number) => {
    const next = list.filter((x) => x.id !== item.id)
    setList(next)
    setRemoved({ item, index })
    focusTo.current = (next[index] ?? next[index - 1])?.id ?? "_undo"
    onRemove?.(item.id)
  }

  const undo = () => {
    if (!removed) return
    const next = [...list]
    next.splice(Math.min(removed.index, next.length), 0, removed.item)
    setList(next)
    setRemoved(null)
    focusTo.current = removed.item.id
    onUndo?.(removed.item.id)
  }

  const grid = layout === "grid"
  return (
    <div data-slot="undo-list" className={cn("flex flex-col", className)}>
      <div
        className={cn(
          removed &&
            "mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-(--card-radius) bg-surface-secondary px-4 py-3 text-sm",
          classNames?.notice
        )}
      >
        <p role="status">
          {removed ? removedText.replace("{label}", removed.item.label) : ""}
        </p>
        {removed && (
          <Button
            ref={undoButton}
            data-slot="undo-restore"
            size="sm"
            variant="outline"
            onPress={undo}
            className={classNames?.undo}
          >
            {undoLabel}
          </Button>
        )}
      </div>
      {list.length > 0 ? (
        <ul
          aria-label={label}
          className={cn(
            grid
              ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              : "flex flex-col divide-y divide-separator",
            classNames?.list
          )}
        >
          {list.map((item, i) => (
            <li
              key={item.id}
              className={cn(
                grid ? "flex flex-col gap-2" : "flex items-center gap-3 py-3",
                classNames?.item
              )}
            >
              <div className="min-w-0 flex-1">{item.content}</div>
              <Button
                ref={(el) => {
                  if (el) removeButtons.current.set(item.id, el)
                  else removeButtons.current.delete(item.id)
                }}
                size="sm"
                variant="ghost"
                data-slot="undo-remove"
                aria-label={`${item.label} ${removeLabel}`}
                onPress={() => remove(item, i)}
                className={cn(
                  "shrink-0",
                  grid && "self-start",
                  classNames?.remove
                )}
              >
                <Trash2Icon aria-hidden />
                {removeLabel}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        empty
      )}
    </div>
  )
}
