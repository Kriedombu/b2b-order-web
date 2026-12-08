// 요청의 CSP nonce — proxy.ts가 문서 요청마다 만들어 요청 머리글 x-nonce로 넘긴다(Next 문서 01-app/02-guides/content-security-policy.md
// 「Reading the nonce」). 화면 코드가 직접 넣는 인라인 <script>(dangerouslySetInnerHTML)에 붙인다 — 없으면 배포의 엄격한 CSP가 막는다
// (1.10.0 후속 C2 — components/kit/narrow-fold.tsx). 테마 머리 스크립트(lib/theme.ts)는 고정 글이라 해시로 허락돼 nonce가 필요 없다
import "server-only"
import { headers } from "next/headers"

/** 이 요청의 nonce — 프록시를 거치지 않은 요청(미리 받기 등)이면 undefined */
export async function cspNonce(): Promise<string | undefined> {
  return (await headers()).get("x-nonce") ?? undefined
}
