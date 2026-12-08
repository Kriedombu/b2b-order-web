// 콘텐츠 보안 정책(CSP) · 권한 정책 한 곳 (W8 D24 — backlog 64의 frame-ancestors · base-uri · form-action · object-src에 더함)
//   쓰는 곳 둘: next.config.ts headers()(모든 응답 — 문서 밖 정적 파일 · Route Handler의 기본 값, nonce 없음) · proxy.ts(문서 — 요청마다 nonce를 넣어
//   같은 머리글을 덮는다 · 요청 머리글에도 실어 Next가 제 인라인 스크립트에 nonce를 붙이게). 값이 두 곳에서 갈라지지 않게 이 파일이 만든다
//   (이 파일은 아무것도 불러오지 않는다 — next.config.ts가 빌드 때 불러 쓴다). 검사는 `pnpm check:headers`
// 근거(node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md):
//   - script-src: App Router는 화면마다 다른 인라인 스크립트(RSC 실림 self.__next_f.push …)를 쓴다 — 해시로 미리 셀 수 없다. 'unsafe-inline' 대신 nonce
//     (Proxy가 요청마다 만들고 Next가 제 스크립트 · next/script에 붙인다) + 'strict-dynamic'(nonce 붙은 스크립트가 부른 묶음 조각 · 토스 SDK가 들어온다).
//     nonce는 동적 렌더링에서만 붙는다 — 사이트 화면은 이미 모두 동적(ƒ — 세션 쿠키)이고 정적이던 /_not-found · /review는 루트 레이아웃이 동적으로 돌린다(app/layout.tsx)
//   - 테마 머리 스크립트(lib/theme.ts THEME_SCRIPT)는 고정 글이라 해시(sha256)로 — 레이아웃이 nonce를 읽지 않아도 된다(proxy.ts가 센다)
//   - 'strict-dynamic'을 아는 브라우저는 호스트 목록을 무시한다 — 호스트(토스 · 카카오 우편번호)는 모르는 옛 브라우저 몫
//   - 개발 서버만 'unsafe-eval'(React가 서버 오류 스택을 eval로 다시 짠다 — 같은 문서 「Development」) · HMR 웹소켓 ws:
//   - style-src 'unsafe-inline': 화면이 style 속성을 쓴다(React style={…} — 토스트 · 자리표시 · 담기 막대 · 맨 위로 단추 · HeroUI). 속성에는 nonce를 붙일 수 없고,
//     nonce를 같이 적으면 'unsafe-inline'이 꺼진다(CSP3) — 그래서 style-src에는 nonce를 넣지 않는다
//   - 바깥 출처: 토스 결제창(구버전 SDK https://js.tosspayments.com/v2/standard — components/checkout/toss-pay-window.tsx · PC는 결제창 iframe ·
//     SDK가 부르는 기록 · 그림 — 공식 CSP 목록이 없어(docs.tosspayments.com reference/using-api/security는 브랜드페이 방화벽 목록 *.tosspayments.com ·
//     *.toss.im뿐) 두 와일드카드로 연다. 카드사 인증은 결제창 iframe 안(그 문서의 CSP)이다 — 사람 손 시험(check:toss · 테스트 카드)으로 확인할 것) ·
//     카카오 우편번호(https://postcode.map.kakao.com/guide — 스크립트 //t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js · 닫기 그림 ·
//     검색 화면 frame-src postcode.map.kakao.com — 6차 검토 3 · 2026-11-13 실측: 팝업 방식도 새 창(about:blank)에 검색 화면을 iframe으로 끼우고,
//     about:blank 창은 연 쪽 문서의 CSP를 물려받는다(CSP3 「policy container」 상속). 그래서 frame-src가 없으면 스테이징 /signup 팝업이
//     「Framing 'https://postcode.map.kakao.com/' violates … frame-src」로 빈 창에 멈췄다(전에 적은 「팝업은 새 창이라 frame-src가 필요 없다」는 추정이었고 틀렸다).
//     스크립트는 문서의 스킴을 따라 끼운다 — http 문서(로컬 · 게이트 next start)는 http://postcode.map.kakao.com(실측) → 배포(stg · prod — https)가 아니면 http도 연다) ·
//     상품 사진(백엔드 STORAGE=gcs → https://storage.googleapis.com/<버킷> — 백엔드 src/config.ts IMAGE_PUBLIC_BASE 기본값) ·
//     오류 추적(NEXT_PUBLIC_SENTRY_DSN의 호스트 — lib/sentry.ts. 빌드 때 값)
//   - 로컬 · 게이트(DEPLOY_ENV가 stg · prod가 아님)만 사진 http://127.0.0.1:* · http://localhost:* (백엔드 STORAGE=fs — http://<HOST>:<PORT>/media)

export type CspOptions = {
  /** 요청마다 새 값(문서 — proxy.ts). 없으면 기본 값(문서 밖 응답) */
  nonce?: string
  /** 'sha256-…' 꼴(따옴표 없이) — 고정 인라인 스크립트 */
  scriptHashes?: string[]
  dev: boolean
  /** 빌드 인자 DEPLOY_ENV — stg · prod면 배포 */
  deployEnv?: string
  /** NEXT_PUBLIC_SENTRY_DSN — 호스트만 connect-src에 */
  sentryDsn?: string
  /** 빌드 값 IMAGE_ORIGIN — 상품 사진 출처 하나 더(데모 — Supabase Storage https://<프로젝트>.supabase.co · 데모 전환 2026-11-17). 출처(origin)만 받는다 */
  imageOrigin?: string
}

const TOSS = ["https://*.tosspayments.com", "https://*.toss.im"]
const TOSS_SDK = "https://js.tosspayments.com"
const KAKAO_POSTCODE = "https://t1.kakaocdn.net"
/** 우편번호 검색 화면(팝업 창 안의 iframe) — http는 로컬 http 문서에서만 */
const KAKAO_POSTCODE_FRAME = "https://postcode.map.kakao.com"
const LOCAL_POSTCODE_FRAME = "http://postcode.map.kakao.com"
const PRODUCT_IMAGES = "https://storage.googleapis.com"
const LOCAL_IMAGES = ["http://127.0.0.1:*", "http://localhost:*"]

/** https 출처만(경로 · 따옴표 · 빈칸이 섞인 값은 버린다 — 정책 글을 깨지 않게) */
function httpsOrigin(v: string | undefined): string | null {
  if (!v) return null
  try {
    const u = new URL(v)
    return u.protocol === "https:" ? u.origin : null
  } catch {
    return null
  }
}

/** DSN(https://key@o1.ingest.sentry.io/2)의 출처 — 깨진 값이면 없음 */
function sentryOrigin(dsn: string | undefined): string | null {
  if (!dsn) return null
  try {
    return new URL(dsn).origin
  } catch {
    return null
  }
}

export function contentSecurityPolicy(o: CspOptions): string {
  const deployed = o.deployEnv === "prod" || o.deployEnv === "stg"
  const sentry = sentryOrigin(o.sentryDsn)
  const images = httpsOrigin(o.imageOrigin)
  const directives: [string, ...string[]][] = [
    ["default-src", "'self'"],
    [
      "script-src",
      "'self'",
      ...(o.nonce ? [`'nonce-${o.nonce}'`, "'strict-dynamic'"] : []),
      ...(o.scriptHashes ?? []).map((h) => `'${h}'`),
      ...(o.dev ? ["'unsafe-eval'"] : []),
      TOSS_SDK,
      KAKAO_POSTCODE,
    ],
    ["style-src", "'self'", "'unsafe-inline'", ...TOSS],
    [
      "img-src",
      "'self'",
      "data:",
      "blob:",
      PRODUCT_IMAGES,
      ...(images ? [images] : []),
      KAKAO_POSTCODE,
      ...TOSS,
      ...(deployed ? [] : LOCAL_IMAGES),
    ],
    ["font-src", "'self'", "data:", ...TOSS],
    [
      "connect-src",
      "'self'",
      ...(sentry ? [sentry] : []),
      ...TOSS,
      ...(o.dev ? ["ws:"] : []),
    ],
    [
      "frame-src",
      ...TOSS,
      KAKAO_POSTCODE_FRAME,
      ...(deployed ? [] : [LOCAL_POSTCODE_FRAME]),
    ],
    ["worker-src", "'self'", "blob:"],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'"],
    ["frame-ancestors", "'none'"],
  ]
  return directives.map((d) => d.join(" ")).join("; ")
}

/** 권한 정책 — 쓰지 않는 기기 기능을 이 문서 · 끼운 문서 모두에서 끈다(파일 올림의 카메라 촬영 capture는 이 정책 밖이라 그대로).
 *  payment는 두지 않는다 — 토스 결제창 iframe이 Payment Request를 쓸 수 있다(확인 전) */
export const PERMISSIONS_POLICY = [
  "camera=()",
  "microphone=()",
  "geolocation=()",
  "usb=()",
  "serial=()",
  "hid=()",
  "bluetooth=()",
  "midi=()",
  "display-capture=()",
  "accelerometer=()",
  "gyroscope=()",
  "magnetometer=()",
].join(", ")
