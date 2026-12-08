// 서버 계측(Next 16 — node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/instrumentation.md).
// 오류 추적(Sentry — lib/sentry.ts): 서버가 시작할 때 켜고, 서버 화면 · 라우트 핸들러 · proxy의 처리되지 않은 오류를 onRequestError로 보낸다(꺼져 있으면 아무것도 안 함)
import * as Sentry from "@sentry/nextjs"

import { sentryOptions } from "@/lib/sentry"

export function register() {
  const options = sentryOptions()
  if (options) Sentry.init(options)
}

export const onRequestError = Sentry.captureRequestError
