"use client"

// 데모 안내(데모 전환 2026-11-17 — lib/demo.ts) — 데모 빌드에서만 그린다(쓰는 쪽이 DEMO일 때만 둔다)
// - DemoLogin: 로그인 화면 — 체험 계정 아이디 · 비밀번호를 그대로 보이고 「체험 계정으로 로그인」(같은 화면 로그인 폼 칸을 채우고 보냄 — 폼의 검사 · 시도 키 · 알림을 그대로 쓴다)
// - DemoSignup: 가입 화면 — 시험 사업자등록번호 안내 한 줄
// - DemoLocked: 비밀번호 변경 · 탈퇴 — 「데모에서는 바꿀 수 없습니다」(서버는 체험 계정이면 403 DEMO_LOCKED — 계약 1.14.0 · 화면은 그 문제 응답을 그대로 알린다)
import { Alert, Button } from "@heroui/react"

import { DEMO_BIZ_NO, DEMO_LOGIN, DEMO_PASSWORD } from "@/lib/demo"
import { componentsAccountDemoNotice as tx } from "@/lib/copy/ko"

/** 같은 폼의 칸에 값을 넣고 input 사건 — 처음 값만 주는 칸(FormField)이 사람이 친 것처럼 받는다 */
function put(form: HTMLFormElement, name: string, value: string) {
  const el = form.elements.namedItem(name)
  if (!(el instanceof HTMLInputElement)) return
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set?.call(el, value)
  el.dispatchEvent(new Event("input", { bubbles: true }))
}

export function DemoLogin() {
  return (
    <Alert status="accent" data-slot="demo-login">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{tx.cheheomGyejeong}</Alert.Title>
        <Alert.Description>
          <span className="block break-keep">{tx.cheheomGyejeongAnnae}</span>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt>{tx.aidi}</dt>
            <dd data-slot="demo-login-id" className="font-semibold break-all">
              {DEMO_LOGIN}
            </dd>
            <dt>{tx.bimilbeonho}</dt>
            <dd
              data-slot="demo-login-password"
              className="font-semibold break-all"
            >
              {DEMO_PASSWORD}
            </dd>
          </dl>
        </Alert.Description>
        <Button
          size="sm"
          className="mt-2 self-start"
          data-slot="demo-login-submit"
          onPress={() => {
            const form = document.querySelector<HTMLFormElement>(
              "form[data-form=login]"
            )
            if (!form) return
            put(form, "email", DEMO_LOGIN)
            put(form, "password", DEMO_PASSWORD)
            form.requestSubmit()
          }}
        >
          {tx.cheheomGyejeongeuroRogeuin}
        </Button>
      </Alert.Content>
    </Alert>
  )
}

export function DemoSignup() {
  return (
    <p data-slot="demo-signup" className="text-sm break-keep text-muted">
      {tx.siheomSaeopjaBeonho(DEMO_BIZ_NO)}
    </p>
  )
}

export function DemoLocked() {
  return (
    <Alert status="warning" data-slot="demo-locked">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{tx.demoeseoneunBakkulSu}</Alert.Title>
        <Alert.Description>
          {tx.demoeseoneunBakkulSuEopseupnida}
        </Alert.Description>
      </Alert.Content>
    </Alert>
  )
}
