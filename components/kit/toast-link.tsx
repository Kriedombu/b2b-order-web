// 알림 안의 링크(「장바구니 보기」 · 「견적함 보기」 …) — notify의 link 옵션이 그린다(4차 검토 6 · 2026-11-09)
// 누르면 그 자리에서 알림이 닫힌다(components/kit/toaster.tsx — 3차 검토 4) · 밑줄은 hover · 키보드 초점에만(app/globals.css 「알림」)
import Link from "next/link"

export function ToastLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      data-slot="toast-link"
      // 글자 모양은 그대로 · 위아래 여백으로 누르는 영역 높이 44px(4차 검토 7 — 손가락으로 누르기 너무 얇았다 · WCAG 2.5.5) ·
      // 글자 오른쪽 화살표(장식 — 접근 이름은 label 그대로)
      // 6차 검토 1-①(2026-11-13): 그 여백이 그대로 보이는 간격이 되어 위 글과의 사이 · 알림 아래 여백이 두꺼웠다 → 음수 바깥 여백으로
      //   보이는 간격만 줄인다(누르는 영역 44px는 그대로 — 위로 8px · 아래로 12px 알림 안쪽 여백에 겹친다)
      className="-mt-2 -mb-3 inline-flex min-h-11 items-center gap-1 py-3 font-semibold text-link underline-offset-4"
    >
      {label}
      <span aria-hidden>→</span>
    </Link>
  )
}
