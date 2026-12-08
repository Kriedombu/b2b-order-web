// 마이페이지 화면의 앞문 — 손님은 로그인 안내, 승인 전(대기 · 반려)은 가입 상태 안내. 거래처면 null(화면을 그린다)
// 마이페이지 화면들(U09 · U11 · U14 · U15 · U16 …)이 같은 말을 쓰게 한 곳에 둔다
// 승인 전 글(PreApprovalBlock)은 주문 · 견적 화면(장바구니 · 주문서 · 견적함 · 주문 · 견적 내역 · 상세 · 주문 완료)도 쓴다 — 반려면 홈과 같은 뜻(W8 개선 R01)
// 정지된 거래처(계약 1.10.0 · 8-①)는 정지 안내(SuspendedBlock) — 사이트 레이아웃이 거래 화면 전체를 이것으로 바꾼다(components/my/suspended.tsx)

import { LogoutButton } from "@/components/account/settings-forms"
import { EmptyBlock } from "@/components/screen/states"
import { SupportContact } from "@/components/support/contact"
import { rejection } from "@/lib/api/messages"
import type { ApiResult, Me } from "@/lib/api/types"
import { siteConfig } from "@/lib/site"
import { componentsMyGuard as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

/** 숫자 없는 글이라 운영 설정값이 필요 없다(COMMON.ACCOUNT_SUSPENDED) */
const NO_RULES = { transferDeadlineDays: 0, returnPeriodDays: 0 }

/** 정지된 거래처의 안내(계약 1.10.0 · 8-① — 문구 원본 COMMON.ACCOUNT_SUSPENDED) — 남기는 길은 로그아웃 · 고객센터(문의)만.
 *  내 문의(inquiries)는 거래처 연산이라 정지 계정에는 403 — 고객센터(FAQ · 바닥글 전화)로 안내한다 */
export function SuspendedBlock() {
  const r = rejection("common", "ACCOUNT_SUSPENDED", NO_RULES)
  const support = siteConfig.support ?? { title: tc.gogaeksenteo, href: "/faq" }
  return (
    <div data-slot="suspended-block">
      <EmptyBlock title={r.title} text={r.detail}>
        <p className="text-sm break-keep">
          {tx.jeongjiSayuHaejeMunuineun}{" "}
          <TextLink href={support.href}>{support.title}</TextLink>
          {tx.eseoYeonrakcheoreul}
        </p>
        <SupportContact compact className="text-sm break-keep" />
        <LogoutButton slot="suspended-logout" align="start" />
      </EmptyBlock>
    </div>
  )
}

/** 로그인 링크 — 로그인 뒤 이 주소로 돌아온다(검수 2-3 · 로그인 화면이 같은 사이트 주소만 받는다) */
export const loginHref = (next: string) =>
  `/login?next=${encodeURIComponent(next)}`

/** 돌아갈 주소 — 같은 사이트의 경로만(「//」 · 「/\」로 시작하면 다른 사이트로 갈 수 있다 — 열린 리디렉션 막기) */
export function safeNext(v: string | undefined) {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\")
    ? v
    : "/"
}

/** what은 조사까지 — 「결제 내역을」 · 「마이페이지를」. path는 로그인 뒤 돌아올 주소 */
export function myGate(me: ApiResult<Me>, what: string, path: string) {
  if (!me.ok)
    return (
      <EmptyBlock
        title={tx.rogeuinhamyeonBolSu(what)}
        text={tx.maipeijineunGeoraecheo}
        action={{ label: tc.rogeuin, href: loginHref(path) }}
      />
    )
  if (me.data.status === "suspended") return <SuspendedBlock />
  if (me.data.status !== "approved")
    return <PreApprovalBlock me={me.data} text={tx.georaecheoSeungini} />
  return null
}

/** 승인 전 계정의 앞문 글 — 반려면 「가입이 반려되었습니다」(홈 home-sections와 같은 뜻 · W8 개선 R01 — 전에는 대기와 같은 글이었다),
 *  대기면 화면마다 title · text. 둘 다 가입 상태 화면 링크 */
export function PreApprovalBlock({
  me,
  title = tx.gaipSeunginDwieIyonghalSu,
  text,
}: {
  me: Me
  title?: string
  text: string
}) {
  if (me.status === "suspended") return <SuspendedBlock />
  const action = { label: tc.gaipSangtaeBogi, href: "/my/status" }
  if (me.status === "rejected")
    return (
      <EmptyBlock
        title={tx.gaipiBanryeodoeeotseupnida}
        text={tx.banryeoSayureulHwakinhago}
        action={action}
      />
    )
  return <EmptyBlock title={title} text={text} action={action} />
}
