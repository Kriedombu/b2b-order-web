"use client"

// 계정 메뉴 — 머리글 맨 오른쪽 계정 아이콘을 누르면 열린다(W2 판정 1회차 3 · 4 · 5번 — 사용자 결정 2026-10-25)
// - 로그인: 「○○ 님」 제목(승인 전이면 옆에 승인 대기 · 반려) · 바로가기(마이페이지 · 주문 내역 · 견적 내역 / 승인 전이면 마이페이지 · 내 문의 — 사용자 2026-11-06) · 고객센터 · 화면 전환 · 로그아웃
// - 손님: 로그인 · 고객센터 · 화면 전환 — 로그인은 하나뿐(모든 계정이 거래처)이고 가입은 로그인 화면 안 링크로 간다(W2 판정 2회차 뒤 사용자 결정 2026-10-25)
// - 화면 전환은 한 줄(W2 판정 2회차 2번) — 지금의 반대(「화면 어둡게」 · 「화면 밝게」). 「기기 설정 · 밝게 · 어둡게」 세 칸 단추 묶음은 메뉴 항목이 아니라
//   메뉴에서 Tab이면 메뉴가 닫혀 키보드로 닿지 않는다(react-aria 메뉴). 처음 방문은 기기 설정 그대로(lib/theme.ts)
// - 고객센터는 바로가기 다음(W2 판정 2회차 1번 → 사용자 결정 2026-10-25) · 메뉴 상자는 열 때 초점 테두리를 그리지 않는다(네 귀퉁이가 잘려 보였다 — 2회차 지적 · 항목 초점은 그대로)
// 모드 바꾸기는 여기 한 곳 — 머리글 해 · 달 단추 · 서랍의 큰 줄을 없앴다(W2 판정 1회차).
// 로그아웃은 POST라 링크가 아니라 메뉴 동작(onAction). react-aria 메뉴 — 키보드(Enter · 화살표 · Esc) · 항목 href는 루트 AriaRouter로 Next 이동
import { useRouter } from "next/navigation"
import { Dropdown } from "@heroui/react"
import { StatusBadge } from "@/components/kit/status-badge"
import { ACCOUNT_TONES } from "@/components/order/status-tones"
import { notify } from "@/components/kit/notify"
import { MoonIcon, SunIcon, UserRoundIcon } from "lucide-react"

import { forgetPicks } from "@/components/product/pick-store"
import { useTheme } from "@/components/site/theme-toggle"
import { logout, newIdempotencyKey } from "@/lib/api/client"
import type { NavItem } from "@/lib/site"
import { setTheme } from "@/lib/theme"
import {
  componentsPresetsDB3AccountMenu as tx,
  common as tc,
} from "@/lib/copy/ko"

export function AccountMenu({
  account,
  guestItems,
  support,
}: {
  /** 로그인했으면 제목 · 바로가기 */
  account?: {
    label: string
    items?: NavItem[]
    status?: { label: string; color: "warning" | "danger" }
  }
  /** 손님 항목(로그인) */
  guestItems: NavItem[]
  /** 고객센터 — 바로가기 다음 */
  support?: NavItem
}) {
  const router = useRouter()
  const theme = useTheme()
  const links = account ? (account.items ?? []) : guestItems
  return (
    // 승인 전 계정은 열 때 서버 값으로 맞춘다(승인되면 메뉴가 그 자리에서 바뀜 — 사용자 2026-11-06 · components/site/signup-status-refresh.tsx). 승인된 계정은 요청을 늘리지 않는다
    <Dropdown
      onOpenChange={
        account?.status
          ? (open) => {
              if (open) router.refresh()
            }
          : undefined
      }
    >
      <Dropdown.Trigger
        aria-label={
          account ? tx.gyejeongMenyu(account.label) : tx.gyejeongMenyu2
        }
        data-slot="account-trigger"
        className="relative inline-flex size-11 items-center justify-center rounded-(--radius) text-foreground hover:bg-default md:size-10"
      >
        <UserRoundIcon aria-hidden className="size-5" />
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom end" className="min-w-52">
        <Dropdown.Menu
          aria-label={tx.gyejeongMenyu2}
          data-slot="account-menu"
          className="outline-none"
        >
          <Dropdown.Section
            aria-label={account ? account.label : tx.gyejeong}
            className="border-b border-separator pb-1"
          >
            {account && (
              <Dropdown.Item
                key="who"
                id="who"
                isDisabled
                textValue={
                  account.status
                    ? `${account.label} ${account.status.label}`
                    : account.label
                }
                className="font-semibold opacity-100"
              >
                <span className="flex w-full items-center justify-between gap-3">
                  <span className="break-keep">{account.label}</span>
                  {account.status ? (
                    <StatusBadge
                      status={account.status.label}
                      tone={ACCOUNT_TONES[account.status.color]}
                      className="shrink-0"
                    />
                  ) : null}
                </span>
              </Dropdown.Item>
            )}
            {links.map((n) => (
              <Dropdown.Item
                key={n.href}
                id={n.href}
                href={n.href}
                textValue={n.title}
              >
                {n.title}
              </Dropdown.Item>
            ))}
          </Dropdown.Section>
          {support ? (
            <Dropdown.Section
              aria-label={tc.gogaeksenteo}
              className="border-b border-separator py-1 last:border-b-0"
            >
              <Dropdown.Item
                key={support.href}
                id={support.href}
                href={support.href}
                textValue={support.title}
              >
                {support.title}
              </Dropdown.Item>
            </Dropdown.Section>
          ) : null}
          <Dropdown.Section
            aria-label={tx.hwamyeonModeu}
            className="border-b border-separator py-1 last:border-b-0"
          >
            <Dropdown.Item
              key="mode"
              id="mode"
              textValue={theme === "dark" ? tx.raiteuModeu : tx.dakeuModeu}
              data-slot="theme-item"
              onAction={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              <span className="flex w-full items-center gap-2">
                {theme === "dark" ? (
                  <SunIcon aria-hidden className="size-4" />
                ) : (
                  <MoonIcon aria-hidden className="size-4" />
                )}
                {theme === "dark" ? tx.raiteuModeu : tx.dakeuModeu}
              </span>
            </Dropdown.Item>
          </Dropdown.Section>
          {account ? (
            <Dropdown.Section
              aria-label={tx.rogeuaut}
              className="border-b border-separator py-1 last:border-b-0"
            >
              <Dropdown.Item
                key="logout"
                id="logout"
                textValue={tx.rogeuaut}
                data-slot="logout-item"
                onAction={async () => {
                  const r = await logout(newIdempotencyKey())
                  // 실패하면 그 자리에 머물고 알린다 — 세션이 살아 있는데 첫 화면으로 가면 로그아웃된 줄 안다(W7 B14)
                  if (!r.ok)
                    return notify.danger(tx.rogeuauthaji, {
                      description: tx.menyueseoDasiRogeuauthae(
                        r.problem.detail ?? r.problem.title
                      ),
                    })
                  forgetPicks() // 담을 목록도 지운다(2차 검토 7)
                  router.replace("/")
                  router.refresh()
                }}
              >
                {tx.rogeuaut}
              </Dropdown.Item>
            </Dropdown.Section>
          ) : null}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  )
}
