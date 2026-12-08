// 고객센터 연락처(계약 1.11.0 마) — 전화 · 운영 시간 · 이메일. 값은 lib/site.ts contact 한 곳(COMPANY).
// /support 「고객센터 안내」 · 정지 계정 로그인 알림 · 정지 안내가 같이 쓴다 — 정지 계정은 로그인 403 그대로라(제한 세션 없음) 연락처를 직접 보인다.
// 전화 · 이메일이 실제 값이면 tel: · mailto: 링크, 자리 값(「(예시 …)」 · 「(가상 …)」)이면 글만
import { cn } from "@/lib/utils"
import { siteConfig } from "@/lib/site"
import { componentsSupportContact as tx } from "@/lib/copy/ko"
import { textLinkClass } from "@/components/kit/text-link"

const isPhone = (v: string) => /^[0-9-]{8,}$/.test(v)
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

export function SupportContact({
  compact = false,
  className,
}: {
  /** 한 줄(알림 안) — 아니면 이름 · 값 목록 */
  compact?: boolean
  className?: string
}) {
  const { phone, hours, email } = siteConfig.contact
  const tel = isPhone(phone) ? (
    <a href={`tel:${phone.replace(/-/g, "")}`} className={textLinkClass}>
      {phone}
    </a>
  ) : (
    phone
  )
  const mail = isEmail(email) ? (
    <a href={`mailto:${email}`} className={textLinkClass}>
      {email}
    </a>
  ) : (
    email
  )
  if (compact)
    return (
      <span data-slot="support-contact" className={cn("block", className)}>
        {tx.jeonhwa} {tel} · {hours} · {tx.imeil} {mail}
      </span>
    )
  return (
    <dl
      data-slot="support-contact"
      className={cn(
        "grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm",
        className
      )}
    >
      <dt className="text-muted">{tx.jeonhwa}</dt>
      <dd className="font-semibold tabular-nums">{tel}</dd>
      <dt className="text-muted">{tx.unyeongSigan}</dt>
      <dd>{hours}</dd>
      <dt className="text-muted">{tx.imeil}</dt>
      <dd className="break-all">{mail}</dd>
    </dl>
  )
}
