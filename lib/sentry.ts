// 오류 추적(Sentry — 어드민 레포와 같은 꼴) 설정 한 곳 — 서버(instrumentation.ts)와 브라우저(instrumentation-client.ts)가 같이 쓴다.
// 켜지는 조건: NEXT_PUBLIC_SENTRY_DSN이 있고 검토 모드가 아닐 때(일반 빌드). 개발 서버 · 검토 빌드 · 게이트는 DSN이 있어도 보내지 않는다.
//   DSN은 공개해도 되는 값이라 NEXT_PUBLIC_으로 둔다 — 브라우저 묶음에는 **빌드할 때** 박힌다(배포 빌드 환경에 넣는다)
// 모으는 데이터는 모두 끈다 — Sentry 11은 기본값이 사용자 정보 · 쿠키 · 머리글 · 본문 · 질의 · 스택 변수를 모은다(옛 sendDefaultPii 대신 dataCollection).
// 세션 쿠키 · 주소의 질의 값(검색어 · 이메일)이 실리지 않게. 오류 이름 · 메시지 · 스택만 간다. 성능 추적 · 화면 녹화 없음
import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs"

import { REVIEW_MODE } from "@/components/review/mode"

const NO_DATA = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [] as never[],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
}

/** 주소에서 질의(?…) · 조각(#…)을 뗀다 — 검색어 · 이메일 · 토큰이 주소에 실려 올 수 있다 */
const bare = (url: unknown) =>
  typeof url === "string" ? url.split(/[?#]/)[0] : url

/** 보내기 직전 — 이벤트의 주소(request.url)는 dataCollection.urlQueryParams가 거르지 않는다(브라우저 실측 2026-10-22 · scripts/check-sentry.mjs) */
function scrubEvent(event: ErrorEvent): ErrorEvent {
  if (event.request) {
    event.request.url = bare(event.request.url) as string | undefined
    delete event.request.query_string
    delete event.request.cookies
    delete event.request.headers
    delete event.request.data
  }
  return event
}

/** 이동 · 요청 흔적(breadcrumb)의 주소도 질의를 뗀다 */
function scrubBreadcrumb(b: Breadcrumb): Breadcrumb {
  if (b.data)
    for (const k of ["url", "from", "to"])
      if (k in b.data) b.data[k] = bare(b.data[k])
  return b
}

/** 켤 설정 — 꺼야 하면 null */
export function sentryOptions() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
  if (!dsn || REVIEW_MODE) return null
  return {
    dsn,
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || "local",
    dataCollection: NO_DATA,
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  }
}
