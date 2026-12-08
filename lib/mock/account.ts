// 목 API — 계정(contract/openapi.yaml 「계정」): 로그인 · 파일 올리기 · 가입 · 다시 신청 · 신청 취소(1.10.0) · 비밀번호 재설정(요청 · 확인) · 담당자 정보 ·
// 회사 연락처(1.10.0) · 비밀번호 바꾸기 · 세금계산서 정보(조회 · 저장) · 탈퇴. 로그아웃 · 내 정보(getMe)는 lib/mock/service.ts
// 규칙: 로그인 시도 제한(검수 7-7 — 이메일마다 연속 5번 실패면 5분 막음 · 해석) · 가입은 대기로 시작하고 로그인된다(R15) · 사업자번호는 형식(검증 숫자)만(A24) ·
//   동의는 문서 · 판 · 시각으로 남긴다(검수 7-1) · 재설정 메일은 없는 이메일이어도 같은 답(가입 여부를 드러내지 않음) · 토큰은 한 번 · 30분 ·
//   재설정 · 탈퇴하면 그 계정의 세션을 모두 지운다 · 탈퇴는 진행 중 주문 · 처리 중 환불이 있으면 거절(A22)
import "server-only"

import { randomUUID } from "node:crypto"

import type {
  AuthRejected,
  Company,
  Manager,
  Me,
  Problem,
  SignupRejected,
  TaxInfo,
  UploadedFile,
  WithdrawRejected,
} from "@/lib/api/types"

import { type MockResponse, ok } from "./http"
import {
  common,
  openSession,
  reject,
  remember,
  requireAccount,
  requireDealer,
  toMe,
} from "./service"
import {
  type StoredAccount,
  now,
  nowIso,
  reauths,
  noticeTo,
  sendMail,
  sessions,
  settings,
  state,
} from "./store"
import { DEMO, DEMO_LOGIN } from "@/lib/demo"
import { COMPANY } from "@/lib/site"

const MINUTE = 60_000
const LOCK_AFTER = 5
const LOCK_FOR = 5 * MINUTE
const RESET_FOR = 30 * MINUTE
/** 비밀번호 다시 확인이 통하는 시간 — 확인한 때부터 10분 고정(계약 1.9.0 · 손 시험 ⑤) */
const REAUTH_FOR = 10 * MINUTE
/** 데모 빌드(lib/demo.ts)의 체험 계정이면 비밀번호 변경 · 탈퇴를 막는다(계약 1.14.0 DEMO_LOCKED — 백엔드와 같은 규칙 · 데모가 아니면 늘 거짓) */
const demoLocked = (email: string) =>
  DEMO && DEMO_LOGIN !== "" && email.toLowerCase() === DEMO_LOGIN.toLowerCase()

const FILE_MAX = 4 * 1024 * 1024 // 데모 전환(2026-11-17 · 계약 1.14.0) — 전 10MB

const isText = (v: unknown, min: number, max: number): v is string =>
  typeof v === "string" && v.trim().length >= min && v.length <= max
const isEmail = (v: unknown): v is string =>
  typeof v === "string" &&
  v.length <= 254 &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
/** 전화 꼴(계약 1.10.0 PhoneInput · 결정 ⑮ — 0으로 시작 · 숫자 9-11자리 · 하이픈은 있어도 없어도). 요청에만 건다(옛 값 · 얼린 배송지는 그대로) — 백엔드 src/shop/rules.ts PHONE_RE와 같다 */
const PHONE_RE = /^0[0-9]{1,2}-?[0-9]{3,4}-?[0-9]{4}$/
const isPhone = (v: unknown): v is string =>
  typeof v === "string" && v.length <= 20 && PHONE_RE.test(v.trim())
/** 우편번호(계약 1.10.0 · 정책 ⑪) — 숫자 5자리 */
const ZIP_RE = /^[0-9]{5}$/

/** 사업자등록번호 검증 숫자(국세청 규칙 — 가중치 1 3 7 1 3 7 1 3 5 · 9번째 자리 ×5의 10의 자리를 더함) */
export function bizNoValid(v: string): boolean {
  if (!/^[0-9]{10}$/.test(v)) return false
  const d = [...v].map(Number)
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5]
  let sum = w.reduce((s, x, i) => s + x * d[i], 0)
  sum += Math.floor((d[8] * 5) / 10)
  return (10 - (sum % 10)) % 10 === d[9]
}

/** 회사 칸(계약 1.10.0 CompanyInput — 가입 · 다시 신청) — 우편번호 필수 · 전화 꼴 */
const companyOf = (v: unknown): Company | null => {
  const c = (v ?? {}) as Record<string, unknown>
  return isText(c.name, 1, 60) &&
    typeof c.bizNo === "string" &&
    isText(c.ceo, 1, 30) &&
    isText(c.address, 1, 120) &&
    isPhone(c.phone) &&
    typeof c.zip === "string" &&
    ZIP_RE.test(c.zip)
    ? {
        name: c.name.trim(),
        bizNo: c.bizNo,
        ceo: c.ceo.trim(),
        address: c.address.trim(),
        phone: c.phone.trim(),
        zip: c.zip,
      }
    : null
}

/** 담당자 칸(계약 1.10.0 ManagerInput — 가입 · 담당자 정보) — 전화 꼴 */
const managerOf = (v: unknown): Manager | null => {
  const m = (v ?? {}) as Record<string, unknown>
  return isText(m.name, 1, 30) && isPhone(m.phone) && isEmail(m.email)
    ? { name: m.name.trim(), phone: m.phone.trim(), email: m.email }
    : null
}

const extraOf = (acc: StoredAccount) => state().extras.get(acc.id)!

/** 가입 신청 기록(CC-13) — 지금 · 올린 파일의 이름 · 크기 · 형식 · 지난 반려 사유 */
function applied(fileId: string, previousRejectReason: string | null) {
  const f = state().uploads.get(fileId)
  return {
    appliedAt: nowIso(),
    bizCert: f ? { name: f.name, size: f.size, contentType: f.type } : null,
    previousRejectReason,
  }
}
const byEmail = (email: string) =>
  state().accounts.find(
    (a) =>
      a.email.toLowerCase() === email.toLowerCase() && a.status !== "withdrawn"
  )
const dropSessions = (accountId: string) => {
  for (const [token, id] of sessions())
    if (id === accountId) {
      sessions().delete(token)
      reauths().delete(token) // 다시 확인도 세션과 함께(계약 1.9.0)
    }
}

/** 비밀번호 시도 셈 — 로그인 · 비밀번호 다시 확인이 같이 쓴다(계약 1.9.0 · 결정 8절 2 — 같은 키 = 로그인 이메일 소문자 · 5번 → 5분).
 *  막힌 동안은 맞아도 429 · 틀리면 셈(다섯째는 429 · 아니면 wrong) · 맞으면 셈을 지우고 null */
function attempt(
  key: string,
  right: boolean,
  wrong: () => MockResponse<never, AuthRejected>
): MockResponse<never, AuthRejected> | null {
  const fails = state().loginFails
  const f = fails.get(key) ?? { count: 0, until: null }
  if (f.until !== null && now() < f.until)
    return reject("auth", 429, "TOO_MANY_ATTEMPTS", "auth-rejected", {
      retryAfter: Math.ceil((f.until - now()) / 1000),
    })
  if (!right) {
    const count = f.until !== null ? 1 : f.count + 1
    fails.set(key, {
      count,
      until: count >= LOCK_AFTER ? now() + LOCK_FOR : null,
    })
    return count >= LOCK_AFTER
      ? reject("auth", 429, "TOO_MANY_ATTEMPTS", "auth-rejected", {
          retryAfter: LOCK_FOR / 1000,
        })
      : wrong()
  }
  fails.delete(key)
  return null
}

// ── 로그인 ─────────────────────────────────────────────────

/** 로그인 — 성공이면 Me와 새 세션 토큰(라우트가 쿠키로). 실패 5번이면 5분 막음(429 · retryAfter).
 *  비밀번호가 맞을 때만 정지 · 탈퇴를 알린다(계약 1.10.0 · 8-① · 정책 ⑫ — 틀리면 401 그대로 · 계정이 있는지 드러내지 않음): 정지 403 ACCOUNT_SUSPENDED ·
 *  살아 있는 계정 없이 탈퇴한 계정뿐이면 403 ACCOUNT_WITHDRAWN — 둘 다 세션을 열지 않는다. 차례 400 → 429 → 401 → 403 */
export function login(
  body: unknown
): MockResponse<Me, AuthRejected | Problem> & { token?: string } {
  const b = (body ?? {}) as { email?: unknown; password?: unknown }
  if (!isEmail(b.email) || typeof b.password !== "string")
    return common(
      400,
      "BAD_REQUEST",
      "bad-request",
      "이메일과 비밀번호를 입력해 주십시오."
    )
  const email = b.email.toLowerCase()
  const acc = byEmail(b.email)
  // 살아 있는 계정이 없으면 같은 이메일의 탈퇴 계정(가장 나중 것 — 백엔드와 같게) — 비밀번호가 맞으면 「탈퇴한 계정」
  const gone = acc
    ? undefined
    : state()
        .accounts.filter(
          (a) => a.status === "withdrawn" && a.email.toLowerCase() === email
        )
        .at(-1)
  const who = acc ?? gone
  const stop = attempt(
    email,
    !!who && extraOf(who).password === b.password,
    () => reject("auth", 401, "INVALID_CREDENTIALS", "auth-rejected")
  )
  if (stop) return stop
  if (!acc) return reject("auth", 403, "ACCOUNT_WITHDRAWN", "auth-rejected")
  if (acc.status === "suspended")
    return reject("auth", 403, "ACCOUNT_SUSPENDED", "auth-rejected")
  return { ...ok(toMe(acc)), token: openSession(acc.id) }
}

// ── 파일 · 가입 ─────────────────────────────────────────────

/** 파일 내용의 형식 — JPEG(FF D8 FF) · PNG(8바이트 서명)만. 적어 보낸 형식은 믿지 않는다(계약 1.6.0 — 백엔드 src/shop/account.ts sniffImage와 같게) */
function sniffImage(b: Uint8Array): "image/jpeg" | "image/png" | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return "image/jpeg"
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (b.length >= png.length && png.every((v, i) => b[i] === v))
    return "image/png"
  return null
}

/** 파일 올리기 — JPG · PNG · 4MB까지(아니면 409 FILE_INVALID — 형식은 내용으로 판정 · 계약 1.6.0). 남기는 형식도 판정한 값 */
export function uploadFile(
  file: {
    name: string
    size: number
    /** 파일 앞머리(형식 판정 — 8바이트면 된다) */
    head: Uint8Array
  } | null
): MockResponse<UploadedFile, SignupRejected | Problem> {
  if (!file)
    return common(
      400,
      "BAD_REQUEST",
      "bad-request",
      "파일(file)을 하나 보내 주십시오."
    )
  if (file.size > FILE_MAX || file.size === 0)
    return reject("signup", 409, "FILE_INVALID", "signup-rejected")
  const type = sniffImage(file.head)
  if (type === null)
    return reject("signup", 409, "FILE_INVALID", "signup-rejected")
  const s = state()
  const id = `up-${s.seq.upload++}`
  s.uploads.set(id, { id, name: file.name, size: file.size, type })
  return ok({ id, name: file.name, size: file.size }, 201)
}

/** 올린 파일을 이 계정이 붙일 수 있는가 — 올린 적이 있고, 다른 계정(탈퇴 · 취소한 계정 포함)이 이미 붙인 파일이 아니다.
 *  자기 계정이 쓰던 파일은 받는다(다시 신청). 백엔드 src/shop/account.ts uploadOf와 같은 규칙 — 아니면 409 FILE_INVALID */
function fileUsable(id: string, me: string | null = null) {
  const s = state()
  if (!s.uploads.has(id)) return false
  for (const [owner, extra] of s.extras)
    if (owner !== me && extra.bizCertFileId === id) return false
  return true
}

/** 가입 — 대기 계정을 만들고 로그인(토큰 — 라우트가 쿠키로). 거절 순서는 계약 SignupRejectionCode 순서 */
export function signup(
  body: unknown,
  key: string | null
): MockResponse<Me, SignupRejected | Problem> & { token?: string } {
  let token: string | undefined
  const r = remember("signup", key, body, () => {
    const b = (body ?? {}) as Record<string, unknown>
    const company = companyOf(b.company)
    const manager = managerOf(b.manager)
    if (
      !isEmail(b.email) ||
      !isText(b.password, 8, 128) ||
      !company ||
      !manager ||
      typeof b.bizCertFileId !== "string" ||
      !Array.isArray(b.agreements)
    )
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "이메일 · 비밀번호(8자 이상) · 회사(우편번호 숫자 5자리 · 전화는 0으로 시작하는 번호) · 담당자 · 사업자등록증 · 동의를 확인해 주십시오."
      )
    const agreed = (
      b.agreements as { doc?: unknown; version?: unknown }[]
    ).filter((a) =>
      settings.documents.some(
        (d) => d.doc === a?.doc && d.version === a?.version
      )
    )
    if (settings.documents.some((d) => !agreed.some((a) => a.doc === d.doc)))
      return reject("signup", 409, "AGREEMENT_REQUIRED", "signup-rejected")
    if (!bizNoValid(company.bizNo))
      return reject("signup", 409, "BIZNO_INVALID", "signup-rejected")
    const s = state()
    // 살아 있는 계정(탈퇴 아님)이 쓰는 이메일만 — 탈퇴한 계정의 이메일로는 다시 가입할 수 있다(계약 1.10.0 · 결정 ⑨)
    if (
      s.accounts.some(
        (a) =>
          a.email.toLowerCase() === (b.email as string).toLowerCase() &&
          a.status !== "withdrawn"
      )
    )
      return reject("signup", 409, "EMAIL_TAKEN", "signup-rejected")
    if (
      s.accounts.some(
        (a) => a.company.bizNo === company.bizNo && a.status !== "withdrawn"
      )
    )
      return reject("signup", 409, "BIZNO_TAKEN", "signup-rejected")
    if (!fileUsable(b.bizCertFileId))
      return reject("signup", 409, "FILE_INVALID", "signup-rejected")
    const acc: StoredAccount = {
      id: `acc-new-${s.seq.account++}`,
      email: b.email as string,
      status: "pending",
      rejectReason: null,
      grade: null,
      company,
      manager,
      discountRate: 0,
      offer: { categories: [] },
      contractPrices: {},
      short: "새 가입(승인 대기)",
      story: "화면에서 방금 가입한 계정",
    }
    s.accounts.push(acc)
    s.extras.set(acc.id, {
      password: b.password as string,
      taxInfo: null,
      bizCertFileId: b.bizCertFileId,
      ...applied(b.bizCertFileId, null),
      firstAppliedAt: nowIso(),
      agreements: agreed.map((a) => ({
        doc: a.doc as "terms" | "privacy",
        version: a.version as string,
        at: nowIso(),
      })),
    })
    sendMail(
      noticeTo(acc),
      `[${COMPANY.name}] 가입 신청을 받았습니다`,
      "담당자가 사업자 정보를 확인한 뒤 승인 결과를 메일로 알려 드립니다."
    )
    token = openSession(acc.id)
    return ok(toMe(acc), 201)
  })
  // 같은 키로 다시 보냈으면(연결이 끊겨) 처음 결과를 돌려주고 그 계정으로 새 세션을 연다 — 쿠키를 못 받은 채 끝나지 않게
  if (!token && r.ok) token = openSession(r.body.id)
  return token ? { ...r, token } : r
}

/** 반려 뒤 다시 신청 — 반려 계정만(NOT_REJECTED) · 회사 정보와 사업자등록증을 고쳐 대기로 */
export function resubmitSignup(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<Me, SignupRejected | Problem> {
  // 멱등 기록은 세션 토큰 범위(탈퇴와 같은 까닭 — 세션이 끝난 뒤 같은 키로 다시 보내도 처음 결과)
  return remember(`resubmit:${cookie ?? ""}`, key, body, () => {
    const g = requireAccount(cookie)
    if (g.fail) return g.fail
    const acc = g.acc

    if (acc.status !== "rejected")
      return reject("signup", 409, "NOT_REJECTED", "signup-rejected")
    const b = (body ?? {}) as Record<string, unknown>
    const company = companyOf(b.company)
    if (!company || typeof b.bizCertFileId !== "string")
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "회사 정보(우편번호 숫자 5자리 · 전화는 0으로 시작하는 번호)와 사업자등록증 파일을 확인해 주십시오."
      )
    if (!bizNoValid(company.bizNo))
      return reject("signup", 409, "BIZNO_INVALID", "signup-rejected")
    const s = state()
    if (
      s.accounts.some(
        (a) =>
          a.id !== acc.id &&
          a.company.bizNo === company.bizNo &&
          a.status !== "withdrawn"
      )
    )
      return reject("signup", 409, "BIZNO_TAKEN", "signup-rejected")
    if (!fileUsable(b.bizCertFileId, acc.id))
      return reject("signup", 409, "FILE_INVALID", "signup-rejected")
    // 지난 반려 사유는 남긴다(어드민 M02가 「지난 반려」로 보인다 — CC-13)
    Object.assign(extraOf(acc), {
      bizCertFileId: b.bizCertFileId,
      ...applied(b.bizCertFileId, acc.rejectReason),
    })
    Object.assign(acc, { company, status: "pending", rejectReason: null })
    return ok(toMe(acc))
  })
}

/** 가입 신청 취소(계약 1.10.0 · 정책 ⑬) — 승인 대기 · 반려 계정만(아니면 409 NOT_PENDING · 바뀌지 않음) · 비밀번호 없이 지금 세션으로.
 *  계정은 탈퇴(withdrawn) · 세션을 모두 지운다 — 같은 이메일 · 사업자번호로 다시 가입할 수 있다(결정 ⑨). 차례 401 → 409.
 *  멱등 기록은 세션 토큰 범위(탈퇴와 같은 까닭 — 취소하면 세션이 사라져, 같은 키로 다시 보낸 요청이 401이 아니라 처음 결과 204를 받게) */
export function cancelSignup(
  cookie: string | undefined,
  key: string | null
): MockResponse<null, SignupRejected | Problem> {
  return remember(`signup-cancel:${cookie ?? ""}`, key, null, () => {
    const g = requireAccount(cookie)
    if (g.fail) return g.fail
    if (g.acc.status !== "pending" && g.acc.status !== "rejected")
      return reject("signup", 409, "NOT_PENDING", "signup-rejected")
    g.acc.status = "withdrawn"
    dropSessions(g.acc.id)
    return ok(null, 204)
  })
}

// ── 비밀번호 ───────────────────────────────────────────────

/** 재설정 메일 — 없는 이메일이어도 같은 답(202). 있으면 30분짜리 토큰을 메일로 */
export function requestPasswordReset(body: unknown): MockResponse<null> {
  const email = (body as { email?: unknown } | undefined)?.email
  const acc = isEmail(email) ? byEmail(email) : undefined
  if (acc) {
    const token = randomUUID()
    state().resetTokens.set(token, {
      accountId: acc.id,
      expires: now() + RESET_FOR,
      used: false,
    })
    sendMail(
      acc.email,
      `[${COMPANY.name}] 비밀번호 재설정`,
      `30분 안에 이 링크에서 새 비밀번호를 정해 주십시오: /password-reset?token=${token}`
    )
  }
  return ok(null, 202)
}

/** 새 비밀번호 — 토큰 한 번 · 30분. 바꾸면 그 계정의 세션을 모두 지운다(다시 로그인) */
export function confirmPasswordReset(
  body: unknown
): MockResponse<null, AuthRejected | Problem> {
  const b = (body ?? {}) as { token?: unknown; password?: unknown }
  if (typeof b.token !== "string" || !isText(b.password, 8, 128))
    return common(
      400,
      "BAD_REQUEST",
      "bad-request",
      "새 비밀번호를 8자 이상 입력해 주십시오."
    )
  const t = state().resetTokens.get(b.token)
  if (t?.used) return reject("auth", 409, "TOKEN_USED", "auth-rejected")
  if (!t || now() > t.expires)
    return reject("auth", 409, "TOKEN_EXPIRED", "auth-rejected")
  t.used = true
  state().extras.get(t.accountId)!.password = b.password
  dropSessions(t.accountId)
  return ok(null, 204)
}

// ── 비밀번호 다시 확인(계약 1.9.0 · 손 시험 ⑤) ─────────────

/** 이 세션의 「최근 확인」이 끝나는 때(ms) — 확인하지 않았거나 지났으면 null(시계는 목 시계 — 판정 표가 10분 지남을 잰다) */
function reauthUntil(cookie: string | undefined): number | null {
  const until = cookie ? reauths().get(cookie) : undefined
  return until !== undefined && now() < until ? until : null
}
const reauthState = (until: number | null) => ({
  until: until === null ? null : new Date(until).toISOString(),
})

/** getReauth — 401 → 200(until 또는 null) */
export function getReauth(
  cookie: string | undefined
): MockResponse<{ until: string | null }> {
  const g = requireAccount(cookie)
  if (g.fail) return g.fail
  return ok(reauthState(reauthUntil(cookie)))
}

/** reauthenticate — 401 → 400 → 429 → 401 WRONG_PASSWORD(셈은 로그인과 같이) · 맞으면 이 세션에 지금 + 10분(고정) */
export function reauthenticate(
  cookie: string | undefined,
  body: unknown
): MockResponse<{ until: string | null }, AuthRejected | Problem> {
  const g = requireAccount(cookie)
  if (g.fail) return g.fail
  const password = (body as { password?: unknown } | undefined)?.password
  if (typeof password !== "string")
    return common(
      400,
      "BAD_REQUEST",
      "bad-request",
      "현재 비밀번호(password)를 보내 주십시오."
    )
  const stop = attempt(
    g.acc.email.toLowerCase(),
    extraOf(g.acc).password === password,
    () => reject("auth", 401, "WRONG_PASSWORD", "auth-rejected")
  )
  if (stop) return stop
  const until = now() + REAUTH_FOR
  reauths().set(cookie!, until)
  return ok(reauthState(until))
}

/** 쓰기 둘(비밀번호 · 담당자 정보)의 문 — 확인하지 않았거나 지났으면 403 REAUTH_REQUIRED(바뀌지 않음) */
const needReauth = (cookie: string | undefined) =>
  reauthUntil(cookie) === null
    ? reject("auth", 403, "REAUTH_REQUIRED", "auth-rejected")
    : null

/** 비밀번호 바꾸기 — 다시 확인 뒤 10분 안에 새 비밀번호만(계약 1.9.0). 차례 401 → 403 → 400.
 *  바꾸면 이 세션만 남기고 이 계정의 다른 세션을 모두 끊는다(계약 1.10.0 R21 · 정책 ① — 이 세션의 다시 확인 창은 그대로) */
export function changePassword(
  cookie: string | undefined,
  body: unknown
): MockResponse<null, AuthRejected | Problem> {
  const g = requireAccount(cookie)
  if (g.fail) return g.fail
  // 데모 체험 계정(계약 1.14.0 — 401 다음 · 다른 403 · 400보다 먼저)
  if (demoLocked(g.acc.email)) return common(403, "DEMO_LOCKED", "demo-locked")
  const stop = needReauth(cookie)
  if (stop) return stop
  const b = (body ?? {}) as { next?: unknown }
  if (!isText(b.next, 8, 128))
    return common(
      400,
      "BAD_REQUEST",
      "bad-request",
      "새 비밀번호를 8자 이상 입력해 주십시오."
    )
  extraOf(g.acc).password = b.next
  for (const [token, id] of sessions())
    if (id === g.acc.id && token !== cookie) {
      sessions().delete(token)
      reauths().delete(token)
    }
  return ok(null, 204)
}

// ── 내 정보 ────────────────────────────────────────────────

/** 담당자 정보 바꾸기(R14) — 회사 · 사업자 정보는 바꾸지 않는다(Q7 — 문의로) · 비밀번호 다시 확인 뒤 10분 안에만(계약 1.9.0) */
export function updateProfile(
  cookie: string | undefined,
  body: unknown
): MockResponse<Me, AuthRejected | Problem> {
  const g = requireAccount(cookie)
  if (g.fail) return g.fail
  // 다시 확인 뒤 10분 안에만(계약 1.9.0) — 차례 401 → 403 → 400
  const stop = needReauth(cookie)
  if (stop) return stop
  const manager = managerOf(
    (body as { manager?: unknown } | undefined)?.manager
  )
  if (!manager)
    return common(
      400,
      "BAD_REQUEST",
      "bad-request",
      "담당자 이름(30자까지) · 연락처 · 이메일을 확인해 주십시오."
    )
  g.acc.manager = manager
  return ok(toMe(g.acc))
}

/** 회사 연락처 고치기(계약 1.10.0 updateCompany · 8-② · 결정 ⑩) — 전화 · 우편번호 · 주소 세 칸 함께 · 승인 거래처 · 다시 확인 뒤 10분 안에만.
 *  상호 · 사업자등록번호 · 대표자 등 다른 칸을 보내면 400(문의로 — Q7). 얼린 주문 배송지 · 세금계산서 정보는 그대로.
 *  차례 401 → 403(승인 — 정지면 ACCOUNT_SUSPENDED) → 403(다시 확인) → 400. 멱등 기록은 세션 토큰 범위 */
export function updateCompany(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<Me, AuthRejected | Problem> {
  return remember(`company:${cookie ?? ""}`, key, body, () => {
    const g = requireDealer(cookie)
    if (g.fail) return g.fail
    const stop = needReauth(cookie)
    if (stop) return stop
    const b = (body ?? {}) as Record<string, unknown>
    const extra = Object.keys(b).filter(
      (k) => k !== "phone" && k !== "zip" && k !== "address"
    )
    if (
      extra.length ||
      !isPhone(b.phone) ||
      typeof b.zip !== "string" ||
      !ZIP_RE.test(b.zip) ||
      !isText(b.address, 1, 120)
    )
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        extra.length
          ? "상호 · 사업자등록번호 · 대표자는 직접 고칠 수 없습니다. 고객센터로 문의해 주십시오."
          : "전화(0으로 시작하는 번호) · 우편번호(숫자 5자리) · 주소를 확인해 주십시오."
      )
    g.acc.company = {
      ...g.acc.company,
      phone: b.phone.trim(),
      zip: b.zip,
      address: b.address.trim(),
    }
    return ok(toMe(g.acc))
  })
}

export function getTaxInfo(
  cookie: string | undefined
): MockResponse<TaxInfo | null> {
  const g = requireDealer(cookie)
  return g.fail ?? ok(extraOf(g.acc).taxInfo)
}

/** 세금계산서 정보 저장(통째로 바꿈 — A17) */
export function saveTaxInfo(
  cookie: string | undefined,
  body: unknown
): MockResponse<TaxInfo> {
  const g = requireDealer(cookie)
  if (g.fail) return g.fail
  const b = (body ?? {}) as Record<string, unknown>
  if (
    !isText(b.companyName, 1, 60) ||
    typeof b.bizNo !== "string" ||
    !/^[0-9]{10}$/.test(b.bizNo) ||
    !isText(b.ceo, 1, 30) ||
    !isText(b.businessType, 1, 30) ||
    !isText(b.businessItem, 1, 30) ||
    !isEmail(b.email)
  )
    return common(
      400,
      "BAD_REQUEST",
      "bad-request",
      "상호 · 사업자등록번호(숫자 10자리) · 대표자 · 업태 · 종목 · 수신 이메일을 확인해 주십시오."
    )
  const info: TaxInfo = {
    companyName: b.companyName.trim(),
    bizNo: b.bizNo,
    ceo: b.ceo.trim(),
    businessType: b.businessType.trim(),
    businessItem: b.businessItem.trim(),
    email: b.email,
  }
  extraOf(g.acc).taxInfo = info
  return ok(info)
}

// ── 탈퇴 ───────────────────────────────────────────────────

const ACTIVE = [
  "awaiting_payment",
  "paid",
  "preparing",
  "cancel_requested",
  "return_requested",
]

/** 탈퇴(검수 7-2) — 비밀번호 확인 · 진행 중 주문 · 처리 중 환불이 있으면 거절(A22). 되면 세션을 모두 지운다.
 *  멱등 기록은 세션 토큰 범위 — 탈퇴하면 세션이 사라지므로, 계정 범위로 두면 끊겨서 같은 키로 다시 보낸 요청이 401을 받는다(처음 결과 204가 아니라) */
export function withdraw(
  cookie: string | undefined,
  body: unknown,
  key: string | null
): MockResponse<null, WithdrawRejected | Problem> {
  return remember(`withdraw:${cookie ?? ""}`, key, body, () => {
    const g = requireAccount(cookie)
    if (g.fail) return g.fail
    const acc = g.acc
    // 데모 체험 계정(계약 1.14.0 — 401 다음 · 다른 403 · 400보다 먼저)
    if (demoLocked(acc.email)) return common(403, "DEMO_LOCKED", "demo-locked")

    const password = (body as { password?: unknown } | undefined)?.password
    if (typeof password !== "string")
      return common(
        400,
        "BAD_REQUEST",
        "bad-request",
        "비밀번호를 입력해 주십시오."
      )
    if (extraOf(acc).password !== password)
      return reject("withdraw", 409, "WRONG_PASSWORD", "withdraw-rejected")
    const mine = state().orders.filter((o) => o.accountId === acc.id)
    const active = mine.filter((o) => ACTIVE.includes(o.status)).length
    // 진행 중 주문 수(계약 1.10.0 · F가-17 — 탈퇴 화면이 건수를 보인다)
    if (active)
      return reject("withdraw", 409, "HAS_ACTIVE_ORDERS", "withdraw-rejected", {
        count: active,
      })
    if (mine.some((o) => o.payment.status === "refund_pending"))
      return reject("withdraw", 409, "HAS_PENDING_REFUND", "withdraw-rejected")
    acc.status = "withdrawn"
    // 장바구니 · 견적함 줄도 지운다 — 백엔드와 같게(화면 U26 탈퇴 안내 문구대로 · W6 W-05 — 탈퇴하면 로그인할 수 없어 보이지 않던 목 관례)
    state().carts.set(acc.id, [])
    state().baskets.set(acc.id, [])
    dropSessions(acc.id)
    return ok(null, 204)
  })
}
