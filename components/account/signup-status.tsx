// 승인 전 계정의 가입 상태 내용(R15 · A2) — 대기: 신청 내용 + 기다리는 동안 할 수 있는 것 / 반려: 사유 + 수정 후 재신청
// 대기 제목 머리에 「승인 대기」(W8 개선 F가-04 — 머리글 상태 표시 · 홈과 같은 말)
// U16 마이페이지와 U20 가입 상태가 같은 부품을 쓴다(2026-11-06 — 마이페이지가 가입 상태 화면을 거쳐 들어가던 것을 고침)
// 대기 · 반려 모두 맨 아래 「가입 신청 취소」(계약 1.10.0 cancelSignup · 정책 ⑬ — components/account/signup-cancel.tsx)
import { Alert } from "@heroui/react"

import { bizNoLabel } from "@/components/account/biz-no"
import { SignupCancel } from "@/components/account/signup-cancel"
import { ResubmitForm } from "@/components/account/signup-form"
import { REVIEW_MODE } from "@/components/review/mode"
import { StaffActions } from "@/components/review/staff-actions"
import { signupStaff } from "@/components/review/staff-plans"
import type { Me } from "@/lib/api/types"
import {
  componentsAccountSignupStatus as tx,
  common as tc,
} from "@/lib/copy/ko"
import { DetailList } from "@/components/kit/detail-list"
import { TextLink } from "@/components/kit/text-link"

export function SignupStatus({ me }: { me: Me }) {
  if (me.status === "rejected")
    return (
      <div className="flex flex-col gap-6">
        <Alert status="danger" data-slot="status-rejected">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{tx.gaipiBanryeodoeeotseupnida}</Alert.Title>
            <Alert.Description>
              {tx.sayu}
              {me.rejectReason ?? tx.damdangjaegeMunuihae}
            </Alert.Description>
          </Alert.Content>
        </Alert>
        <section aria-labelledby="resubmit" className="flex flex-col gap-3">
          <h2 id="resubmit" className="text-lg font-bold">
            {tx.sujeongHuJaesincheong}
          </h2>
          <p className="text-sm text-muted">{tx.sayueMatgeSaeopjaJeongbo}</p>
          <ResubmitForm company={me.company} />
        </section>
        <SignupCancel company={me.company.name} />
      </div>
    )
  return (
    <div className="flex flex-col gap-6">
      <Alert status="accent" data-slot="status-pending">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{tx.seunginDaegiGaip}</Alert.Title>
          <Alert.Description>
            {tx.damdangjagaSaeopja} {me.manager.email}
            {tx.roMeileulBonaepnida}
          </Alert.Description>
        </Alert.Content>
      </Alert>
      <DetailList className="rounded-(--card-radius) border border-border bg-surface p-5">
        <dt className="text-muted">{tc.sangho}</dt>
        <dd>{me.company.name}</dd>
        <dt className="text-muted">{tc.saeopjadeungrokbeonho}</dt>
        <dd className="tabular-nums">{bizNoLabel(me.company.bizNo)}</dd>
        <dt className="text-muted">{tc.daepyoja}</dt>
        <dd>{me.company.ceo}</dd>
        <dt className="text-muted">{tx.damdangja}</dt>
        <dd>
          {me.manager.name} · {me.manager.phone}
        </dd>
      </DetailList>
      <p className="text-sm break-keep text-muted">
        {tx.seunginJeonedoSangpumgwa}{" "}
        <TextLink href="/products">{tx.sangpumBogi}</TextLink>
      </p>
      {/* 검토 모드 — 담당자 동작(가입 승인 · 반려 — W2 F8) */}
      {REVIEW_MODE && (
        <StaffActions title={tc.damdangjaDongjak} actions={signupStaff(me)} />
      )}
      <SignupCancel company={me.company.name} />
    </div>
  )
}
