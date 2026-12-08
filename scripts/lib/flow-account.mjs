// 기능 게이트의 API 판정 표 — 계정(W1 단위 13): 로그인 · 시도 제한 · 파일 · 가입 · 다시 신청 · 비밀번호 재설정 · 담당자 정보 · 비밀번호 바꾸기 · 세금계산서 · 탈퇴
//   + 계약 1.10.0(UW-22 — 나 계정): 정지 · 탈퇴 계정 로그인 403 · 정지 계정 연산 403 · 우편번호 · 전화 꼴 · 처음 신청일 · 회사 연락처 · 신청 취소 ·
//     다른 세션 끊기(R21) · 탈퇴 건수 · 「고른 거래처만」 상품
// check-flow.mjs가 상거래 표 뒤에 잇는다(위에서 아래로 상태가 이어진다 — ctx). 줄 모양은 같다: [이름, 요청, 기대]
// 목 계정 비밀번호는 모두 test1234(lib/mock/store.ts MOCK_PASSWORD). 시험 로그인 쿠키(check-flow가 계정마다 한 번 받아 둔다)를
// 끊지 않게, 세션을 지우는 일(재설정 · 탈퇴)은 이 표에서 가입한 새 계정으로만 한다
import { AGREED } from "./agreements.mjs"
const H = "acc-hanbit"
const D = "acc-dawon"
const REJECTED = "acc-mirae"
const PENDING = "acc-saebom" // 거래 표(flow-commerce)에서 승인한 계정 — 승인 메일을 본다
const SUSPENDED = "acc-gaon" // 정지된 거래처(계약 1.10.0 — 목 데이터) · 비밀번호 test1234
const WITHDRAWN_EMAIL = "sora@example.com" // 탈퇴 계정(목 데이터 acc-sora)
const AUDIENCE_ONLY = "tp-0330" // 「고른 거래처만」 — 다온만(계약 1.10.0 · 결정 ④)
const ACTIVE = [
  "awaiting_payment",
  "paid",
  "preparing",
  "cancel_requested",
  "return_requested",
]
const PW = "test1234"
const DAY = 86_400_000
const MINUTE = 60_000

/** 사업자등록번호 — 앞 9자리 + 검증 숫자(목 데이터 build.mjs bizNo와 같은 규칙) */
function bizNo(first9) {
  const d = first9.split("").map(Number)
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5]
  let sum = d.reduce((a, n, i) => a + n * w[i], 0)
  sum += Math.floor((d[8] * 5) / 10)
  return first9 + ((10 - (sum % 10)) % 10)
}
const NEW_BIZ = bizNo("999850345")
const CANCEL_BIZ = bizNo("999880234") // 신청 취소 · 다시 가입(1.10.0)
const FILE_DUP_BIZ = bizNo("999870123") // 다른 계정이 쓴 파일(FILE_INVALID 줄 — 다른 거절에 먼저 걸리지 않게 새 번호)
const WRONG_BIZ = NEW_BIZ.slice(0, 9) + ((Number(NEW_BIZ[9]) + 1) % 10)

/** api(user, method, url, body, key, raw) — check-flow의 요청 함수 · base — 게이트 서버 주소 */
// track — 주소 대조(실행) 기록(check-flow.mjs) · 이 파일이 fetch를 직접 쓰는 두 곳(로그인 · 가입 쿠키 · 파일 올리기)도 잡히게
export function accountRows(api, base, track = () => {}) {
  const ctx = {}
  const check = (ok, why) => (ok ? true : why)
  const staff = (path, body) => api(null, "POST", `/api/review/${path}`, body)
  /** 쿠키를 받아야 하는 요청(로그인 · 가입) — 응답의 Set-Cookie에서 name=value */
  const withCookie = async (url, body, key) => {
    track("POST", url)
    const r = await fetch(base + url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(key ? { "Idempotency-Key": key } : {}),
      },
      body: JSON.stringify(body),
    })
    const set = r.headers.get("set-cookie") ?? ""
    return {
      status: r.status,
      type: r.headers.get("content-type") ?? "",
      body: await r.json().catch(() => null),
      setCookie: set,
      cookie: set.split(";")[0] || null,
    }
  }
  const login = (email, password) =>
    withCookie("/api/auth/login", { email, password })
  // head: 파일 앞머리 바이트(형식은 서버가 내용으로 판정 — 계약 1.6.0) · 나머지는 0
  const JPEG = [0xff, 0xd8, 0xff, 0xe0]
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const PDF = [...Buffer.from("%PDF-1.4\n")]
  const upload = async (name, type, size, head = []) => {
    const bytes = new Uint8Array(size)
    bytes.set(head)
    const form = new FormData()
    form.append("file", new Blob([bytes], { type }), name)
    track("POST", "/api/uploads")
    const r = await fetch(`${base}/api/uploads`, { method: "POST", body: form })
    return {
      status: r.status,
      type: r.headers.get("content-type") ?? "",
      body: await r.json().catch(() => null),
    }
  }
  /** 줄마다 새로 올린 사업자등록증(id) — 다른 계정이 이미 쓴 파일로는 가입 · 다시 신청이 409 FILE_INVALID라(백엔드 uploadOf ·
   *  목도 같게) 성공을 기대하는 가입 · 다시 신청 줄은 앞 줄의 ctx.file을 다시 쓰지 않는다 */
  const freshFile = async () =>
    (await upload("사업자등록증.jpg", "image/jpeg", 2048, JPEG)).body?.id
  const signupBody = (over = {}) => ({
    email: "newco@example.com",
    password: "newpass123",
    company: {
      name: "새길상사",
      bizNo: NEW_BIZ,
      ceo: "오새길",
      address: "서울특별시 견본구 견본로 1",
      phone: "02-000-0005",
      zip: "04500",
    },
    manager: {
      name: "오새길",
      phone: "010-0000-0005",
      email: "newco@example.com",
    },
    bizCertFileId: ctx.file,
    agreements: [
      { doc: "terms", version: "2026-10-01" },
      { doc: "privacy", version: "2026-10-01" },
    ],
    ...over,
  })
  /** 회사 연락처(계약 1.10.0 CompanyContactPatch — 세 칸) */
  const contact = (over = {}) => ({
    phone: "0320000099",
    zip: "22020",
    address: "인천광역시 서구 견본대로 341",
    ...over,
  })
  const patchCompany = (user, body, raw) =>
    api(user, "PATCH", "/api/me/company", body, undefined, raw)
  const mails = async (to) =>
    (await api(null, "GET", "/api/review/mails")).body.filter(
      (m) => m.to === to
    )
  const tokenIn = (mail) => mail?.body.match(/token=([\w-]+)/)?.[1]

  return [
    // ── 로그인 · 시도 제한(검수 7-7) ──
    [
      "로그인 — 이메일 형식 틀림 → 400",
      () => login("not-an-email", PW),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "로그인 — 비밀번호 틀림 → 401",
      () => login("hanbit@example.com", "wrong-pass"),
      { status: 401, code: "INVALID_CREDENTIALS" },
    ],
    [
      "로그인 — 없는 이메일도 같은 답(가입 여부를 드러내지 않음)",
      () => login("nobody@example.com", PW),
      { status: 401, code: "INVALID_CREDENTIALS" },
    ],
    [
      "로그인 성공 — Me · HttpOnly 쿠키 · 그 쿠키로 /me",
      async () => {
        const r = await login("hanbit@example.com", PW)
        ctx.loginCookie = r.cookie
        ctx.setCookie = r.setCookie
        ctx.me = (
          await api(null, "GET", "/api/me", undefined, undefined, r.cookie)
        ).body
        return r
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.id === H &&
              /HttpOnly/i.test(ctx.setCookie) &&
              /SameSite=Lax/i.test(ctx.setCookie) &&
              ctx.me?.id === H,
            `${b.id} · ${ctx.setCookie} · /me ${ctx.me?.id}`
          ),
      },
    ],
    [
      "로그인 다섯 번 틀림 → 429 · retryAfter",
      async () => {
        for (let i = 0; i < 4; i++) await login("dawon@example.com", "wrong")
        return login("dawon@example.com", "wrong")
      },
      {
        status: 429,
        code: "TOO_MANY_ATTEMPTS",
        see: (b) => check(b.retryAfter > 0, `retryAfter ${b.retryAfter}`),
      },
    ],
    [
      "막힌 동안은 맞는 비밀번호도 429",
      () => login("dawon@example.com", PW),
      { status: 429, code: "TOO_MANY_ATTEMPTS" },
    ],
    [
      "5분 지나면(시계 +6분) 맞는 비밀번호로 로그인",
      async () => {
        await staff("clock", { shiftDays: (6 * MINUTE) / DAY })
        const r = await login("dawon@example.com", PW)
        await staff("clock", {})
        return r
      },
      { status: 200, see: (b) => check(b.id === D, b.id) },
    ],
    // 정지 · 탈퇴(계약 1.10.0 · 8-① · 정책 ⑫) — 비밀번호가 맞을 때만 알린다 · 세션을 열지 않는다
    [
      "로그인 — 정지 계정 · 비밀번호 틀림 → 401(정지를 드러내지 않음)",
      () => login("gaon@example.com", "wrong-pass"),
      { status: 401, code: "INVALID_CREDENTIALS" },
    ],
    [
      "로그인 — 정지 계정 · 맞는 비밀번호 → 403 ACCOUNT_SUSPENDED · 쿠키 없음",
      async () => {
        const r = await login("gaon@example.com", PW)
        ctx.suspendedSet = r.setCookie
        return r
      },
      {
        status: 403,
        code: "ACCOUNT_SUSPENDED",
        see: () => check(!ctx.suspendedSet, `Set-Cookie ${ctx.suspendedSet}`),
      },
    ],
    [
      "로그인 — 탈퇴 계정 · 비밀번호 틀림 → 401(탈퇴를 드러내지 않음)",
      () => login(WITHDRAWN_EMAIL, "wrong-pass"),
      { status: 401, code: "INVALID_CREDENTIALS" },
    ],
    [
      "로그인 — 탈퇴 계정 · 맞는 비밀번호 → 403 ACCOUNT_WITHDRAWN · 쿠키 없음",
      async () => {
        const r = await login(WITHDRAWN_EMAIL, PW)
        ctx.withdrawnSet = r.setCookie
        return r
      },
      {
        status: 403,
        code: "ACCOUNT_WITHDRAWN",
        see: () => check(!ctx.withdrawnSet, `Set-Cookie ${ctx.withdrawnSet}`),
      },
    ],
    // 정지 계정의 세션(정지와 같은 순간에 들어온 요청 — 시험 로그인으로 흉내) — 거래처 연산은 모두 403 · getMe · 로그아웃은 막지 않는다(계약 머리 설명 · Suspended)
    [
      "정지 계정 /me → 200 · status suspended(getMe는 막지 않음)",
      () => api(SUSPENDED, "GET", "/api/me"),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "suspended" && b.grade === null,
            `${b.status} · ${b.grade}`
          ),
      },
    ],
    [
      "정지 계정 — 장바구니 → 403 ACCOUNT_SUSPENDED",
      () => api(SUSPENDED, "GET", "/api/cart"),
      { status: 403, code: "ACCOUNT_SUSPENDED" },
    ],
    [
      "정지 계정 — 담기 → 403 ACCOUNT_SUSPENDED",
      () =>
        api(SUSPENDED, "POST", "/api/cart/lines", {
          lines: [{ productId: "bx-0101", quantity: 2 }],
        }),
      { status: 403, code: "ACCOUNT_SUSPENDED" },
    ],
    [
      "정지 계정 — 홈 내 거래 수 → 403 ACCOUNT_SUSPENDED",
      () => api(SUSPENDED, "GET", "/api/me/summary"),
      { status: 403, code: "ACCOUNT_SUSPENDED" },
    ],
    [
      "정지 계정 — 내 문의 → 403 ACCOUNT_SUSPENDED(승인 전도 되는 연산도)",
      () => api(SUSPENDED, "GET", "/api/inquiries"),
      { status: 403, code: "ACCOUNT_SUSPENDED" },
    ],
    [
      "정지 계정 — 비밀번호 다시 확인 상태 → 403 ACCOUNT_SUSPENDED",
      () => api(SUSPENDED, "GET", "/api/me/reauth"),
      { status: 403, code: "ACCOUNT_SUSPENDED" },
    ],
    [
      "정지 계정 — 상품은 손님처럼(가격 없음 · 거래처 연산 아님)",
      () => api(SUSPENDED, "GET", "/api/products/bx-0101"),
      {
        status: 200,
        see: (b) => check(b.price === null, JSON.stringify(b.price)),
      },
    ],
    [
      "정지 계정 — 로그아웃 204(막지 않음) · 그 쿠키는 손님",
      async () => {
        const own = (
          await withCookie("/api/review/login", { userId: SUSPENDED })
        ).cookie
        const r = await api(
          null,
          "POST",
          "/api/auth/logout",
          undefined,
          undefined,
          own
        )
        ctx.afterSuspendedLogout = (
          await api(null, "GET", "/api/me", undefined, undefined, own)
        ).status
        return { ...r, body: {} }
      },
      {
        status: 204,
        see: () =>
          check(
            ctx.afterSuspendedLogout === 401,
            `/me ${ctx.afterSuspendedLogout}`
          ),
      },
    ],

    // ── 파일 · 가입(R12 · 검수 7-1 · A24 · 계약 1.6.0 — 사업자등록증은 JPG · PNG만 · 형식은 내용으로) ──
    [
      "파일 — 형식이 다르면 409",
      () => upload("cert.txt", "text/plain", 100),
      { status: 409, code: "FILE_INVALID" },
    ],
    [
      "파일 — 4MB 넘으면 409(1.14.0 — 전에는 10MB)",
      () => upload("big.jpg", "image/jpeg", 4 * 1024 * 1024 + 1, JPEG),
      { status: 409, code: "FILE_INVALID" },
    ],
    [
      "파일 — 딱 4MB → 201(1.14.0 상한 포함)",
      () => upload("max.jpg", "image/jpeg", 4 * 1024 * 1024, JPEG),
      { status: 201 },
    ],
    [
      "파일 — PDF → 409(1.6.0 — 이미지만)",
      () => upload("사업자등록증.pdf", "application/pdf", 2048, PDF),
      { status: 409, code: "FILE_INVALID" },
    ],
    [
      "파일 — image/png라고 적은 PDF → 409(적어 보낸 형식은 믿지 않음)",
      () => upload("사업자등록증.png", "image/png", 2048, PDF),
      { status: 409, code: "FILE_INVALID" },
    ],
    [
      "파일 — 형식을 적지 않은 PNG → 201(내용으로 판정)",
      () => upload("cert.png", "application/octet-stream", 1024, PNG),
      { status: 201 },
    ],
    [
      "파일 — JPG → 201",
      async () => {
        const r = await upload("사업자등록증.jpg", "image/jpeg", 2048, JPEG)
        ctx.file = r.body?.id
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.name === "사업자등록증.jpg" && b.size === 2048,
            JSON.stringify(b)
          ),
      },
    ],
    [
      "가입 — 본문 깨짐 → 400",
      () => api(null, "POST", "/api/signup", { email: "x@example.com" }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "가입 — 우편번호 없음 → 400(계약 1.10.0 · 정책 ⑪ — 필수)",
      () =>
        api(null, "POST", "/api/signup", {
          ...signupBody(),
          company: { ...signupBody().company, zip: undefined },
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "가입 — 우편번호 4자리 → 400",
      () =>
        api(null, "POST", "/api/signup", {
          ...signupBody(),
          company: { ...signupBody().company, zip: "0450" },
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "가입 — 회사 전화 꼴 틀림(0으로 시작하지 않음) → 400(정책 ⑮)",
      () =>
        api(null, "POST", "/api/signup", {
          ...signupBody(),
          company: { ...signupBody().company, phone: "1588-0000" },
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "가입 — 담당자 전화 숫자 8자리 → 400(정책 ⑮ — 9-11자리)",
      () =>
        api(null, "POST", "/api/signup", {
          ...signupBody(),
          manager: { ...signupBody().manager, phone: "010-0000" },
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "가입 — 필수 동의 빠짐 → 409",
      () =>
        api(null, "POST", "/api/signup", {
          ...signupBody(),
          agreements: [{ doc: "terms", version: "2026-10-01" }],
        }),
      { status: 409, code: "AGREEMENT_REQUIRED" },
    ],
    [
      "가입 — 옛 판에 동의 → 409(지금 판이어야)",
      () =>
        api(null, "POST", "/api/signup", {
          ...signupBody(),
          agreements: [
            { doc: "terms", version: "2025-01-01" },
            { doc: "privacy", version: "2026-10-01" },
          ],
        }),
      { status: 409, code: "AGREEMENT_REQUIRED" },
    ],
    [
      "가입 — 사업자번호 검증 숫자 틀림 → 409",
      () =>
        api(null, "POST", "/api/signup", {
          ...signupBody(),
          company: { ...signupBody().company, bizNo: WRONG_BIZ },
        }),
      { status: 409, code: "BIZNO_INVALID" },
    ],
    [
      "가입 — 이미 있는 이메일 → 409",
      () =>
        api(null, "POST", "/api/signup", {
          ...signupBody(),
          email: "hanbit@example.com",
        }),
      { status: 409, code: "EMAIL_TAKEN" },
    ],
    [
      "가입 — 이미 가입된 사업자번호 → 409",
      async () => {
        const hanbit = (await api(H, "GET", "/api/me")).body
        return api(null, "POST", "/api/signup", {
          ...signupBody(),
          company: { ...signupBody().company, bizNo: hanbit.company.bizNo },
        })
      },
      { status: 409, code: "BIZNO_TAKEN" },
    ],
    [
      "가입 — 정지 계정의 사업자번호 → 409(정지도 살아 있는 계정 — 계약 1.10.0)",
      async () => {
        const gaon = (await api(SUSPENDED, "GET", "/api/me")).body
        return api(null, "POST", "/api/signup", {
          ...signupBody(),
          company: { ...signupBody().company, bizNo: gaon.company.bizNo },
        })
      },
      { status: 409, code: "BIZNO_TAKEN" },
    ],
    [
      "가입 — 올리지 않은 파일 → 409",
      () =>
        api(null, "POST", "/api/signup", {
          ...signupBody(),
          bizCertFileId: "up-nope",
        }),
      { status: 409, code: "FILE_INVALID" },
    ],
    [
      "가입 성공 — 대기 · 로그인 쿠키 · 그 쿠키로 /me 대기",
      async () => {
        const r = await withCookie("/api/signup", signupBody(), "k-signup-1")
        ctx.newCookie = r.cookie
        ctx.newMe = (
          await api(null, "GET", "/api/me", undefined, undefined, r.cookie)
        ).body
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.status === "pending" &&
              b.grade === null &&
              ctx.newMe?.status === "pending" &&
              b.company.zip === "04500" &&
              typeof b.appliedAt === "string" &&
              Math.abs(Date.parse(b.appliedAt) - Date.now()) < 5 * MINUTE,
            `${b.status} · /me ${ctx.newMe?.status} · zip ${b.company.zip} · appliedAt ${b.appliedAt}`
          ),
      },
    ],
    [
      "가입 — 다른 계정이 쓴 파일 → 409 FILE_INVALID(앞 줄 새길상사가 붙인 파일 · 자기 계정이 쓰던 파일은 다시 신청에서 받음)",
      () =>
        api(null, "POST", "/api/signup", {
          ...signupBody({ email: "filedup@example.com" }),
          company: { ...signupBody().company, bizNo: FILE_DUP_BIZ },
        }),
      { status: 409, code: "FILE_INVALID" },
    ],
    [
      "가입 — 같은 키를 다른 본문에 → 422",
      () =>
        withCookie(
          "/api/signup",
          signupBody({ email: "other@example.com" }),
          "k-signup-1"
        ),
      { status: 422, code: "IDEMPOTENCY_KEY_REUSED" },
    ],
    [
      "가입 — 같은 키로 다시(끊김) → 처음 결과 · 쿠키를 다시 준다",
      () => withCookie("/api/signup", signupBody(), "k-signup-1"),
      {
        status: 201,
        see: (b) => check(b.email === "newco@example.com", b.email),
      },
    ],
    [
      "새 가입 계정의 상품 가격은 없다(승인 전 — A1)",
      () =>
        api(
          null,
          "GET",
          "/api/products/bx-0101",
          undefined,
          undefined,
          ctx.newCookie
        ),
      {
        status: 200,
        see: (b) => check(b.price === null, JSON.stringify(b.price)),
      },
    ],

    // ── 「고른 거래처만」 상품(계약 1.10.0 · 요청서 2 · 결정 ④ — 손님 · 승인 전 · 목록 밖 거래처에게 숨김) ──
    [
      "고른 거래처만 — 손님 목록 · 분류에 없음",
      async () => {
        const r = await api(
          "guest",
          "GET",
          "/api/products?category=tape&size=48"
        )
        ctx.guestTape = (
          await api("guest", "GET", "/api/categories")
        ).body.find((c) => c.id === "tape")?.count
        return r
      },
      {
        status: 200,
        see: (b) =>
          check(
            !b.items.some((p) => p.id === AUDIENCE_ONLY) &&
              ctx.guestTape === b.total,
            `${b.items.map((p) => p.id)} · 분류 수 ${ctx.guestTape}`
          ),
      },
    ],
    [
      "고른 거래처만 — 손님이 주소로 열면 404 PRODUCT_NOT_OFFERED",
      () => api("guest", "GET", `/api/products/${AUDIENCE_ONLY}`),
      { status: 404, code: "PRODUCT_NOT_OFFERED" },
    ],
    [
      "고른 거래처만 — 승인 대기(이 표의 새 계정)도 404",
      () =>
        api(
          null,
          "GET",
          `/api/products/${AUDIENCE_ONLY}`,
          undefined,
          undefined,
          ctx.newCookie
        ),
      { status: 404, code: "PRODUCT_NOT_OFFERED" },
    ],
    [
      "고른 거래처만 — 목록 밖 거래처(한빛) 404 · 목록에 없음",
      async () => {
        ctx.hanbitTape = (
          await api(H, "GET", "/api/products?category=tape&size=48")
        ).body.items.map((p) => p.id)
        return api(H, "GET", `/api/products/${AUDIENCE_ONLY}`)
      },
      {
        status: 404,
        code: "PRODUCT_NOT_OFFERED",
        see: () =>
          check(!ctx.hanbitTape.includes(AUDIENCE_ONLY), ctx.hanbitTape.join()),
      },
    ],
    [
      "고른 거래처만 — 목록의 거래처(다온) 상세 200 · 가격 · 목록에 있음",
      async () => {
        ctx.dawonTape = (
          await api(D, "GET", "/api/products?category=tape&size=48")
        ).body.items.map((p) => p.id)
        return api(D, "GET", `/api/products/${AUDIENCE_ONLY}`)
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.price?.packPrice === 61000 &&
              ctx.dawonTape.includes(AUDIENCE_ONLY),
            `${JSON.stringify(b.price)} · ${ctx.dawonTape.join()}`
          ),
      },
    ],

    // ── 다시 신청(A2) ──
    [
      "다시 신청 — 반려가 아닌 계정 → 409",
      () =>
        api(
          null,
          "POST",
          "/api/signup/resubmit",
          {
            company: signupBody().company,
            bizCertFileId: ctx.file,
          },
          undefined,
          ctx.newCookie
        ),
      { status: 409, code: "NOT_REJECTED" },
    ],
    [
      "다시 신청 — 손님 → 401",
      () =>
        api("guest", "POST", "/api/signup/resubmit", {
          company: signupBody().company,
          bizCertFileId: ctx.file,
        }),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "다시 신청 — 반려 계정 · 사업자번호 틀림 → 409",
      async () => {
        const me = (await api(REJECTED, "GET", "/api/me")).body
        return api(REJECTED, "POST", "/api/signup/resubmit", {
          company: { ...me.company, bizNo: WRONG_BIZ },
          bizCertFileId: ctx.file,
        })
      },
      { status: 409, code: "BIZNO_INVALID" },
    ],
    [
      "다시 신청 — 반려 계정 · 우편번호 없음 → 400(계약 1.10.0)",
      async () => {
        const me = (await api(REJECTED, "GET", "/api/me")).body
        return api(REJECTED, "POST", "/api/signup/resubmit", {
          company: { ...me.company, zip: null },
          bizCertFileId: ctx.file,
        })
      },
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "다시 신청 — 반려 계정 → 대기 · 사유 지움 · 처음 신청일 그대로(1.10.0 F가-21)",
      async () => {
        const me = (await api(REJECTED, "GET", "/api/me")).body
        ctx.firstApplied = me.appliedAt
        return api(REJECTED, "POST", "/api/signup/resubmit", {
          company: { ...me.company, phone: "041-000-0044" },
          bizCertFileId: await freshFile(),
        })
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "pending" &&
              b.rejectReason === null &&
              b.company.phone === "041-000-0044" &&
              typeof ctx.firstApplied === "string" &&
              b.appliedAt === ctx.firstApplied,
            `${b.status} · ${b.rejectReason} · ${b.company.phone} · appliedAt ${ctx.firstApplied} → ${b.appliedAt}`
          ),
      },
    ],
    // 가입 반려(R15 · A2 · A16 — W3 검토: 승인만 있고 반려 · 메일이 표에 없었다). 다시 신청해 대기가 된 반려 계정을 다시 반려한다
    [
      "가입 반려 — 사유 없음 → 400(사유 2자 이상)",
      () => staff(`staff/signups/${REJECTED}/decide`, { approve: false }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "가입 반려 → 반려 · 사유 · 반려 메일(앞 표에서 승인한 계정에는 승인 메일 — A16)",
      async () => {
        const reason = "사업자등록증이 흐려 번호를 읽을 수 없습니다."
        await staff(`staff/signups/${REJECTED}/decide`, {
          approve: false,
          reason,
        })
        const me = (await api(REJECTED, "GET", "/api/me")).body
        const approvedTo = (await api(PENDING, "GET", "/api/me")).body.email
        return {
          status: 200,
          type: "",
          body: {
            status: me.status,
            same: me.rejectReason === reason,
            rejectMail: (await mails(me.email)).some((m) =>
              m.subject.includes("가입이 반려")
            ),
            approveMail: (await mails(approvedTo)).some((m) =>
              m.subject.includes("가입이 승인")
            ),
          },
        }
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "rejected" && b.same && b.rejectMail && b.approveMail,
            JSON.stringify(b)
          ),
      },
    ],

    // ── 비밀번호 재설정(없는 이메일도 같은 답 · 한 번 · 30분) ──
    [
      "재설정 요청 — 없는 이메일도 202 · 메일 없음",
      async () => {
        const r = await api(null, "POST", "/api/password-reset/request", {
          email: "nobody@example.com",
        })
        ctx.nobodyMails = (await mails("nobody@example.com")).length
        return { ...r, body: {} }
      },
      {
        status: 202,
        see: () => check(ctx.nobodyMails === 0, `메일 ${ctx.nobodyMails}`),
      },
    ],
    [
      "재설정 요청 — 새 계정 → 202 · 링크 메일",
      async () => {
        const r = await api(null, "POST", "/api/password-reset/request", {
          email: "newco@example.com",
        })
        ctx.token = tokenIn((await mails("newco@example.com")).at(-1))
        return { ...r, body: {} }
      },
      {
        status: 202,
        see: () => check(Boolean(ctx.token), "메일에 토큰이 없다"),
      },
    ],
    [
      "재설정 — 새 비밀번호가 짧음 → 400",
      () =>
        api(null, "POST", "/api/password-reset/confirm", {
          token: ctx.token,
          password: "short",
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "재설정 — 모르는 토큰 → 409 만료",
      () =>
        api(null, "POST", "/api/password-reset/confirm", {
          token: "nope",
          password: "newpass456",
        }),
      { status: 409, code: "TOKEN_EXPIRED" },
    ],
    [
      "재설정 성공 → 204 · 그 계정의 세션은 끝난다",
      async () => {
        const r = await api(null, "POST", "/api/password-reset/confirm", {
          token: ctx.token,
          password: "newpass456",
        })
        ctx.afterReset = (
          await api(null, "GET", "/api/me", undefined, undefined, ctx.newCookie)
        ).status
        return { ...r, body: {} }
      },
      {
        status: 204,
        see: () =>
          check(ctx.afterReset === 401, `옛 세션 /me ${ctx.afterReset}`),
      },
    ],
    [
      "재설정 — 같은 토큰 다시 → 409 이미 씀",
      () =>
        api(null, "POST", "/api/password-reset/confirm", {
          token: ctx.token,
          password: "newpass789",
        }),
      { status: 409, code: "TOKEN_USED" },
    ],
    [
      "재설정 — 옛 비밀번호는 401 · 새 비밀번호로 로그인",
      async () => {
        ctx.oldPw = (await login("newco@example.com", "newpass123")).status
        const r = await login("newco@example.com", "newpass456")
        ctx.newCookie = r.cookie
        return r
      },
      {
        status: 200,
        see: () => check(ctx.oldPw === 401, `옛 비밀번호 ${ctx.oldPw}`),
      },
    ],
    [
      "재설정 — 30분 지난 토큰 → 409 만료",
      async () => {
        await api(null, "POST", "/api/password-reset/request", {
          email: "newco@example.com",
        })
        const token = tokenIn((await mails("newco@example.com")).at(-1))
        await staff("clock", { shiftDays: (31 * MINUTE) / DAY })
        const r = await api(null, "POST", "/api/password-reset/confirm", {
          token,
          password: "newpass000",
        })
        await staff("clock", {})
        return r
      },
      { status: 409, code: "TOKEN_EXPIRED" },
    ],

    // ── 비밀번호 다시 확인 · 담당자 정보 · 비밀번호 바꾸기(계약 1.9.0 · 손 시험 ⑤ — 변경안 2절 ①-⑪) ──
    [
      "① 다시 확인 상태 — 손님 → 401",
      () => api("guest", "GET", "/api/me/reauth"),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "② 다시 확인 상태 — 확인 전 → until null(로그인은 확인으로 치지 않는다)",
      () =>
        api(null, "GET", "/api/me/reauth", undefined, undefined, ctx.newCookie),
      {
        status: 200,
        see: (b) => check(b.until === null, `until ${b.until}`),
      },
    ],
    [
      "③ 담당자 정보 — 확인 전 → 403 REAUTH_REQUIRED(바뀌지 않음)",
      () =>
        api(
          null,
          "POST",
          "/api/me/profile",
          {
            manager: {
              name: "확인전",
              phone: "010-1111-0005",
              email: "gil@example.com",
            },
          },
          undefined,
          ctx.newCookie
        ),
      { status: 403, code: "REAUTH_REQUIRED" },
    ],
    [
      "④ 비밀번호 바꾸기 — 확인 전({ next }) → 403 REAUTH_REQUIRED(본문보다 먼저)",
      () =>
        api(
          null,
          "POST",
          "/api/me/password",
          { next: "x" },
          undefined,
          ctx.newCookie
        ),
      { status: 403, code: "REAUTH_REQUIRED" },
    ],
    [
      "⑤ 다시 확인 — 손님 → 401",
      () => api("guest", "POST", "/api/me/reauth", { password: PW }),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "⑤ 다시 확인 — 본문 틀림(password 없음) → 400",
      () => api(null, "POST", "/api/me/reauth", {}, undefined, ctx.newCookie),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "⑥ 다시 확인 — 틀린 비밀번호 → 401 WRONG_PASSWORD",
      () =>
        api(
          null,
          "POST",
          "/api/me/reauth",
          { password: "wrong" },
          undefined,
          ctx.newCookie
        ),
      { status: 401, code: "WRONG_PASSWORD" },
    ],
    [
      "⑦ 다시 확인 — 맞음 → until ≈ 지금 + 10분 · 상태 GET이 같은 until",
      async () => {
        const r = await api(
          null,
          "POST",
          "/api/me/reauth",
          { password: "newpass456" },
          undefined,
          ctx.newCookie
        )
        ctx.clockNow = (await api(null, "GET", "/api/review/clock")).body.now
        ctx.reauthGet = (
          await api(
            null,
            "GET",
            "/api/me/reauth",
            undefined,
            undefined,
            ctx.newCookie
          )
        ).body
        ctx.until = r.body?.until
        return r
      },
      {
        status: 200,
        see: (b) =>
          check(
            typeof b.until === "string" &&
              Math.abs(
                Date.parse(b.until) - (Date.parse(ctx.clockNow) + 10 * MINUTE)
              ) < 5000 &&
              ctx.reauthGet?.until === b.until,
            `until ${b.until} · 시계 ${ctx.clockNow} · GET ${ctx.reauthGet?.until}`
          ),
      },
    ],
    [
      "⑧ 담당자 정보 — 이메일 형식 틀림 → 400(확인 뒤)",
      () =>
        api(
          null,
          "POST",
          "/api/me/profile",
          {
            manager: { name: "오새길", phone: "010", email: "nope" },
          },
          undefined,
          ctx.newCookie
        ),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "⑧ 담당자 정보 — 전화 꼴 틀림 → 400(1.10.0 ManagerInput · 정책 ⑮)",
      () =>
        api(
          null,
          "POST",
          "/api/me/profile",
          {
            manager: {
              name: "오길동",
              phone: "010-11-0005",
              email: "gil@example.com",
            },
          },
          undefined,
          ctx.newCookie
        ),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "⑧ 담당자 정보 — 바뀜(회사 정보는 그대로 — Q7)",
      () =>
        api(
          null,
          "POST",
          "/api/me/profile",
          {
            manager: {
              name: "오길동",
              phone: "010-1111-0005",
              email: "gil@example.com",
            },
          },
          undefined,
          ctx.newCookie
        ),
      {
        status: 200,
        see: (b) =>
          check(
            b.manager.name === "오길동" && b.company.name === "새길상사",
            `${b.manager.name} · ${b.company.name}`
          ),
      },
    ],
    [
      "⑨ 비밀번호 바꾸기 — 손님 → 401",
      () =>
        api("guest", "POST", "/api/me/password", {
          next: "abcdefgh",
        }),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "⑨ 비밀번호 바꾸기({ next }) → 204 · 새 비밀번호로 로그인",
      async () => {
        const r = await api(
          null,
          "POST",
          "/api/me/password",
          { next: "abcdefgh1" },
          undefined,
          ctx.newCookie
        )
        ctx.relogin = (await login("newco@example.com", "abcdefgh1")).status
        return { ...r, body: {} }
      },
      {
        status: 204,
        see: () =>
          check(ctx.relogin === 200, `새 비밀번호 로그인 ${ctx.relogin}`),
      },
    ],
    [
      "⑨-2 비밀번호 바꾸기 → 이 계정의 다른 세션은 끊김 · 이 세션과 다시 확인 창은 그대로(1.10.0 R21)",
      async () => {
        const other = (await login("newco@example.com", "abcdefgh1")).cookie
        ctx.otherBefore = (
          await api(null, "GET", "/api/me", undefined, undefined, other)
        ).status
        const r = await api(
          null,
          "POST",
          "/api/me/password",
          { next: "abcdefgh1" },
          undefined,
          ctx.newCookie
        )
        ctx.otherAfter = (
          await api(null, "GET", "/api/me", undefined, undefined, other)
        ).status
        ctx.selfAfter = (
          await api(null, "GET", "/api/me", undefined, undefined, ctx.newCookie)
        ).status
        ctx.untilAfter = (
          await api(
            null,
            "GET",
            "/api/me/reauth",
            undefined,
            undefined,
            ctx.newCookie
          )
        ).body?.until
        return { ...r, body: {} }
      },
      {
        status: 204,
        see: () =>
          check(
            ctx.otherBefore === 200 &&
              ctx.otherAfter === 401 &&
              ctx.selfAfter === 200 &&
              ctx.untilAfter === ctx.until,
            `다른 세션 ${ctx.otherBefore} → ${ctx.otherAfter} · 이 세션 ${ctx.selfAfter} · until ${ctx.until} → ${ctx.untilAfter}`
          ),
      },
    ],
    [
      "⑩ 10분 지남(시험 시계 until + 1초) → 비밀번호 바꾸기 403 REAUTH_REQUIRED → 시계 되돌림",
      async () => {
        await staff("clock", {
          at: new Date(Date.parse(ctx.until) + 1000).toISOString(),
        })
        const r = await api(
          null,
          "POST",
          "/api/me/password",
          { next: "abcdefgh2" },
          undefined,
          ctx.newCookie
        )
        await staff("clock", {})
        return r
      },
      { status: 403, code: "REAUTH_REQUIRED" },
    ],
    [
      "⑪ 다시 확인 틀림 다섯 번 → 429 + retryAfter · 그때 로그인(맞는 비밀번호)도 429(같은 셈) → 시계 6분 뒤 맞는 확인으로 셈 지움 → 시계 되돌림",
      async () => {
        let last
        for (let i = 0; i < 5; i++)
          last = await api(
            null,
            "POST",
            "/api/me/reauth",
            { password: "wrong" },
            undefined,
            ctx.newCookie
          )
        ctx.lockLogin = (await login("newco@example.com", "abcdefgh1")).status
        await staff("clock", {
          at: new Date(Date.now() + 6 * MINUTE).toISOString(),
        })
        ctx.unlocked = (
          await api(
            null,
            "POST",
            "/api/me/reauth",
            { password: "abcdefgh1" },
            undefined,
            ctx.newCookie
          )
        ).status
        await staff("clock", {})
        return last
      },
      {
        status: 429,
        code: "TOO_MANY_ATTEMPTS",
        see: (b) =>
          check(
            b.retryAfter > 0 && ctx.lockLogin === 429 && ctx.unlocked === 200,
            `retryAfter ${b.retryAfter} · 그때 로그인 ${ctx.lockLogin} · 6분 뒤 확인 ${ctx.unlocked}`
          ),
      },
    ],

    // ── 회사 연락처(계약 1.10.0 updateCompany · 8-② · 결정 ⑩ — 차례 401 → 403 승인 → 403 다시 확인 → 400) ──
    [
      "회사 연락처 — 손님 → 401",
      () => patchCompany("guest", contact()),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "회사 연락처 — 승인 대기(이 표의 새 계정 · 다시 확인함) → 403 ACCOUNT_NOT_APPROVED",
      () => patchCompany(null, contact(), ctx.newCookie),
      { status: 403, code: "ACCOUNT_NOT_APPROVED" },
    ],
    [
      "회사 연락처 — 정지 계정 → 403 ACCOUNT_SUSPENDED",
      () => patchCompany(SUSPENDED, contact()),
      { status: 403, code: "ACCOUNT_SUSPENDED" },
    ],
    [
      "회사 연락처 — 다온 · 확인 전 → 403 REAUTH_REQUIRED(바뀌지 않음)",
      async () => {
        const r = await patchCompany(D, contact())
        ctx.dawonBefore = (await api(D, "GET", "/api/me")).body.company
        return r
      },
      {
        status: 403,
        code: "REAUTH_REQUIRED",
        see: () =>
          check(
            ctx.dawonBefore.zip === null &&
              ctx.dawonBefore.phone === "032-000-0002",
            JSON.stringify(ctx.dawonBefore)
          ),
      },
    ],
    [
      "회사 연락처 — 다온 다시 확인 → 200",
      () => api(D, "POST", "/api/me/reauth", { password: PW }),
      {
        status: 200,
        see: (b) => check(typeof b.until === "string", `until ${b.until}`),
      },
    ],
    [
      "회사 연락처 — 상호를 보내면 400(상호 · 사업자번호 · 대표자는 문의로)",
      () => patchCompany(D, contact({ name: "다온상사" })),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "회사 연락처 — 전화 꼴 틀림 → 400(정책 ⑮)",
      () => patchCompany(D, contact({ phone: "032-000-00" })),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "회사 연락처 — 우편번호 6자리 → 400",
      () => patchCompany(D, contact({ zip: "220200" })),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "회사 연락처 — 주소 빈 글 → 400",
      () => patchCompany(D, contact({ address: "" })),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "회사 연락처 — 바뀜(하이픈 없는 전화 · 옛 계정 우편번호 null → 채움) · 상호 · 사업자번호 · 대표자 그대로 · /me 같은 값",
      async () => {
        const r = await patchCompany(D, contact())
        ctx.dawonAfter = (await api(D, "GET", "/api/me")).body.company
        return r
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.company.phone === "0320000099" &&
              b.company.zip === "22020" &&
              b.company.address === "인천광역시 서구 견본대로 341" &&
              b.company.name === ctx.dawonBefore.name &&
              b.company.bizNo === ctx.dawonBefore.bizNo &&
              b.company.ceo === ctx.dawonBefore.ceo &&
              JSON.stringify(ctx.dawonAfter) === JSON.stringify(b.company),
            JSON.stringify(b.company)
          ),
      },
    ],

    // ── 세금계산서 정보(A17) ──
    [
      "세금계산서 — 다온은 아직 없음(null)",
      () => api(D, "GET", "/api/me/tax-info"),
      { status: 200, see: (b) => check(b === null, JSON.stringify(b)) },
    ],
    [
      "세금계산서 — 승인 대기(이 표에서 가입한 새 계정) → 403",
      () =>
        api(
          null,
          "GET",
          "/api/me/tax-info",
          undefined,
          undefined,
          ctx.newCookie
        ),
      { status: 403, code: "ACCOUNT_NOT_APPROVED" },
    ],
    [
      "세금계산서 — 사업자번호 형식 틀림 → 400",
      () =>
        api(D, "POST", "/api/me/tax-info", {
          companyName: "다온유통",
          bizNo: "123",
          ceo: "박다온",
          businessType: "도소매",
          businessItem: "포장재",
          email: "tax@dawon.example.com",
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "세금계산서 — 저장 → 다시 읽으면 그대로",
      async () => {
        const body = {
          companyName: "다온유통",
          bizNo: (await api(D, "GET", "/api/me")).body.company.bizNo,
          ceo: "박다온",
          businessType: "도소매",
          businessItem: "포장재",
          email: "tax@dawon.example.com",
        }
        await api(D, "POST", "/api/me/tax-info", body)
        ctx.taxSaved = body
        return api(D, "GET", "/api/me/tax-info")
      },
      {
        status: 200,
        see: (b) =>
          check(
            JSON.stringify(b) === JSON.stringify(ctx.taxSaved),
            JSON.stringify(b)
          ),
      },
    ],

    // ── 탈퇴(검수 7-2 · A22) ──
    [
      "탈퇴 — 비밀번호 틀림 → 409",
      () => api(H, "POST", "/api/me/withdraw", { password: "wrong" }),
      { status: 409, code: "WRONG_PASSWORD" },
    ],
    [
      "탈퇴 — 진행 중 주문이 있으면 → 409 · 건수(1.10.0 F가-17)",
      async () => {
        const r = await api(H, "POST", "/api/me/withdraw", { password: PW })
        const o = (await api(H, "GET", "/api/orders?size=48")).body
        ctx.activeCount = o.items.filter((x) =>
          ACTIVE.includes(x.status)
        ).length
        ctx.orderTotal = o.total
        return r
      },
      {
        status: 409,
        code: "HAS_ACTIVE_ORDERS",
        see: (b) =>
          check(
            ctx.orderTotal <= 48 &&
              ctx.activeCount > 0 &&
              b.count === ctx.activeCount,
            `count ${b.count} · 진행 중 ${ctx.activeCount} · 주문 ${ctx.orderTotal}`
          ),
      },
    ],
    [
      "탈퇴 — 처리 중 환불이 있으면 → 409(다온: 무통장 주문 → 입금 확인 → 취소 요청 → 취소 → 환불 대기)",
      async () => {
        await api(D, "POST", "/api/cart/lines", {
          lines: [{ productId: "bx-0101", quantity: 2 }],
        })
        const cart = (await api(D, "GET", "/api/cart")).body
        const o = (
          await api(D, "POST", "/api/orders", {
            source: { kind: "cart" },
            agreements: AGREED, // 계약 1.10.0 R07 — 주문 약관 동의 필수
            shipping: {
              receiver: "최두리",
              phone: "010-0000-0002",
              zip: "22020",
              address: "인천광역시 서구 견본대로 340",
              detail: null,
            },
            payMethod: "transfer",
            // 주문 약관 동의(계약 1.10.0 R07 — 필수)
            agreements: [
              { doc: "terms", version: "2026-10-01" },
              { doc: "privacy", version: "2026-10-01" },
            ],
            expectedTotal: cart.totals.total,
            expectedLines: cart.lines.map((l) => ({
              productId: l.product.id,
              quantity: l.quantity,
              packPrice: l.product.price?.packPrice ?? 0,
            })),
          })
        ).body
        await staff(`staff/orders/${o.id}/confirm-transfer`)
        await api(D, "POST", `/api/orders/${o.id}/cancel-request`, {
          reason: "발주 착오",
          refundAccount: {
            bank: "국민은행",
            number: "222-333333-44444",
            holder: "다온유통",
          },
        })
        await staff(`staff/orders/${o.id}/advance`, { to: "canceled" })
        ctx.refundState = (
          await api(D, "GET", `/api/orders/${o.id}`)
        ).body.payment.status
        return api(D, "POST", "/api/me/withdraw", { password: PW })
      },
      {
        status: 409,
        code: "HAS_PENDING_REFUND",
        see: () =>
          check(
            ctx.refundState === "refund_pending",
            `결제 ${ctx.refundState}`
          ),
      },
    ],
    [
      "탈퇴 — 손님 → 401",
      () => api("guest", "POST", "/api/me/withdraw", { password: PW }),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "탈퇴 성공(새 계정) → 204 · 세션 끝 · 같은 이메일로 로그인은 403 ACCOUNT_WITHDRAWN(1.10.0 정책 ⑫)",
      async () => {
        const r = await api(
          null,
          "POST",
          "/api/me/withdraw",
          { password: "abcdefgh1" },
          undefined,
          ctx.newCookie
        )
        ctx.afterWithdraw = (
          await api(null, "GET", "/api/me", undefined, undefined, ctx.newCookie)
        ).status
        const again = await login("newco@example.com", "abcdefgh1")
        ctx.loginAfter = `${again.status} ${again.body?.code}`
        return { ...r, body: {} }
      },
      {
        status: 204,
        see: () =>
          check(
            ctx.afterWithdraw === 401 &&
              ctx.loginAfter === "403 ACCOUNT_WITHDRAWN",
            `/me ${ctx.afterWithdraw} · 로그인 ${ctx.loginAfter}`
          ),
      },
    ],

    // ── 가입 신청 취소(계약 1.10.0 cancelSignup · 정책 ⑬ — 차례 401 → 409) · 같은 이메일 · 사업자번호로 다시 가입(결정 ⑨) ──
    [
      "신청 취소 — 손님 → 401",
      () => api("guest", "POST", "/api/signup/cancel"),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "신청 취소 — 승인 거래처 → 409 NOT_PENDING(바뀌지 않음)",
      async () => {
        const r = await api(H, "POST", "/api/signup/cancel")
        ctx.hanbitAfterCancel = (await api(H, "GET", "/api/me")).body.status
        return r
      },
      {
        status: 409,
        code: "NOT_PENDING",
        see: () =>
          check(ctx.hanbitAfterCancel === "approved", ctx.hanbitAfterCancel),
      },
    ],
    [
      "신청 취소 — 정지 계정 → 403 ACCOUNT_SUSPENDED",
      () => api(SUSPENDED, "POST", "/api/signup/cancel"),
      { status: 403, code: "ACCOUNT_SUSPENDED" },
    ],
    [
      "신청 취소 — 승인 대기(새 가입) → 204 · 세션 끝 · 로그인 403 ACCOUNT_WITHDRAWN",
      async () => {
        const body = signupBody({
          email: "cancel@example.com",
          company: { ...signupBody().company, bizNo: CANCEL_BIZ },
          bizCertFileId: await freshFile(),
        })
        ctx.cancelCookie = (await withCookie("/api/signup", body)).cookie
        const r = await api(
          null,
          "POST",
          "/api/signup/cancel",
          undefined,
          undefined,
          ctx.cancelCookie
        )
        ctx.cancelMe = (
          await api(
            null,
            "GET",
            "/api/me",
            undefined,
            undefined,
            ctx.cancelCookie
          )
        ).status
        const again = await login("cancel@example.com", "newpass123")
        ctx.cancelLogin = `${again.status} ${again.body?.code}`
        return { ...r, body: {} }
      },
      {
        status: 204,
        see: () =>
          check(
            ctx.cancelMe === 401 && ctx.cancelLogin === "403 ACCOUNT_WITHDRAWN",
            `/me ${ctx.cancelMe} · 로그인 ${ctx.cancelLogin}`
          ),
      },
    ],
    [
      "다시 가입 — 취소한 이메일 · 사업자번호 그대로 → 201 대기(결정 ⑨)",
      async () => {
        const r = await withCookie(
          "/api/signup",
          signupBody({
            email: "cancel@example.com",
            company: { ...signupBody().company, bizNo: CANCEL_BIZ },
            bizCertFileId: await freshFile(),
          })
        )
        ctx.cancelCookie = r.cookie
        ctx.cancelId = r.body?.id
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.status === "pending" && b.company.bizNo === CANCEL_BIZ,
            `${b.status} · ${b.company.bizNo}`
          ),
      },
    ],
    [
      "신청 취소 — 반려된 계정도 → 204",
      async () => {
        await staff(`staff/signups/${ctx.cancelId}/decide`, {
          approve: false,
          reason: "사업자등록증 파일이 흐립니다.",
        })
        ctx.cancelStatus = (
          await api(
            null,
            "GET",
            "/api/me",
            undefined,
            undefined,
            ctx.cancelCookie
          )
        ).body?.status
        const r = await api(
          null,
          "POST",
          "/api/signup/cancel",
          undefined,
          undefined,
          ctx.cancelCookie
        )
        return { ...r, body: {} }
      },
      {
        status: 204,
        see: () => check(ctx.cancelStatus === "rejected", ctx.cancelStatus),
      },
    ],
  ]
}
