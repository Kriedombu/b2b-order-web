# ADR 0003: 같은 출처 백엔드 연결은 Next rewrites가 아니라 Next Proxy(`proxy.ts`)로

- 상태: Accepted
- 날짜: 2026-10-25

## 맥락

사용자 웹은 처음(W1)에는 목 API(`app/api`의 Route Handler)로만 돌았다. W4에서 백엔드 레포에 실제 서버가 생기면서 연결 방식을 정해야 했다.

- 브라우저는 이 사이트의 `/api`만 부르게 한다(**같은 출처 연결**). 쿠키 · CORS 설정을 단순하게 두고, 백엔드 주소를 브라우저에 드러내지 않기 위해서다.
- 백엔드는 사용자 웹 서버가 보낸 요청만 받도록 **공유 비밀 머리글**(`x-internal-secret`)을 확인한다. 이 머리글을 백엔드로 가는 모든 요청에 실어야 한다.
- 같은 검토 빌드를 목 · 백엔드 두 갈래로 띄워 같은 판정 표(계약 응답 대조 시험)를 돌려야 한다. 그래서 연결 스위치는 빌드 때가 아니라 실행 때 읽어야 한다.

처음 인계 문서는 `next.config`의 `beforeFiles` rewrites를 쓰자고 했다. 그러나 rewrites는 대상 요청에 **요청 머리글을 더하지 못한다** — 공유 비밀을 실을 수 없다.

## 결정

1. 같은 출처 연결은 **Next Proxy(`proxy.ts`)** 로 한다. Proxy는 대상 요청에 머리글을 실을 수 있고, 실행 순서가 `beforeFiles` rewrites와 파일 라우트(목 Route Handler)보다 앞이다(Next 설치본 문서 `proxy.md` 「NextResponse」 · 「Execution order」).
2. **연결 스위치**는 서버 환경 변수 `API_BACKEND_URL`이다. 있으면 백엔드 모드, 없으면 목 모드이고 Proxy는 아무것도 하지 않는다(목 Route Handler가 답한다). 실행 때 읽으므로 같은 빌드로 두 갈래를 띄운다.
3. 공유 비밀 `INTERNAL_SECRET`은 **서버 환경 변수 전용**이다. `NEXT_PUBLIC_` 접두사를 쓰지 않아 브라우저 번들에 들어가지 않는다. 백엔드로 보내기 전에 브라우저가 보낸 같은 이름 머리글(`x-internal-secret`)은 지우고 서버 값으로 다시 싣는다.
4. 서버 화면의 조회(`lib/api/server.ts`)는 Proxy를 거치지 않고 백엔드를 직접 `fetch`하되 같은 공유 비밀 머리글을 싣는다.

## 결과

좋아진 것

- 백엔드를 주소로 바로 부르면 403, Next를 거치면 통과하는 것을 검사(`check:backend-link`)로 잰다. 틀린 비밀을 실은 직접 호출도 403인지 본다.
- 브라우저 코드는 목 · 백엔드 모드를 모른다. 부르는 화면은 그대로다.

감수한 것 · 뒤에 보완한 것

- **본문 상한**: Proxy가 있으면 Next는 요청 본문을 기본 10MB까지만 담고 나머지를 말없이 자른다(설치본 문서 `proxyClientMaxBodySize.md`). 계약 파일 상한(10MB)보다 조금 큰 올림이 끝까지 닿아야 409로 답할 수 있어 `experimental.proxyClientMaxBodySize: "20mb"`로 올렸다. 20MB를 넘는 올림은 잘려 400이 될 수 있다.
- **W8 — rewrite에서 직접 전달로**: `NextResponse.rewrite`로 외부 주소에 넘기면 Next가 응답에 `x-middleware-rewrite`(백엔드 내부 주소)를 붙이고 끌 설정이 없었다. 그래서 `proxy.ts`가 직접 `fetch`로 받아 상태 · 머리글 · 본문을 그대로 돌려주게 바꿨다. 홉 사이 머리글 · `content-encoding` · `content-length`는 뺀다(fetch가 압축을 풀어 둔 본문과 맞게 — 로컬 `next start`에서는 가려졌고 Vercel 데모에서 드러났다). 30초 넘김 · 연결 실패는 주소를 싣지 않은 502 `application/problem+json`.
- **넘기는 경로는 허용 목록**: 사용자 웹 연산만 넘긴다. 어드민 연산(`/api/admin`)은 늘 넘기지 않고, 시험 약속(`/api/review`)은 검토 모드에서 날 글 그대로일 때만 넘긴다(ADR 0001). 퍼센트 인코딩은 한 번 풀어 견주고, 이중 인코딩 · 인코딩된 `/` · `\` · `.` `..` 마디 · 제어 문자는 넘기지 않는다.
- Proxy 코드가 연결 · 보안 · CSP(ADR 0006)를 함께 맡아 한 파일의 책임이 크다. 함수째 재는 검사(`check:proxy`)로 받친다.

## 근거 코드

- `proxy.ts` — `proxy()` · `forwards()`(허용 목록 · 퍼센트 인코딩 견주기) · `forward()`(fetch 전달 · 홉 머리글 제거 · 502)
- `lib/api/backend.ts` — `BACKEND_URL`(`API_BACKEND_URL`) · `INTERNAL_SECRET` · `INTERNAL_HEADER` · `withSecret()`
- `lib/api/server.ts` — 서버 화면 조회: 백엔드 모드면 백엔드로 직접 `fetch`
- `next.config.ts` — `experimental.proxyClientMaxBodySize: "20mb"`
- `scripts/check-backend-link.mjs` — 공유 비밀(직접 403 · Next 경유 통과 · 틀린 비밀 403) · 쿠키 속성
- `scripts/check-proxy.mjs` — 가짜 백엔드로 잼: 응답 머리글에 백엔드 주소 없음 · 요청 · 응답 그대로 · 퍼센트 경로 · `proxy()`를 함수째 불러 압축 머리글 제거 확인
- `scripts/check-proxy-listeners.mjs` — 백엔드 모드에서 넘긴 응답의 리스너 경고(`MaxListenersExceededWarning`) 0 — 직접 전달로 바꾼 뒤 사라진 것을 지킴
- `scripts/with-backend.mjs` — 백엔드를 붙여 검사를 돌리는 실행기(`--require-secret` 등)
