import { cn } from "@/lib/utils"

// 페이지 폭의 기준 — 최대 --page-max(75rem · 1280에서 1200px) · 좌우 여백 px-4(16px) 한 값.
// 레이아웃 게이트(scripts/check-layout.mjs)가 main 안 첫 Container의 폭을 잰다(1280에서 960px 이상).
// 치수는 참고 구현 8곳이 같은 값으로 쓴 것을 옮겼다(backlog 9 · B22). 바꾼 이유는 어디에도 없다 — 프리셋이 덮는다
export function Container({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="container"
      className={cn("mx-auto w-full max-w-(--page-max) px-4", className)}
      {...props}
    />
  )
}
