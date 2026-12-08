"use client"

// 계정 정보의 보기 → 수정 구역(1.11.0 바 ② · 고침 19 — 어드민 DetailSection 기준 · components/kit/detail-section.tsx).
// 「내 정보」(이름 · 연락처 · 알림 받을 이메일)와 「회사 연락처」(회사 전화 · 우편번호 · 사업장 주소)는 처음에 보기 · 「수정」을 누르면 그 구역만 폼(취소 · 저장).
// 한 번에 한 구역 — 구역들이 화면에서 떨어져 있어(사이에 회사 정보) 수정 중인 구역을 Provider가 든다. 저장하면 보기로 돌아가고 화면을 다시 읽는다(useSave)
// 비밀번호(6차 #1 — 맨 아래 · 「수정」을 눌러야 칸이 나온다): 보기 값은 가림 글 한 줄 · 다른 기기 안내는 구역 설명(보기 · 수정 모두 보인다)
import { createContext, useContext, useState } from "react"

import {
  CompanyForm,
  ManagerForm,
  PasswordForm,
} from "@/components/account/settings-forms"
import { DetailSection, DetailValues } from "@/components/kit/detail-section"
import type { Company, Manager } from "@/lib/api/types"
import {
  componentsAccountAccountSections as tx,
  componentsAccountSettingsForms as fx,
  appMyAccountPage as px,
} from "@/lib/copy/ko"
import { DemoLocked } from "@/components/account/demo-notice"
import { DEMO } from "@/lib/demo"

type Editing = "manager" | "company" | "password" | null
const Ctx = createContext<{
  editing: Editing
  setEditing: (e: Editing) => void
}>({ editing: null, setEditing: () => {} })

export function AccountEditing({ children }: { children: React.ReactNode }) {
  const [editing, setEditing] = useState<Editing>(null)
  return <Ctx.Provider value={{ editing, setEditing }}>{children}</Ctx.Provider>
}

export function ManagerSection({
  manager,
  title,
  description,
}: {
  manager: Manager
  title: string
  description?: React.ReactNode
}) {
  const { editing, setEditing } = useContext(Ctx)
  const close = () => setEditing(null)
  return (
    <DetailSection
      slot="manager"
      title={title}
      description={description}
      editing={editing === "manager"}
      locked={editing !== null && editing !== "manager"}
      onEdit={() => setEditing("manager")}
      view={
        <DetailValues
          items={[
            { label: tx.ireum, value: manager.name, slot: "view-name" },
            { label: tx.yeonrakcheo, value: manager.phone, slot: "view-phone" },
            {
              label: tx.alrimBateulImeil,
              value: manager.email,
              slot: "view-email",
            },
          ]}
        />
      }
      form={<ManagerForm manager={manager} onCancel={close} onSaved={close} />}
    />
  )
}

export function CompanySection({ company }: { company: Company }) {
  const { editing, setEditing } = useContext(Ctx)
  const close = () => setEditing(null)
  return (
    <DetailSection
      slot="company"
      title={px.hoesaYeonrakcheo}
      editing={editing === "company"}
      locked={editing !== null && editing !== "company"}
      onEdit={() => setEditing("company")}
      view={
        <DetailValues
          items={[
            {
              label: tx.hoesaJeonhwa,
              value: company.phone,
              slot: "view-company-phone",
            },
            {
              label: tx.upyeonbeonho,
              value: company.zip ?? tx.eopeum,
              slot: "view-zip",
            },
            {
              label: tx.saeopjangJuso,
              value: company.address,
              slot: "view-address",
            },
          ]}
        />
      }
      form={<CompanyForm company={company} onCancel={close} onSaved={close} />}
    />
  )
}

export function PasswordSection() {
  const { editing, setEditing } = useContext(Ctx)
  const close = () => setEditing(null)
  return (
    <DetailSection
      slot="password"
      title={tx.bimilbeonho}
      description={
        // 계약 1.10.0 R21 — 바꾸면 이 세션만 남고 다른 세션은 끊긴다(정책 ①)
        <span data-slot="password-note">{fx.bimilbeonhoreulBakkumyeon}</span>
      }
      editing={editing === "password"}
      locked={editing !== null && editing !== "password"}
      onEdit={() => setEditing("password")}
      view={
        <DetailValues
          items={[
            {
              label: tx.bimilbeonho,
              value: <span className="text-muted">{tx.bimilbeonhoGarim}</span>,
              slot: "view-password",
            },
          ]}
        />
      }
      form={
        <>
          {/* 데모 빌드 — 체험 계정은 비밀번호를 바꿀 수 없다(서버 403 DEMO_LOCKED · 계약 1.14.0) */}
          {DEMO && <DemoLocked />}
          <PasswordForm onCancel={close} onSaved={close} />
        </>
      }
    />
  )
}
