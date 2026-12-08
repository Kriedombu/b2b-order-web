"use client"

// 인쇄 단추 — 브라우저 인쇄(A34 — 견적서 · 주문 상세의 인쇄용 보기). 인쇄할 때 빠지는 것은 app/globals.css 「인쇄용 보기」
import { Button } from "@heroui/react"
import { PrinterIcon } from "lucide-react"
import { componentsKitPrintButton as tx } from "@/lib/copy/ko"

export function PrintButton({ label = tx.inswae }: { label?: string }) {
  return (
    <Button
      size="lg"
      variant="outline"
      onPress={() => window.print()}
      data-slot="print"
    >
      <PrinterIcon aria-hidden className="size-4" />
      {label}
    </Button>
  )
}
