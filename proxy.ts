// 같은 출처 연결(수주 워크플로 「용어」) — 브라우저는 이 사이트의 /api만 부르고, 백엔드 모드(lib/api/backend.ts)면 여기서 백엔드로 넘긴다
// next.config의 rewrites(beforeFiles)가 아니라 Proxy인 까닭: rewrites는 요청 머리글을 더하지 못한다 — 공유 비밀 머리글을 실어야 한다.
//   Proxy는 rewrite 대상에 요청 머리글을 실을 수 있다(node_modules/next/dist/docs 01-app/03-api-reference/03-file-conventions/proxy.md 「NextResponse」 ·
//   「Setting Headers」) · 실행 순서가 beforeFiles rewrites 앞이고 파일 라우트(app/api 목 Route Handler) 앞이다(같은 문서 「Execution order」)
// 목 모드면 아무것도 하지 않는다 — app/api의 목 Route Handler가 답한다(W1 그대로)
// 쿠키는 그대로 간다(요청 Cookie · 백엔드 응답 Set-Cookie — W4b 검증 ④가 잰다)
// 넘기는 법은 NextResponse.rewrite가 아니라 여기서 fetch로 받아 그대로 돌려준다(W8 D18): rewrite는 외부 주소로 넘길 때 응답에 x-middleware-rewrite
//   (백엔드 내부 주소 그대로)를 붙이고 끌 설정이 없다(node_modules/next/dist/server/lib/router-utils/resolve-routes.js — resHeaders['x-middleware-rewrite'] = destination ·
//   Next 16.4.2 실측 `pnpm check:proxy`). Proxy는 응답을 바로 돌려줄 수 있다(docs 01-app/03-api-reference/03-file-conventions/proxy.md 「Producing a response」).
//   옛 rewrite(httpxy changeOrigin)와 같게: Host는 백엔드 · x-forwarded-host · 요청 머리글 · 본문(스트림) 그대로 · 30초 끊음 · 백엔드 응답의 상태 · 머리글 · 본문 그대로
//   다만 content-encoding · content-length · 홉 머리글은 여기서 뺀다 — fetch가 압축을 풀어 둔 본문과 맞게(아래 forward). next start는 이 둘을 스스로 걸러
//   다시 붙여 로컬에서는 드러나지 않지만 Vercel은 그대로 내보내 브라우저가 실패했다(2026-11-17 데모 실측 — check:proxy 3이 proxy()를 함수째로 잰다)
// 넘기는 경로는 허용 목록(W6 H-8 · 검수 7-6 — W6 웹 점검 W-01 · W-02): 사용자 웹 연산(/api 아래)만.
//   넘기지 않는 것은 목 모드와 같은 답이 되게 파일 라우트로 흘린다(NextResponse.next()):
//   - 어드민 연산 /api/admin · /api/admin/* — 사용자 웹 주소로 어드민 로그인이 백엔드까지 가던 것(공유 비밀을 실어서). 목에도 어드민 Route Handler가 없어 404
//   - 일반 빌드(검토 모드 꺼짐)의 시험 약속 /api/review/* — 백엔드가 검토 모드로 잘못 떠도 리셋(DB 비우기) · 시험 로그인이 열리지 않게.
//     목 Route Handler가 검토 모드가 아니면 404로 답한다(목에 닿지 않는다 — lib/mock/guard.ts 입구 전에 끝남). 어드민 proxy.ts REVIEW_API와 같은 꼴
//   - 퍼센트 인코딩을 풀면 위 둘이 되거나 경로가 바뀌는 것(.. · %2F · 이중 인코딩 — W6 재검토 WR-01 · W8 D26/R14). 한글 id처럼 풀어도 위 둘이 아닌 것은 넘긴다
//
// 문서(화면) 요청에는 CSP nonce(W8 D24 — node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md 「Adding a nonce with Proxy」):
//   요청마다 새 nonce로 정책(lib/csp.ts)을 만들어 요청 머리글(Next가 읽어 제 인라인 스크립트 · 묶음 · next/script에 nonce를 붙인다)과
//   응답 머리글(next.config.ts의 nonce 없는 기본 값을 덮는다 — 한 벌)에 싣는다. 테마 머리 스크립트(lib/theme.ts)는 고정 글이라 해시로 허락한다.
//   미리 받기(next/link prefetch)와 정적 파일은 문서가 아니라 거른다(같은 문서 matcher 예)
import { createHash, randomUUID } from "node:crypto"
import { type NextRequest, NextResponse } from "next/server"

import { REVIEW_MODE } from "@/components/review/mode"
import { BACKEND_URL, withSecret } from "@/lib/api/backend"
import { contentSecurityPolicy } from "@/lib/csp"
import { DEMO } from "@/lib/demo"
import { THEME_SCRIPT } from "@/lib/theme"

const THEME_HASH = `sha256-${createHash("sha256").update(THEME_SCRIPT).digest("base64")}`

/** 문서 요청 — 요청마다 nonce를 넣은 CSP(요청 · 응답 머리글) */
function withNonce(req: NextRequest): NextResponse {
  const nonce = Buffer.from(randomUUID()).toString("base64")
  const csp = contentSecurityPolicy({
    nonce,
    scriptHashes: [THEME_HASH],
    dev: process.env.NODE_ENV === "development",
    deployEnv: process.env.DEPLOY_ENV,
    sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    imageOrigin: process.env.IMAGE_ORIGIN,
  })
  const headers = new Headers(req.headers)
  headers.set("content-security-policy", csp)
  // 화면 코드가 제 인라인 <script>에 붙일 값(같은 문서 「Reading the nonce」 — lib/nonce.ts가 읽는다 · 1.10.0 후속 C2)
  headers.set("x-nonce", nonce)
  const res = NextResponse.next({ request: { headers } })
  res.headers.set("content-security-policy", csp)
  return res
}

const under = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`)

/** 백엔드로 넘겨도 되는 경로인가 — 어드민 연산은 늘 아니고, 시험 약속은 검토 모드에서만. 견주기는 퍼센트 인코딩을 한 번 푼 글로 한다 */
function forwards(path: string): boolean {
  // req.nextUrl.pathname은 퍼센트 인코딩 그대로다. 백엔드(Hono getPath)는 `%`가 있으면 decodeURI로 풀어 라우팅하므로 날 글로 견주면
  // /api/%61dmin/session이 아래 견주기를 지나 백엔드의 어드민 연산이 됐다(W6 재검토 WR-01 · 검수 7-6). 그래서 `%` 경로를 통째로 넘기지 않았더니
  // 한글 id(상품 · 견적 — /api/products/%EC%95%88)가 백엔드에 닿지 못하고 목 파일 라우트의 500이 됐다(W8 D26 · R14).
  // 이제는 한 번 풀어(decodeURIComponent — decodeURI보다 많이 푼다: %2F · %3F · %23도) 다시 견준다. 넘기는 주소는 날 글 그대로(백엔드가 같은 글을 푼다).
  // 아래 중 하나면 넘기지 않고 파일 라우트로(Next가 풀어 목 모드와 같은 404):
  //   깨진 인코딩 · 푼 글에 `%`가 또 있음(이중 인코딩 %2561 — 어느 쪽이 몇 번 푸는지에 따라 달라진다) · 인코딩된 `/` `\`(%2F · %5C — 풀면 경로 마디가 바뀐다) ·
  //   제어 문자 · `.` `..` 마디(백엔드 · 앞단이 접으면 다른 연산이 된다) · 푼 글이 /api/ 밖
  // 어드민 · 시험 약속 견주기는 대소문자를 가리지 않는다(백엔드 라우팅은 가리지만 겹막이 — 사용자 웹 연산에 대문자 ADMIN이 들 일이 없다)
  // 백엔드도 `%` 경로를 404로 끊는다(체크포인트 10 app.ts) — 한글 id가 백엔드 연산까지 닿으려면 백엔드 쪽도 풀어서 견주게 바꿔야 한다(그때까지는 404 — 500보다 맞는 답)
  let plain: string
  try {
    plain = decodeURIComponent(path)
  } catch {
    return false
  }
  if (plain.includes("%")) return false
  if (/%2f|%5c/i.test(path) || plain.includes("\\")) return false
  if (/[\u0000-\u001f\u007f]/.test(plain)) return false
  if (plain.split("/").some((seg) => seg === "." || seg === "..")) return false
  const lower = plain.toLowerCase()
  if (!lower.startsWith("/api/")) return false
  if (under(lower, "/api/admin")) return false
  // 시험 약속은 날 글이 그대로 /api/review일 때만(검토 모드) — 풀어야 시험 약속이 되는 글(/api/%72eview/reset)은 막는다(W6 재검토 WR-01 ·
  // check:backend-link — 퍼센트로 감싼 시험 약속 주소가 넘어가면 앞단 막이를 감싸 지나는 길이 된다). 한글 id 같은 보통 연산만 풀어서 넘긴다(D26)
  if (under(lower, "/api/review")) return REVIEW_MODE && path === plain
  return true
}

/** 홉 사이 머리글 — 다음 연결로 옮기지 않는다(RFC 9110 7.6.1) · Host는 fetch가 대상 주소로 붙인다 */
const HOP = [
  "connection",
  "keep-alive",
  "proxy-connection",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "host",
]

async function forward(req: NextRequest, backend: string): Promise<Response> {
  const target = new URL(
    req.nextUrl.pathname + req.nextUrl.search,
    `${backend}/`
  )
  const headers = withSecret(new Headers(req.headers))
  for (const h of HOP) headers.delete(h)
  if (!headers.has("x-forwarded-host"))
    headers.set("x-forwarded-host", req.headers.get("host") ?? "")
  const hasBody = req.method !== "GET" && req.method !== "HEAD"
  try {
    const res = await fetch(target, {
      method: req.method,
      headers,
      body: hasBody ? req.body : undefined,
      // @ts-expect-error — Node fetch(undici)는 스트림 본문에 duplex: "half"를 요구한다(DOM 타입에 없다)
      duplex: hasBody ? "half" : undefined,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(30_000)]),
    })
    // fetch(undici)는 압축을 풀어 본문을 준다 — content-encoding · content-length를 그대로 두면 브라우저가 날 본문을 다시 풀다 실패한다
    // (「연결이 끊겼습니다」 · 장바구니가 새로 고침 전까지 안 바뀜 — Vercel 데모 실측 2026-11-17: 백엔드 응답이 br). 로컬(next start)은 Proxy 응답의 두 머리글을 스스로 걸러 다시 붙여 결함을 가리고
    // Vercel은 그대로 내보낸다(머리 주석과 같다 — 8578796 실측: 이 줄을 지워도 서버 경유 gzip 줄은 초록 · check:proxy 3이 proxy()를 함수째로 잰다)
    const out = new Headers(res.headers)
    for (const h of [...HOP, "content-encoding", "content-length"])
      out.delete(h)
    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: out,
    })
  } catch {
    // 백엔드에 닿지 못함 · 30초 넘김 — 옛 rewrite는 500 「Internal Server Error」 글이었다. 주소 · 오류 글은 싣지 않는다
    return Response.json(
      { type: "about:blank", title: "Bad Gateway", status: 502 },
      { status: 502, headers: { "content-type": "application/problem+json" } }
    )
  }
}

/** 데모 빌드의 아이콘(가상 회사 대런패키징 — 분류 「골판지 박스」 아이콘 · public/demo). 파비콘 · 홈 화면 아이콘은 파일 규칙(app/icon.svg · app/apple-icon.png)이라
 *  빌드마다 고를 수 없다 — 같은 주소에서 데모 그림을 낸다(link 태그 · manifest는 그대로). 데모가 아니면 지나간다(납품판 「나」 그대로) */
const DEMO_ICONS: Record<string, string> = {
  "/icon.svg": "/demo/icon.svg",
  "/apple-icon.png": "/demo/apple-icon.png",
}

export async function proxy(req: NextRequest) {
  const icon = DEMO_ICONS[req.nextUrl.pathname]
  if (icon)
    return DEMO
      ? NextResponse.rewrite(new URL(icon, req.url))
      : NextResponse.next()
  if (!under(req.nextUrl.pathname, "/api")) return withNonce(req)
  if (!BACKEND_URL || !forwards(req.nextUrl.pathname))
    return NextResponse.next()
  return forward(req, BACKEND_URL)
}

export const config = {
  matcher: [
    "/api/:path*",
    // 아이콘 둘 — 데모 빌드면 데모 그림으로(위 DEMO_ICONS)
    "/icon.svg",
    "/apple-icon.png",
    // 문서 — /api · /_next(정적 파일 · 그림 최적화 · 개발 서버 HMR 웹소켓) · 아이콘 · 공유 그림 · 앱 정보 · 목 견본 사진은 빼고, 미리 받기도 뺀다
    {
      source:
        "/((?!api/|_next/|favicon.ico|icon.svg|apple-icon|opengraph-image|manifest.webmanifest|mock-images/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
}
