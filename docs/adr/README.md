# ADR(Architecture Decision Record)

대런패키징(Darren Packaging) B2B 주문 · 견적 사용자 웹의 구조 결정 기록이다. 각 기록은 맥락 · 결정 · 결과(좋아진 것 · 감수한 것) · 근거 코드로 이루어진다.

| 번호 | 제목 | 상태 |
| --- | --- | --- |
| [0001](0001-test-only-operations-review-mode.md) | 시험용 연산(`x-test-only`)은 검토 모드에서만 — 일반 빌드에서는 404 | Accepted |
| [0002](0002-idempotent-replay-structuredclone.md) | 멱등 응답은 복사해 저장하고, 같은 키 다시 보내기로 대조한다 | Accepted |
| [0003](0003-same-origin-backend-via-next-proxy.md) | 같은 출처 백엔드 연결은 Next rewrites가 아니라 Next Proxy(`proxy.ts`)로 | Accepted |
| [0004](0004-mock-guard-in-backend-mode.md) | 백엔드 모드에서는 목(mock)에 닿는 호출을 막고 센다 | Accepted |
| [0005](0005-flow-tests-on-three-engines.md) | 화면 흐름 시험을 Playwright 크롬 · 파이어폭스 · 웹킷 세 엔진으로 | Accepted |
| [0006](0006-csp-nonce-strict-dynamic.md) | CSP는 요청마다 nonce + `strict-dynamic` — 정책 값은 `lib/csp.ts` 한 곳 | Accepted |

## 용어

- **판정 표(계약 응답 대조 시험)** — 요청마다 기대하는 상태 코드와 응답 모양을 표로 적어 두고 서버(목 · 백엔드)의 실제 응답을 비교하는 시험. `scripts/check-flow.mjs`.
- **시험 약속** — 계약에서 `x-test-only: true`를 붙인 시험 전용 연산(리셋 · 시험 로그인 · 담당자 동작 등). 검토 모드에서만 열린다.
- **검토 모드** — 개발 서버나 검토 빌드(`NEXT_PUBLIC_REVIEW=1`)에서만 켜지는 상태. 시험 약속 · 검토 막대 · 화면 상태 스위치가 열린다.
- **목 모드 · 백엔드 모드** — 서버 환경 변수 `API_BACKEND_URL`이 없으면 같은 프로세스의 목 API가, 있으면 백엔드 레포의 서버가 답한다.
- **W1 – W8** — 개발 단계 꼬리표(W1 계약 · 목 · 화면, W4 백엔드 연결, W8 개선 등).
