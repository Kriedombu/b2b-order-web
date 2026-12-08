"use client"

// 넓은 폭의 표(HeroUI Table) — ResponsiveTable(components/kit/responsive-table.tsx)이 칸 내용만 서버에서 그려 넘기고, 줄 · 칸 요소는 여기(클라이언트 코드)서 만든다
// 까닭(W5 백엔드 모드 실측 — React #418 하이드레이션 불일치 · /my/payments · /my/quotes · /my/orders/[id]):
//   react-aria 모음(Table · Breadcrumbs …)은 서버 렌더에서 숨긴 사본을 「한 번에 순서대로」 그려 모음을 만든 뒤 실제 표를 그린다
//   (react-aria dist/private/collections/CollectionBuilder.mjs — 「Since SSR occurs only once, we assume that the elements are rendered in order」).
//   서버 컴포넌트가 줄 · 칸 요소를 만들면 RSC가 한 줄이 3200바이트를 넘은 뒤의 요소를 나중 조각으로 미룬다(React Flight deferTask · MAX_ROW_SIZE) —
//   스트림이 열려 있는 동안(백엔드를 기다리는 다른 경계가 있을 때) 서버 렌더가 그 조각에서 멈추고, 숨긴 사본이 모자란 채 실제 표가 그려진다(줄 · 칸 빠짐).
//   줄 · 칸 요소를 여기서 만들면 미뤄질 수 있는 것은 칸 안 내용뿐 — 칸 내용은 숨긴 사본에서 그리지 않으므로(쓰는 부품은 모음 마디만 만든다) 사본이 멈추지 않는다
import { Table } from "@heroui/react"

import { cn } from "@/lib/utils"

export type TableViewColumn = {
  key: string
  header: React.ReactNode
  isRowHeader: boolean
  align?: "start" | "end"
}

export function TableView({
  label,
  columns,
  rows,
  variant,
  className,
}: {
  label: string
  columns: TableViewColumn[]
  /** 줄마다 열 순서대로 칸 내용(서버가 그린 것) */
  rows: { key: string; cells: React.ReactNode[] }[]
  variant: "primary" | "secondary"
  className?: string
}) {
  return (
    <Table variant={variant} className={className}>
      <Table.ScrollContainer>
        <Table.Content aria-label={label}>
          <Table.Header>
            {columns.map((c) => (
              <Table.Column
                key={c.key}
                id={c.key}
                isRowHeader={c.isRowHeader}
                className={cn(c.align === "end" && "text-end")}
              >
                {c.header}
              </Table.Column>
            ))}
          </Table.Header>
          <Table.Body>
            {rows.map((row) => (
              <Table.Row key={row.key} id={row.key}>
                {columns.map((c, i) => (
                  <Table.Cell
                    key={c.key}
                    className={cn(c.align === "end" && "text-end")}
                  >
                    {row.cells[i]}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
    </Table>
  )
}
