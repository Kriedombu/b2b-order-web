// 목 서버 공용 — 응답 모양(성공은 JSON, 실패는 RFC 9457 problem+json + code) · 로그인 쿠키 · 명령 늦춤
// 도메인과 무관하다. 목을 새로 짤 때도 그대로 쓴다
import { cookies } from "next/headers"

import { SESSION_COOKIE } from "@/lib/api/session"
import { guardBackendMode } from "@/lib/mock/guard"
import type { Problem } from "@/lib/api/types"

/** 목 함수의 반환 — HTTP 응답과 같은 정보(상태 코드 + 본문) */
export type MockResponse<T, P extends Problem = Problem> =
  { status: number; ok: true; body: T } | { status: number; ok: false; body: P }

// problem type URI의 앞부분 — 상대 참조(RFC 9457 §3.1.1: type은 URI 참조 · 응답 주소 기준으로 풀린다). 도메인을 사지 않아 사이트 안 주소로 둔다
const PROBLEM_BASE = "/problems/"

export function ok<T>(body: T, status = 200): MockResponse<T, never> {
  return { status, ok: true, body }
}

/** 실패 응답 — detail은 「이유 + 다음에 할 일」 */
export function problem<C extends string, E extends object = object>(
  status: number,
  code: C,
  slug: string,
  title: string,
  detail: string,
  extra?: E
) {
  return {
    status,
    ok: false as const,
    body: {
      type: PROBLEM_BASE + slug,
      title,
      status,
      code,
      detail,
      ...extra,
    },
  }
}

export function respond(r: MockResponse<unknown, Problem>): Response {
  guardBackendMode("respond")
  if (r.status === 204) return new Response(null, { status: 204 })
  return Response.json(r.body, {
    status: r.status,
    headers: r.ok ? {} : { "content-type": "application/problem+json" },
  })
}

/** 요청의 로그인 쿠키 값(없으면 undefined) — 누구인지는 목의 resolveUser가 정한다 */
export async function sessionCookie(): Promise<string | undefined> {
  guardBackendMode("sessionCookie")
  return (await cookies()).get(SESSION_COOKIE)?.value
}

/** 로그인 쿠키 머리글(Set-Cookie) — token이 null이면 지우는 쿠키. HttpOnly(페이지 스크립트가 못 읽음) · SameSite=Lax(다른 사이트의 POST에 안 붙음) ·
 *  https 요청이면 Secure(http로는 보내지 않음 — OWASP Session Management Cheat Sheet). 개발 서버 · 게이트는 http라 붙지 않는다.
 *  https 판단은 요청 주소 또는 앞단 프록시의 X-Forwarded-Proto(배포처가 TLS를 끝내고 http로 넘기는 경우) */
export function sessionCookieHeader(
  req: Request,
  token: string | null
): string {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim()
  const https = new URL(req.url).protocol === "https:" || proto === "https"
  return [
    `${SESSION_COOKIE}=${token ? encodeURIComponent(token) : ""}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${token ? 2_592_000 : 0}`,
    ...(https ? ["Secure"] : []),
  ].join("; ")
}

/** 처리 중 상태가 눈에 보이도록 명령에만 늦춤을 둔다(목 서버 전용 · 600ms).
 *  판정 표만 도는 게이트 단계(check:flow-table — 화면이 없다)는 MOCK_SLOW_MS로 줄인다 — 한 명령 180초 안(1.11.0 표가 늘어 600ms로는 넘었다) */
const SLOW_MS = Number(process.env.MOCK_SLOW_MS ?? "600")
export const slow = () =>
  new Promise((r) =>
    setTimeout(r, Number.isFinite(SLOW_MS) && SLOW_MS >= 0 ? SLOW_MS : 600)
  )

/** 본문 JSON — 깨졌으면 undefined(목이 400으로 답한다) */
export async function jsonBody(req: Request): Promise<unknown> {
  guardBackendMode("jsonBody")
  return req.json().catch(() => undefined)
}
