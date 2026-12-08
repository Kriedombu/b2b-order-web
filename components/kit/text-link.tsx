// 글 링크 한 곳(6차 #3 · 2026-11-15 글 링크 공용 컴포넌트) — 토스트 링크(components/kit/toast-link.tsx)와 같은 글 크기 · 굵기:
//   14px(text-sm) · font-semibold · 링크 색(text-link) · 밑줄(underline-offset-4) · next/link 이동.
//   그 전에는 화면마다 text-link 조합이 약 20가지(16 · 14 · 12px · 굵기 셋 · 밑줄 늘 · 올렸을 때만)였다 — 알림 안 링크 상수(alert-link.ts)도 여기로 합쳤다.
// 쓰는 쪽 className은 자리 · 배치만(mt-1 · inline-flex · min-h-10 · gap-1 · tabular-nums …) — 글 크기 · 굵기 · 색 · 밑줄은 바꾸지 않는다.
// 링크가 아닌 것(전화 · 메일 <a> · 링크처럼 보이는 단추)은 textLinkClass · 펼치기 단추 · summary처럼 색만 쓰는 것은 textLinkColor.
// 단추 모양 링크는 ButtonLink(components/kit/button-link.tsx) · 알림(토스트) 링크는 ToastLink 그대로.
// 「text-link」 글자는 이 파일과 toast-link.tsx 밖에서 쓰지 않는다 — 잔재 검사 4-2가 막는다(다시 새지 않게)
import Link from "next/link"

import { cn } from "@/lib/utils"

/** 글 링크 모양 — 링크가 아닌 요소(tel · mailto <a> · 링크처럼 보이는 단추)용 */
export const textLinkClass =
  "text-sm font-semibold text-link underline underline-offset-4"

/** 링크 색만 — 펼치기 단추 · summary 등 링크가 아닌 누르는 글 */
export const textLinkColor = "text-link"

export function TextLink({
  className,
  ...props
}: React.ComponentProps<typeof Link>) {
  return (
    <Link
      data-slot="text-link"
      {...props}
      className={cn(textLinkClass, className)}
    />
  )
}
