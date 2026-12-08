"use client"

// U19 기업 회원가입(R12 · 검수 7-1) · U20 반려 뒤 다시 신청(A2) — 회사 칸은 둘이 같이 쓴다(CompanyFields)
// - 사업자등록증은 먼저 올리고(POST /uploads — JPG · PNG · 4MB — 계약 1.6.0 · 1.14.0에서 4MB · 2026-10-29 결정 — 사업자등록증은 이미지만) 그 id로 가입. 같은 파일로 다시 시도하면 올린 id · 멱등 키를 그대로(가입 하나)
// - 사업자등록번호는 숫자만 남기고 검증 숫자를 화면에서도 본다(A24 — 진위 확인은 2차). 하이픈은 적어도 된다
// - 동의는 지금 판(문서 · 판)으로 보낸다 — 서버가 시각과 함께 남긴다. 필수 둘
// - 거절은 그 칸 밑에(이메일 · 사업자번호 · 파일 · 동의), 나머지는 폼 위 알림. 성공하면 가입 상태 화면으로(대기 — R15)
//   이메일 · 사업자번호 중복은 설명(detail)과 「로그인 · 비밀번호 재설정」 링크까지(W8 개선 N2-4 · F가-12 · F가-20) · 서버가 거절하면 비밀번호 두 칸을 비운다(F가-09)
// - 우편번호(계약 1.10.0 · 정책 ⑪ — 필수): 「우편번호 찾기」(주문서와 같은 부품 — components/kit/postcode-button.tsx)가 우편번호 · 사업장 주소를 채운다 · 두 칸은 읽기 전용(6차 고침 17 — 상세 주소만 입력 · 못 불러오면 손으로)
// - 회사 전화 · 담당자 연락처 꼴(정책 ⑮ — 0으로 시작 · 숫자 9-11자리 · 하이픈 자유)은 화면이 먼저 본다(components/kit/phone.ts)
import { useRef, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Alert, Button, Checkbox } from "@heroui/react"

import { useAttemptKey } from "@/components/command/attempt"
import { useLeaveGuard } from "@/components/kit/leave-guard"
import { FileField } from "@/components/kit/file-field"
import { FormField, fieldsOf, focusFirst } from "@/components/kit/form-field"
import { PHONE_HINT, isPhone } from "@/components/kit/phone"
import { AddressFields, readAddress } from "@/components/kit/address-fields"
import { usePostcode } from "@/components/kit/postcode-button"
import {
  isRetryable,
  resubmitSignup,
  signup,
  uploadFile,
} from "@/lib/api/client"
import type { Company, Settings } from "@/lib/api/types"
import { componentsAccountSignupForm as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

const noop = () => () => {}
const useReady = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false
  )
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
const FILE_ACCEPT = ".jpg,.jpeg,.png,image/jpeg,image/png"
// 4MB(4,194,304바이트 — 데모 배포처 Vercel 함수 요청 본문 4.5MB 아래 · 데모 전환 2026-11-17 · 계약 1.14.0)
const FILE_MAX = 4 * 1024 * 1024

/** 사업자등록번호 검증 숫자(국세청 규칙 — 목 lib/mock/account.ts와 같은 규칙) */
export function bizNoValid(v: string) {
  if (!/^[0-9]{10}$/.test(v)) return false
  const d = [...v].map(Number)
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5]
  let sum = w.reduce((s, x, i) => s + x * d[i], 0)
  sum += Math.floor((d[8] * 5) / 10)
  return (10 - (sum % 10)) % 10 === d[9]
}

type Errors = Record<string, string>
type Notice = { title: string; text?: string; retry?: boolean } | null

/** 회사 칸 여섯 — 가입 · 다시 신청(우편번호 — 계약 1.10.0) */
function CompanyFields({
  company,
  errors,
}: {
  company?: Company
  errors: Partial<Record<string, React.ReactNode>>
}) {
  const pc = usePostcode({ detail: "addressDetail" })
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <FormField
        name="companyName"
        label={tc.sangho}
        autoComplete="organization"
        maxLength={60}
        defaultValue={company?.name}
        error={errors.companyName}
      />
      <FormField
        name="bizNo"
        label={tc.saeopjadeungrokbeonho}
        inputMode="numeric"
        maxLength={12}
        description={tx.sutja10jariHaipeunPoham}
        defaultValue={company?.bizNo}
        error={errors.bizNo}
      />
      <FormField
        name="ceo"
        label={tc.daepyoja}
        maxLength={30}
        defaultValue={company?.ceo}
        error={errors.ceo}
      />
      <FormField
        name="companyPhone"
        label={tx.hoesaJeonhwa}
        type="tel"
        inputMode="tel"
        maxLength={20}
        defaultValue={company?.phone}
        error={errors.companyPhone}
      />
      {/* 우편번호 찾기(⑪ · 6차 고침 17) — 우편번호 · 사업장 주소는 읽기 전용(누르면 팝업) · 상세 주소만 입력(components/kit/address-fields.tsx) */}
      <AddressFields
        pc={pc}
        zip={company?.zip}
        address={company?.address}
        errors={errors}
      />
    </div>
  )
}

function readCompany(
  get: (n: string) => string,
  errs: Errors
): Company & { zip: string } {
  const company = {
    name: get("companyName"),
    bizNo: get("bizNo").replace(/[^0-9]/g, ""),
    // 우편번호(계약 1.10.0 · 정책 ⑪ — 필수)
    ceo: get("ceo"),
    phone: get("companyPhone"),
  }
  if (!company.name) errs.companyName = tx.sanghoreulIpryeokhae
  if (!bizNoValid(company.bizNo)) errs.bizNo = tx.saeopjadeungrokbeonhoga
  if (!company.ceo) errs.ceo = tx.daepyojareulIpryeokhae
  if (!company.phone) errs.companyPhone = tx.hoesaJeonhwareulIpryeokhae
  else if (!isPhone(company.phone)) errs.companyPhone = PHONE_HINT
  // 우편번호 · 주소(기본 + 상세를 한 칸으로 — components/kit/address-fields.tsx)
  return { ...company, ...readAddress(get, errs) }
}

/** 사업자등록증 올리기 — 같은 파일이면 처음 올린 id(다시 시도 · 같은 가입 시도) */
function useUpload() {
  const last = useRef<{ sig: string; id: string } | null>(null)
  return async (file: File) => {
    const sig = `${file.name}:${file.size}:${file.lastModified}`
    if (last.current?.sig === sig)
      return { ok: true as const, id: last.current.id }
    const r = await uploadFile(file)
    if (!r.ok) return { ok: false as const, r }
    last.current = { sig, id: r.data.id }
    return { ok: true as const, id: r.data.id }
  }
}

/** 칸 밑 사유 — 짧은 제목(「이미 가입된 이메일이에요」). 파일은 형식 · 크기를 알려야 해 설명까지 */
const fieldMessage = (p: { code: string; title: string; detail?: string }) =>
  p.code === "FILE_INVALID" && p.detail ? `${p.title} — ${p.detail}` : p.title

/** 이미 있는 이메일 · 사업자번호 — 칸 밑에 제목 · 설명 · 로그인 · 비밀번호 재설정 링크(W8 개선 N2-4 · F가-12 · F가-20) */
const TAKEN_CODES = ["EMAIL_TAKEN", "BIZNO_TAKEN"]

function TakenError({ title, detail }: { title: string; detail?: string }) {
  const link = "font-semibold underline underline-offset-4"
  return (
    <>
      <strong className="font-semibold">{title}</strong>
      {detail && ` ${detail}`}{" "}
      <Link href="/login" className={link}>
        {tc.rogeuin}
      </Link>{" "}
      ·{" "}
      <Link href="/password-reset" className={link}>
        {tc.bimilbeonhoJaeseoljeong}
      </Link>
    </>
  )
}

const FIELD_OF: Record<string, string> = {
  EMAIL_TAKEN: "email",
  BIZNO_INVALID: "bizNo",
  BIZNO_TAKEN: "bizNo",
  FILE_INVALID: "bizCert",
  AGREEMENT_REQUIRED: "agree",
}

function FormNotice({ notice }: { notice: Notice }) {
  return (
    <div aria-live="polite" className="empty:hidden">
      {notice && (
        <Alert status="danger" data-slot="form-alert">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{notice.title}</Alert.Title>
            {notice.text && (
              <Alert.Description>{notice.text}</Alert.Description>
            )}
          </Alert.Content>
        </Alert>
      )}
    </div>
  )
}

/** 떠날 때 안내를 켜는 칸(6차 결과) — 비밀번호 · 파일 · 동의는 보지 않는다 */
const SIGNUP_DRAFT = [
  "email",
  "companyName",
  "bizNo",
  "ceo",
  "companyPhone",
  "zip",
  "address",
  "addressDetail",
  "managerName",
  "managerPhone",
  "managerEmail",
] as const

export function SignupForm({
  documents,
}: {
  documents: Settings["documents"]
}) {
  const router = useRouter()
  const ready = useReady()
  const attempt = useAttemptKey()
  const upload = useUpload()
  const formRef = useRef<HTMLFormElement>(null)
  const draft = useLeaveGuard(formRef, SIGNUP_DRAFT)
  const [agreed, setAgreed] = useState<Record<string, boolean>>({})
  const [errors, setErrors] = useState<Errors>({})
  const [taken, setTaken] = useState<{ field: string; detail?: string } | null>(
    null
  )
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  /** 칸 밑 사유 — 중복이면 설명 · 링크까지 */
  const errorOf = (name: string) =>
    errors[name] && taken?.field === name ? (
      <TakenError title={errors[name]} detail={taken.detail} />
    ) : (
      errors[name]
    )

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (pending) return
    const form = e.currentTarget
    setTaken(null)
    const get = fieldsOf(form)
    const fd = new FormData(form)
    const password = String(fd.get("password") ?? "")
    const errs: Errors = {}
    const email = get("email")
    if (!isEmail(email)) errs.email = tc.imeileulHwakinhaeJusipsio
    if (password.length < 8) errs.password = tc.n8jaIsangIpryeokhaeJusipsio
    else if (password !== String(fd.get("again") ?? ""))
      errs.again = tc.bimilbeonhogaIlchihaji
    const company = readCompany(get, errs)
    const file = fd.get("bizCert")
    if (!(file instanceof File) || !file.size)
      errs.bizCert = tx.saeopjadeungrokjeung
    const manager = {
      name: get("managerName"),
      phone: get("managerPhone"),
      email: get("managerEmail"),
    }
    if (!manager.name) errs.managerName = tx.damdangjaIreumeul
    if (!manager.phone) errs.managerPhone = tx.damdangjaYeonrakcheoreul
    else if (!isPhone(manager.phone)) errs.managerPhone = PHONE_HINT
    if (!isEmail(manager.email))
      errs.managerEmail = tx.damdangjaImeileulHwakinhae
    if (documents.some((d) => !agreed[d.doc]))
      errs.agree = tx.pilsuYakgwaneModuDonguihae
    setErrors(errs)
    if (Object.keys(errs).length) {
      if (errs.agree && Object.keys(errs).length === 1)
        form.querySelector<HTMLElement>("[data-slot=agree] input")?.focus()
      else focusFirst(form, errs)
      return
    }
    setPending(true)
    setNotice(null)
    const up = await upload(file as File)
    if (!up.ok) {
      setPending(false)
      if (up.r.problem.code === "FILE_INVALID")
        setErrors({ bizCert: fieldMessage(up.r.problem) })
      else
        setNotice({
          title: up.r.problem.title,
          text: up.r.problem.detail,
          retry: isRetryable(up.r),
        })
      return
    }
    const body = {
      email,
      password,
      company,
      manager,
      bizCertFileId: up.id,
      agreements: documents.map((d) => ({ doc: d.doc, version: d.version })),
    }
    const r = await signup(body, attempt.keyFor(JSON.stringify(body)))
    attempt.settle(r.ok || !isRetryable(r))
    if (r.ok) {
      return draft.done("/my/status", "replace", () => router.refresh())
    }
    setPending(false)
    // 서버가 거절하면 비밀번호 두 칸을 비운다(W8 개선 F가-09). 끊김(다시 시도)은 그대로
    if (!isRetryable(r))
      for (const n of ["password", "again"]) {
        const el = form.querySelector<HTMLInputElement>(`[name=${n}]`)
        if (el) el.value = ""
      }
    const field = FIELD_OF[r.problem.code]
    if (field) {
      setErrors({ [field]: fieldMessage(r.problem) })
      if (TAKEN_CODES.includes(r.problem.code))
        setTaken({ field, detail: r.problem.detail })
      if (field !== "agree" && field !== "bizCert")
        form.querySelector<HTMLElement>(`[name=${field}]`)?.focus()
    } else
      setNotice({
        title: r.problem.title,
        text: r.problem.detail,
        retry: isRetryable(r),
      })
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={submit}
      aria-label={tc.georaecheoGaip}
      className="flex flex-col gap-8"
    >
      <FormNotice notice={notice} />
      <fieldset className="flex min-w-0 flex-col gap-4">
        <legend className="mb-2 text-lg font-bold">{tx.rogeuinJeongbo}</legend>
        <FormField
          name="email"
          label={tx.imeilRogeuinAidi}
          className="max-w-xl"
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errorOf("email")}
        />
        <div className="flex max-w-xl flex-col gap-4">
          <FormField
            name="password"
            label={tx.bimilbeonho}
            type="password"
            autoComplete="new-password"
            description={tc.n8jaIsang}
            error={errors.password}
          />
          <FormField
            name="again"
            label={tx.bimilbeonhoHwakin}
            type="password"
            autoComplete="new-password"
            error={errors.again}
          />
        </div>
      </fieldset>

      <fieldset className="flex min-w-0 flex-col gap-4">
        <legend className="mb-2 text-lg font-bold">{tx.saeopjaJeongbo}</legend>
        <CompanyFields errors={{ ...errors, bizNo: errorOf("bizNo") }} />
        <FileField
          className="max-w-xl"
          name="bizCert"
          label={tx.saeopjadeungrokjeung2}
          accept={FILE_ACCEPT}
          acceptLabel="JPG · PNG"
          maxSize={FILE_MAX}
          isRequired
          description={tx.jpgPng4mbkkajiDamdangjaga}
          errorMessage={errors.bizCert}
        />
      </fieldset>

      <fieldset className="flex min-w-0 flex-col gap-4">
        <legend className="mb-2 text-lg font-bold">{tx.damdangja}</legend>
        <div className="flex max-w-xl flex-col gap-4">
          <FormField
            name="managerName"
            label={tx.ireum}
            autoComplete="name"
            maxLength={30}
            error={errors.managerName}
          />
          <FormField
            name="managerPhone"
            label={tc.yeonrakcheo}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            error={errors.managerPhone}
          />
          <FormField
            name="managerEmail"
            label={tx.imeil}
            type="email"
            inputMode="email"
            description={tx.jumunSeunginAlrimeul}
            error={errors.managerEmail}
          />
        </div>
      </fieldset>

      <fieldset data-slot="agree" className="flex min-w-0 flex-col gap-3">
        <legend className="mb-2 text-lg font-bold">{tx.yakgwanDongui}</legend>
        {documents.map((d) => (
          <div
            key={d.doc}
            className="flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            <Checkbox
              isSelected={!!agreed[d.doc]}
              onChange={(on) => setAgreed((a) => ({ ...a, [d.doc]: on }))}
              isInvalid={!!errors.agree && !agreed[d.doc]}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <span className="text-sm">
                  {d.title}({d.version}
                  {tx.beojeonEDonguihapnidaPilsu}
                </span>
              </Checkbox.Content>
            </Checkbox>
            <TextLink
              href={d.doc === "terms" ? "/terms" : "/privacy"}
              target="_blank"
            >
              {d.title}
              {tc.bogi}
              <span className="sr-only">{tc.saeChang}</span>
            </TextLink>
          </div>
        ))}
        {errors.agree && (
          <p className="text-sm text-danger-soft-foreground">{errors.agree}</p>
        )}
      </fieldset>

      <Button
        type="submit"
        size="lg"
        isPending={pending}
        isDisabled={!ready}
        data-slot="signup-submit"
        className="self-start"
      >
        {notice?.retry ? tc.dasiSido : tx.gaipSincheong}
      </Button>
    </form>
  )
}

/** 반려 뒤 다시 신청(A2) — 회사 정보 · 사업자등록증을 고쳐 대기로 */
export function ResubmitForm({ company }: { company: Company }) {
  const router = useRouter()
  const ready = useReady()
  const attempt = useAttemptKey()
  const upload = useUpload()
  const [errors, setErrors] = useState<Errors>({})
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (pending) return
    const form = e.currentTarget
    const errs: Errors = {}
    const next = readCompany(fieldsOf(form), errs)
    const file = new FormData(form).get("bizCert")
    if (!(file instanceof File) || !file.size) errs.bizCert = tx.sujeonghan
    setErrors(errs)
    if (focusFirst(form, errs)) return
    setPending(true)
    setNotice(null)
    const up = await upload(file as File)
    if (!up.ok) {
      setPending(false)
      setErrors({ bizCert: fieldMessage(up.r.problem) })
      return
    }
    const body = { company: next, bizCertFileId: up.id }
    const r = await resubmitSignup(body, attempt.keyFor(JSON.stringify(body)))
    attempt.settle(r.ok || !isRetryable(r))
    setPending(false)
    if (r.ok) return router.refresh()
    const field = FIELD_OF[r.problem.code]
    if (field) setErrors({ [field]: fieldMessage(r.problem) })
    else
      setNotice({
        title: r.problem.title,
        text: r.problem.detail,
        retry: isRetryable(r),
      })
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label={tx.jaesincheong}
      className="flex flex-col gap-4"
    >
      <FormNotice notice={notice} />
      <CompanyFields company={company} errors={errors} />
      <FileField
        className="max-w-xl"
        name="bizCert"
        label={tx.saeopjadeungrokjeungSae}
        accept={FILE_ACCEPT}
        acceptLabel="JPG · PNG"
        maxSize={FILE_MAX}
        isRequired
        description={tx.jpgPng4mbkkaji}
        errorMessage={errors.bizCert}
      />
      <Button
        type="submit"
        size="lg"
        isPending={pending}
        isDisabled={!ready}
        data-slot="resubmit"
        className="self-start"
      >
        {notice?.retry ? tc.dasiSido : tx.jaesincheong}
      </Button>
    </form>
  )
}
