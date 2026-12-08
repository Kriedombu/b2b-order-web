// 분류 아이콘 — 계약 Category.icon의 이름 → 아이콘(장식 · aria-hidden). 모르는 이름은 상자
// 상품에는 분류 id만 있어(ProductSummary.categoryId) 상품 그림 자리도 이 이름표로 고른다 — 목 데이터는 분류 id와 아이콘 이름이 같다
import {
  BoxIcon,
  CableIcon,
  DiscIcon,
  HandIcon,
  LayersIcon,
  MailIcon,
  PackageOpenIcon,
  TagIcon,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

const ICONS: Record<string, LucideIcon> = {
  box: BoxIcon,
  mailer: MailIcon,
  tape: DiscIcon,
  cushion: PackageOpenIcon,
  film: LayersIcon,
  label: TagIcon,
  band: CableIcon,
  glove: HandIcon,
}

export function CategoryIcon({
  icon,
  className,
}: {
  icon: string
  className?: string
}) {
  const Icon = ICONS[icon] ?? BoxIcon
  return <Icon aria-hidden className={cn("shrink-0", className)} />
}
