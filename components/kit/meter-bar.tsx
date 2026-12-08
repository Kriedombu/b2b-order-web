"use client"

// 정도 막대 — HeroUI Meter 그대로 + 역할 하나만 고친다 (backlog 20 · B24)
// react-aria Meter는 role="meter progressbar"(대체 역할 목록)로 그리는데, axe 4.13은 낱말이 둘 이상인 역할을 「역할 없음」으로 보고
// aria-valuenow · valuemin · valuemax · valuetext를 허용되지 않는 속성으로 센다(aria-allowed-attr · critical — 실측 2026-10-08).
// 그래서 render로 첫 낱말 role="meter" 하나만 남긴다(ARIA 1.2). react-aria 원본 주석은 「Firefox는 meter를 모른다」(2020) — 지금도 그런지는 확인하지 않았다(추정)
// 이름(label) · 값 글(valueLabel)은 한국어로 준다 — 기본 값 글은 퍼센트
import { Label, Meter } from "@heroui/react"

import type { SlotClassNames } from "@/components/kit/slots"

export function MeterBar({
  label,
  value,
  max = 100,
  valueLabel,
  color = "accent",
  size = "md",
  hideLabel = false,
  className,
  classNames,
}: {
  label: string
  value: number
  max?: number
  /** 값 글(예: 「7 / 30명」) — 화면과 읽기 프로그램이 같이 쓴다 */
  valueLabel?: string
  color?: "default" | "accent" | "success" | "warning" | "danger"
  size?: "sm" | "md" | "lg"
  /** 이름을 화면에서 감춘다(읽기 프로그램에는 남는다) */
  hideLabel?: boolean
  className?: string
  classNames?: SlotClassNames<"label" | "output" | "track" | "fill">
}) {
  return (
    <Meter
      value={value}
      maxValue={max}
      valueLabel={valueLabel}
      color={color}
      size={size}
      className={className}
      // 역할만 meter 하나로(값 속성은 react-aria가 준 그대로 — 린트가 펼친 속성 안을 못 봐 aria-valuenow만 드러내 적는다)
      render={(props) => (
        <div {...props} role="meter" aria-valuenow={props["aria-valuenow"]} />
      )}
    >
      <Label className={hideLabel ? "sr-only" : classNames?.label}>
        {label}
      </Label>
      <Meter.Output className={classNames?.output} />
      <Meter.Track className={classNames?.track}>
        <Meter.Fill className={classNames?.fill} />
      </Meter.Track>
    </Meter>
  )
}
