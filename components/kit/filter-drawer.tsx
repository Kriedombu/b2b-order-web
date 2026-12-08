"use client"

// 거르기 서랍 — 거르기 칸을 늘 펼쳐 둘 자리가 없는 폭에서 거르기를 서랍에 (backlog 18 · B5)
// 근거: 참고 구현 1WDI · 1DR · 4LIB FilterDrawer(아래) · 4LIB D-L2(오른쪽으로 감쌌다 — 「공용 부품 개선 후보: placement」)
// - placement: bottom(아래에서 올라옴 · 손잡이 — 폰) | right(오른쪽 · 닫기 단추 — 태블릿처럼 아래 서랍이 너무 넓은 폭)
// - 서랍 안의 거르기는 바꾸는 즉시 주소에 반영된다(useListQuery). 「결과 보기」는 서랍을 닫고 결과로 돌아가는 단추 —
//   결과 수를 붙이려면 resultLabel을 서버가 준다(조건이 바뀌면 화면이 다시 그려져 서랍이 열린 채 글이 바뀐다)
// - 단추에 걸린 조건 수를 붙인다(보이는 숫자 + 읽기 프로그램에는 「걸린 조건 N개」)
// - defaultOpen(상태 스위치 ?state=)은 단추가 보이는 서랍만 연다 — 폭마다 다른 서랍(좁으면 아래 · 넓으면 오른쪽)을 두고 한쪽을
//   감추는 화면에서, 감춘 쪽 서랍까지 열려 넓은 폭에 아래 서랍이 뜨지 않게(backlog 49). 그래서 처음 그림 뒤(effect)에 연다
import { useEffect, useRef } from "react"
import { Button, Drawer, useOverlayState } from "@heroui/react"
import { SlidersHorizontalIcon } from "lucide-react"

import type { SlotClassNames } from "@/components/kit/slots"
import { cn } from "@/lib/utils"
import { componentsKitFilterDrawer as tx, common as tc } from "@/lib/copy/ko"

export function FilterDrawer({
  label = tx.pilteo,
  count = 0,
  placement = "bottom",
  resultLabel = tx.gyeolgwaBogi,
  defaultOpen = false,
  className,
  classNames,
  children,
}: {
  /** 단추 · 서랍 제목 */
  label?: string
  /** 걸린 조건 수 — 0이면 숫자를 붙이지 않는다 */
  count?: number
  placement?: "bottom" | "right"
  /** 닫는 단추 글(예: 「결과 12개 보기」) */
  resultLabel?: string
  /** 처음부터 연 채로 — 견본 · 상태 경로(접근성 게이트가 연 서랍을 재게)용. 단추가 보이는 서랍만 열린다 */
  defaultOpen?: boolean
  className?: string
  classNames?: SlotClassNames<
    "trigger" | "count" | "dialog" | "body" | "footer"
  >
  /** 서랍 안의 거르기(FilterSelect · FilterRadio · FilterCheck …) */
  children: React.ReactNode
}) {
  const state = useOverlayState()
  const root = useRef<HTMLDivElement>(null)
  const switched = useRef(false)
  useEffect(() => {
    if (!defaultOpen || switched.current) return
    switched.current = true
    // 감싸개(또는 그 위)가 display:none이면 이 폭의 서랍이 아니다
    if (root.current?.checkVisibility()) state.open()
  }, [defaultOpen, state])
  return (
    <div ref={root} className={className}>
      <Drawer state={state}>
        <Button
          variant="outline"
          data-slot="filter-drawer-trigger"
          className={classNames?.trigger}
        >
          <SlidersHorizontalIcon aria-hidden />
          {label}
          {count > 0 && (
            <>
              <span
                aria-hidden
                className={cn(
                  "grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-xs leading-5 font-semibold text-accent-foreground",
                  classNames?.count
                )}
              >
                {count}
              </span>
              <span className="sr-only">
                {tx.jeokyongdoenPilteo}
                {count}
                {tc.gae}
              </span>
            </>
          )}
        </Button>
        <Drawer.Backdrop>
          <Drawer.Content placement={placement}>
            <Drawer.Dialog
              aria-label={label}
              className={cn(
                placement === "right" && "w-full max-w-sm",
                classNames?.dialog
              )}
            >
              {placement === "bottom" ? (
                <Drawer.Handle />
              ) : (
                <Drawer.CloseTrigger aria-label={tx.datgi(label)} />
              )}
              <Drawer.Header>
                <Drawer.Heading>{label}</Drawer.Heading>
              </Drawer.Header>
              <Drawer.Body
                className={cn("flex flex-col gap-6", classNames?.body)}
              >
                {children}
              </Drawer.Body>
              <Drawer.Footer className={classNames?.footer}>
                <Button fullWidth size="lg" onPress={state.close}>
                  {resultLabel}
                </Button>
              </Drawer.Footer>
            </Drawer.Dialog>
          </Drawer.Content>
        </Drawer.Backdrop>
      </Drawer>
    </div>
  )
}
