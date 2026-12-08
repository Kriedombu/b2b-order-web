"use client"

// 세션 끊김(401) 공통 표시 — 담기 · 주문 제출이 401이면 알림 하나에 「로그인」 링크(돌아올 주소 = 지금 화면 · W8 개선 N02 · N07)
// 까닭: 다른 탭에서 로그아웃했거나 세션이 끝난 채 누르면 전에는 「로그인이 필요해요」 글만 — 로그인으로 가는 길이 없었다
// 알림은 닫기 전까지 남는다(timeout 0 — 할 일이 로그인 하나라 시간 막대로 사라지면 길을 잃는다)
import { notify } from "@/components/kit/notify"
import { loginHref } from "@/components/my/guard"
import { componentsKitSessionLost as tx, common as tc } from "@/lib/copy/ko"

/** 이 실패가 세션 끊김(401)인가 */
export const isSessionLost = (r: { ok: boolean; status: number }) =>
  !r.ok && r.status === 401

/** 세션 끊김 알림 — 로그인 뒤 지금 화면(주소 + 질의)으로 돌아온다 */
export function notifySessionLost() {
  notify.danger(tx.rogeuiniKkeungyeotseupnida, {
    description: tx.dasiRogeuinhamyeonJigeum,
    link: {
      href: loginHref(location.pathname + location.search),
      label: tc.rogeuin,
    },
    timeout: 0,
  })
}
