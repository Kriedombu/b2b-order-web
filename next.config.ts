import type { NextConfig } from "next"

import { contentSecurityPolicy, PERMISSIONS_POLICY } from "./lib/csp"

const nextConfig: NextConfig = {
  // 배포 이미지(W7 — Dockerfile): 빌드가 쓰는 파일만 .next/standalone에 모은다(node_modules 통째 복사 피함 · server.js가 HOSTNAME · PORT를 듣는다 —
  // node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/output.md). public · .next/static은 Dockerfile이 옮긴다.
  // 게이트 · 로컬은 그대로 next start(같은 .next를 쓴다)
  // 데모 전환(2026-11-17 — Vercel): standalone은 Dockerfile(NEXT_OUTPUT=standalone)일 때만 — Vercel은 제 빌드 출력을 쓴다(어드민과 같은 꼴)
  ...(process.env.NEXT_OUTPUT === "standalone"
    ? { output: "standalone" as const }
    : {}),
  // 서버 이름을 흘리지 않는다 — 기본은 문서 응답에 X-Powered-By: Next.js (backlog 64 · `pnpm check:headers`)
  poweredByHeader: false,
  // 개발 서버의 /_next/mcp를 끈다 — 기본은 켜짐(Origin 없는 POST에 200 · 도구 9 — Next 16.3.8 실측). `pnpm dev`를 띄운 채
  // 다른 사이트를 열면 프로젝트 경로 · 오류 · 로그가 샐 수 있다. 운영 서버(next start)에는 없다 (backlog 64 · `pnpm check:headers`)
  // proxyClientMaxBodySize — Proxy(proxy.ts — 같은 출처 연결)가 있으면 Next는 요청 본문을 이 크기까지만 담고 나머지를 말없이 자른다(기본 10MB —
  // node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/proxyClientMaxBodySize.md). 계약의 파일 상한이 10MB라
  // 그보다 조금 큰 올림도 끝까지 서버에 닿아야 409 FILE_INVALID로 답할 수 있다 — 기본값이면 목 판정 표 「파일 — 10MB 넘으면 409」가 400이 됐다(W4b 실측)
  experimental: { mcpServer: false, proxyClientMaxBodySize: "20mb" },
  // 보안 응답 머리글 — 모든 경로(문서 · Route Handler · 정적 파일). X-Frame-Options는 frame-ancestors를 모르는 옛 브라우저 몫 (backlog 64)
  // CSP · Permissions-Policy(W8 D24): 값은 lib/csp.ts 한 곳. 여기 CSP는 문서 밖 응답의 기본 값(nonce 없음 — 인라인 스크립트를 하나도 허락하지 않는다).
  //   문서는 proxy.ts가 요청마다 nonce를 넣은 같은 정책으로 이 머리글을 덮는다(한 벌 — 두 벌이면 브라우저가 둘 다 지킨다 · `pnpm check:headers`).
  //   응답 머리글이 이 파일 밖(proxy.ts)에서도 붙는 것은 nonce가 요청마다 달라서다(빌드 때 박는 headers()로는 못 한다 — Next CSP 안내 「Nonces」)
  // 배포 설정(W7 — Cloud Run 기본 주소 run.app): HSTS 1년 — includeSubDomains · preload 없음(run.app은 우리 도메인이 아니다) · http 응답의 HSTS는
  // 브라우저가 무시한다(RFC 6797 8.1 — 로컬 · 게이트에 붙어도 해 없음). DEPLOY_ENV(빌드 인자 — stg · prod)가 prod가 아니면 X-Robots-Tag: noindex
  // (스테이징 · 로컬이 검색에 안 잡히게). headers()는 빌드 때 불려 값이 빌드에 박힌다 — DEPLOY_ENV는 빌드 때 값(`pnpm check:headers`)
  async headers() {
    // 데모 빌드(NEXT_PUBLIC_DEMO=1 — lib/demo.ts)는 prod로 올려도 noindex
    const index =
      process.env.DEPLOY_ENV === "prod" && process.env.NEXT_PUBLIC_DEMO !== "1"
    const csp = contentSecurityPolicy({
      dev: process.env.NODE_ENV === "development",
      deployEnv: process.env.DEPLOY_ENV,
      sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      imageOrigin: process.env.IMAGE_ORIGIN,
    })
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          ...(index ? [] : [{ key: "X-Robots-Tag", value: "noindex" }]),
        ],
      },
    ]
  },
  // 검토 모드(상태 스위치 · 검토 막대 · 목 리셋)를 빌드 때 값으로 박는다 — 정의하지 않으면 서버 번들이 실행 때 env를 읽어
  // 일반 빌드도 실행 env 하나로 다시 켜진다(Next 16.3.4 실측 — components/review/mode.ts). 기본은 꺼짐 "0"
  // DEPLOY_ENV도 빌드 때 값으로 — proxy.ts의 CSP(lib/csp.ts)가 배포(stg · prod)면 로컬 사진 주소를 뺀다. 실행 이미지에는 이 값이 없다(Dockerfile 빌드 인자)
  env: {
    NEXT_PUBLIC_REVIEW: process.env.NEXT_PUBLIC_REVIEW ?? "0",
    DEPLOY_ENV: process.env.DEPLOY_ENV ?? "",
    // 상품 사진 출처 하나 더(데모 — Supabase Storage https://<프로젝트>.supabase.co · lib/csp.ts img-src) — proxy.ts CSP도 같은 값을 쓰게 빌드 때 박는다
    IMAGE_ORIGIN: process.env.IMAGE_ORIGIN ?? "",
    // 데모 모드(lib/demo.ts — 데모 전환 2026-11-17) — 검토 모드와 같은 까닭으로 빌드 때 값. 기본 꺼짐 "0"
    NEXT_PUBLIC_DEMO: process.env.NEXT_PUBLIC_DEMO ?? "0",
    NEXT_PUBLIC_DEMO_LOGIN: process.env.NEXT_PUBLIC_DEMO_LOGIN ?? "",
    NEXT_PUBLIC_DEMO_PASSWORD: process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "",
    NEXT_PUBLIC_DEMO_ADMIN_URL: process.env.NEXT_PUBLIC_DEMO_ADMIN_URL ?? "",
  },
}

export default nextConfig
