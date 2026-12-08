// 표 → 좁으면 줄 목록 (backlog 19 · B14)
// 근거: 참고 구현 1DR offers.tsx(표 → 360에서 줄마다 한 칸) · 4LIB copy-table.tsx(표 → 줄 목록)
// 넓으면(breakpoint부터) HeroUI Table, 그 아래는 줄마다 한 칸: 머리 열(isRowHeader)이 칸 제목, 나머지는 「이름 · 값」 목록
// 두 벌을 그리고 폭으로 하나만 보인다 — display:none인 쪽은 읽기 프로그램에도 없다
// 열의 cell은 함수 — 서버 컴포넌트에서 쓴다(서버 → 클라이언트 경계로 함수를 넘길 수 없다). 클라이언트 화면 안에서도 그대로 쓴다
// 넓은 폭의 표는 칸 내용만 여기서 그리고 줄 · 칸 요소는 TableView(클라이언트)가 만든다 — 서버가 만들면 백엔드 모드에서 표가 줄이 모자란 채 그려졌다(components/kit/table-view.tsx 머리)
import { Fragment } from "react"

import type { SlotClassNames } from "@/components/kit/slots"
import { TableView } from "@/components/kit/table-view"
import { cn } from "@/lib/utils"
import { DetailList } from "@/components/kit/detail-list"

export type TableColumn<Row> = {
  key: string
  header: React.ReactNode
  cell: (row: Row) => React.ReactNode
  /** 줄 제목(머리 열) — 하나. 없으면 첫 열 */
  isRowHeader?: boolean
  align?: "start" | "end"
  /** 줄 목록에서 뺀다(칸 제목 옆 등 이미 보이는 값) */
  hideInList?: boolean
  /** 줄 목록에서 이름 없이 값만 — 칸 아래 줄(단추 · 링크) */
  bareInList?: boolean
}

export function ResponsiveTable<Row>({
  label,
  columns,
  rows,
  getKey,
  breakpoint = "md",
  variant = "primary",
  empty,
  className,
  classNames,
}: {
  /** 표 · 줄 목록의 접근 이름 */
  label: string
  columns: TableColumn<Row>[]
  rows: Row[]
  getKey: (row: Row) => string
  /** 이 폭부터 표 — 그 아래는 줄 목록 */
  breakpoint?: "md" | "lg"
  variant?: "primary" | "secondary"
  /** 줄이 없을 때 */
  empty?: React.ReactNode
  className?: string
  classNames?: SlotClassNames<
    "list" | "item" | "itemTitle" | "itemFields" | "itemActions" | "table"
  >
}) {
  if (!rows.length) return <>{empty}</>
  const head = columns.find((c) => c.isRowHeader) ?? columns[0]
  const fields = columns.filter(
    (c) => c !== head && !c.hideInList && !c.bareInList
  )
  const bare = columns.filter((c) => c !== head && c.bareInList)
  return (
    <div data-slot="responsive-table" className={className}>
      <ul
        aria-label={label}
        className={cn(
          "flex flex-col divide-y divide-separator",
          breakpoint === "lg" ? "lg:hidden" : "md:hidden",
          classNames?.list
        )}
      >
        {rows.map((row) => (
          <li
            key={getKey(row)}
            className={cn("flex flex-col gap-2 py-4", classNames?.item)}
          >
            <div className={cn("font-semibold", classNames?.itemTitle)}>
              {head.cell(row)}
            </div>
            {fields.length > 0 && (
              <DetailList
                className={cn("items-center gap-y-1", classNames?.itemFields)}
              >
                {fields.map((c) => (
                  <Fragment key={c.key}>
                    <dt className="text-muted">{c.header}</dt>
                    <dd>{c.cell(row)}</dd>
                  </Fragment>
                ))}
              </DetailList>
            )}
            {bare.length > 0 && (
              <div
                className={cn(
                  "flex flex-wrap items-center gap-2",
                  classNames?.itemActions
                )}
              >
                {bare.map((c) => (
                  <Fragment key={c.key}>{c.cell(row)}</Fragment>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      <TableView
        label={label}
        variant={variant}
        className={cn(
          "hidden",
          breakpoint === "lg" ? "lg:block" : "md:block",
          classNames?.table
        )}
        columns={columns.map((c) => ({
          key: c.key,
          header: c.header,
          isRowHeader: c === head,
          align: c.align,
        }))}
        rows={rows.map((row) => ({
          key: getKey(row),
          cells: columns.map((c) => c.cell(row)),
        }))}
      />
    </div>
  )
}
