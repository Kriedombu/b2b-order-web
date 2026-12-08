// 브라우저 계측(Next 16 — 앱이 상호작용 가능해지기 전에 돈다 · docs instrumentation-client.md).
// 오류 추적(Sentry — lib/sentry.ts): 처리되지 않은 오류 · 거부를 보낸다. 꺼져 있으면(DSN 없음 · 검토 모드) 아무것도 안 함
import * as Sentry from "@sentry/nextjs"

import { sentryOptions } from "@/lib/sentry"

const options = sentryOptions()
if (options) Sentry.init(options)
