// 인쇄할 때만 보이는 머리 칸(W8 개선 처음-17) — 견적서 · 주문서 · 거래 명세서를 브라우저 인쇄로 낼 때(A34) 문서 이름 · 공급자 · 받는 회사.
// 화면에서는 숨는다(hidden print:block). 공급자는 lib/site.ts 바닥글 사업자 정보 — 가상 회사 대런패키징의 「(예시 …)」 자리 값.
// 머리글 · 바닥글 요소(header · footer)를 쓰지 않는다 — 「인쇄용 보기」(app/globals.css)가 body header · footer를 숨긴다
import { siteConfig } from "@/lib/site"
import type { Me } from "@/lib/api/types"
import { componentsKitPrintParties as tx, common as tc } from "@/lib/copy/ko"
import { DetailList } from "@/components/kit/detail-list"

const SUPPLIER_FIELDS: string[] = [
  tc.sangho,
  tc.daepyoja,
  tc.saeopjadeungrokbeonho,
  tc.juso,
]

/** 사업자등록번호 숫자 10자리 → 「123-45-67890」 */
const bizNo = (n: string) =>
  /^\d{10}$/.test(n) ? `${n.slice(0, 3)}-${n.slice(3, 5)}-${n.slice(5)}` : n

export function PrintParties({
  title,
  number,
  buyer,
}: {
  /** 문서 이름(「거래 명세서」 · 「주문서」 · 「견적서」) */
  title: string
  /** 문서 번호(주문 · 견적 번호) */
  number: string
  buyer: Me["company"]
}) {
  const supplier = (siteConfig.footer.business ?? []).filter((b) =>
    SUPPLIER_FIELDS.includes(b.label)
  )
  const rows: [string, { label: string; value: string }[]][] = [
    [tx.gonggeupja, supplier],
    [
      tx.batneunHoesa,
      [
        { label: tc.sangho, value: buyer.name },
        { label: tc.daepyoja, value: buyer.ceo },
        { label: tc.saeopjadeungrokbeonho, value: bizNo(buyer.bizNo) },
        { label: tc.juso, value: buyer.address },
      ],
    ],
  ]
  return (
    <div data-slot="print-parties" className="hidden print:block">
      <p className="mb-3 text-2xl font-bold">
        {title} <span className="tabular-nums">{number}</span>
      </p>
      <div className="grid grid-cols-2 gap-4 text-sm">
        {rows.map(([head, fields]) => (
          <section key={head} className="border border-separator p-3">
            <p className="mb-1 font-bold">{head}</p>
            <DetailList nameWidth="7rem" className="gap-x-2 gap-y-1">
              {fields.map((f) => (
                <div key={f.label} className="contents">
                  <dt className="text-muted">{f.label}</dt>
                  <dd className="break-keep">{f.value}</dd>
                </div>
              ))}
            </DetailList>
          </section>
        ))}
      </div>
    </div>
  )
}
