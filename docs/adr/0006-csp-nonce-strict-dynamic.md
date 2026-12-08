# ADR 0006: CSP는 요청마다 nonce + `strict-dynamic` — 정책 값은 `lib/csp.ts` 한 곳

- 상태: Accepted
- 날짜: 2026-11-10

## 맥락

W8 개선 점검에서 사용자 웹 응답에 콘텐츠 보안 정책(CSP)과 권한 정책(Permissions-Policy)이 충분하지 않다는 지적이 나왔다(그 전에는 `frame-ancestors` · `base-uri` · `form-action` · `object-src` 정도만 있었다).

`script-src`를 정하려면 Next App Router의 성질을 따져야 했다.

- App Router는 화면마다 내용이 다른 인라인 스크립트(RSC 실림 데이터)를 쓴다 — 해시로 미리 셀 수 없다.
- `'unsafe-inline'`을 허락하면 XSS 막이가 사실상 사라진다.
- 사이트 화면은 세션 쿠키 때문에 원래 모두 요청마다 렌더링(동적)한다.
- 정책을 정적으로 박는 `next.config.ts` `headers()`로는 요청마다 다른 값을 줄 수 없다.

## 결정

1. 정책 값은 **`lib/csp.ts` 한 곳**에서 만든다(`contentSecurityPolicy()` · `PERMISSIONS_POLICY`). 쓰는 곳은 둘이다.
   - `next.config.ts` `headers()` — 문서가 아닌 응답(정적 파일 · Route Handler)의 기본 값. nonce가 없어 인라인 스크립트를 하나도 허락하지 않는다.
   - `proxy.ts` — 문서(화면) 요청마다 새 nonce를 만들어 정책을 **요청 머리글**(Next가 읽어 제 인라인 스크립트 · 묶음 · `next/script`에 nonce를 붙인다)과 **응답 머리글**(기본 값을 덮어 한 벌)에 싣는다.
2. `script-src`는 `'self' 'nonce-…' 'strict-dynamic'` + 테마 머리 스크립트 해시. `'strict-dynamic'` 덕에 nonce 붙은 스크립트가 불러온 묶음 조각 · 결제 SDK가 들어온다. 호스트 목록(결제창 · 우편번호 스크립트)은 `'strict-dynamic'`을 모르는 옛 브라우저 몫으로 함께 둔다.
3. 테마 머리 스크립트(`lib/theme.ts` `THEME_SCRIPT`)는 고정 글이라 **sha256 해시**로 허락한다.
4. 화면 코드가 직접 넣는 인라인 `<script>`는 요청 머리글 `x-nonce`를 `lib/nonce.ts` `cspNonce()`로 읽어 붙인다.
5. nonce는 동적 렌더링에서만 붙으므로 루트 레이아웃이 `await connection()`으로 모든 화면을 동적으로 만든다. 정적이던 화면(`/_not-found` 등)이 nonce 없이 하이드레이션이 막히는 것을 일반 빌드 404에서 실측했다.
6. `style-src`는 `'unsafe-inline'`을 둔다. 화면이 style 속성(React `style={…}` · UI 라이브러리)을 쓰고, 속성에는 nonce를 붙일 수 없으며, nonce를 함께 적으면 CSP3에서 `'unsafe-inline'`이 꺼진다.
7. 개발 서버만 `'unsafe-eval'` · `ws:`(오류 스택 · HMR)를 연다.
8. Report-Only 단계 없이 바로 적용한다 — 게이트가 도는 모든 경로에서 위반 0을 확인했다.

## 결과

좋아진 것

- `script-src`에 `'unsafe-inline'`이 없고, 운영 빌드에는 `'unsafe-eval'`도 없다. 이를 응답 머리글 검사(`check:headers`)가 지시어 표로 본다: 응답마다 CSP 한 벌 · 문서마다 다른 nonce · 문서의 모든 `<script>`가 nonce 또는 테마 해시를 단다 · 브라우저에서 CSP 위반(`securitypolicyviolation`) 0.
- 바깥 출처(결제창 · 우편번호 · 상품 사진 저장소 · 오류 추적)가 한 파일에 근거와 함께 모여 있다.
- 첫 화면 성능은 같은 조건 다섯 번 측정에서 CSP 전과 실행 사이 흔들림 범위 안이었다(LCP 차 +1 · +19 · −23ms). 문서 크기는 nonce 속성만큼 늘었다(약 19.1 → 20.8KB).

감수한 것

- 모든 문서 응답이 Proxy를 지나고 모든 화면이 동적이다. 정적 화면 캐시 이점을 포기했다(사이트 화면은 원래 동적이라 바뀐 것은 둘뿐).
- `style-src 'unsafe-inline'`은 남는다. 빼고 재니 화면마다 style 속성 · 인라인 `<style>` 위반이 났다.
- 결제창 출처는 결제사 공식 CSP 목록이 없어 와일드카드 두 개로 연다. 카드사 인증은 결제창 iframe 안(그쪽 문서의 정책)이라 사람 손 시험으로 확인한다.
- 우편번호 팝업은 새 창(`about:blank`)이 연 쪽 문서의 CSP를 물려받아, `frame-src`에 검색 화면 출처가 없으면 빈 창으로 멈췄다. 처음에는 필요 없다고 추정했다가 실측으로 고쳤다 — 바깥 위젯은 추정이 아니라 실측으로 정책을 정한다.
- 미리 받기(`next/link` prefetch)와 정적 파일은 문서가 아니라 Proxy matcher에서 거른다.

## 근거 코드

- `lib/csp.ts` — `contentSecurityPolicy()`(지시어 · 바깥 출처 · 개발 서버 예외) · `PERMISSIONS_POLICY`
- `proxy.ts` — `withNonce()`: 요청마다 nonce · 테마 스크립트 해시 · 요청 · 응답 머리글 · matcher의 미리 받기 제외
- `next.config.ts` — `headers()`: 문서 밖 응답의 nonce 없는 기본 CSP · Permissions-Policy
- `lib/theme.ts` — `THEME_SCRIPT`(해시로 허락하는 고정 머리 스크립트)
- `lib/nonce.ts` — `cspNonce()`: 화면 코드가 인라인 스크립트에 붙일 nonce
- `components/kit/narrow-fold.tsx` — nonce를 받아 인라인 스크립트에 붙이는 예
- `app/layout.tsx` — 루트 `await connection()`(모든 화면 동적)
- `scripts/check-headers.mjs` — CSP 지시어 표(`CSP_MUST`) · nonce · 스크립트 · 브라우저 위반 0 검사
