# ADR 0004: 백엔드 모드에서는 목(mock)에 닿는 호출을 막고 센다

- 상태: Accepted
- 날짜: 2026-10-25

## 맥락

사용자 웹은 같은 빌드를 목 모드와 백엔드 모드(서버 환경 변수 `API_BACKEND_URL` — ADR 0003)로 띄운다. 목 코드는 백엔드 모드에서도 빌드에 그대로 들어 있다.

백엔드 모드의 판정 표(계약 응답 대조 시험)가 초록이어도, 연결층(`proxy.ts` · `lib/api/server.ts`)이 어떤 요청을 백엔드로 넘기지 못하고 목이 대신 답했다면 그 초록은 **목을 시험한 것**이다. 그래서 「백엔드 모드에서 목 핸들러 호출 0」을 재고 막을 장치가 필요했다.

처음에는 목의 상태 입구 둘만 막았다. 그런데 위반 주입(Proxy가 `/api/settings`를 넘기지 않게 바꿈)이 **초록으로 지나갔다**. 목의 설정 조회는 상태를 읽지 않는 상수라 상태 입구에 닿지 않았기 때문이다.

## 결정

1. `lib/mock/guard.ts`의 `guardBackendMode(what)`를 목의 **모든 입구**에서 부른다.
   - 상태 — `lib/mock/store.ts`의 `state` · `resetState` · `sessions` · `reauths`
   - Route Handler 응답 · 본문 · 쿠키 — `lib/mock/http.ts`의 `respond` · `jsonBody` · `sessionCookie`
   상태를 읽지 않는 목 연산도 Route Handler 응답(`respond`)에서 걸린다.
2. 백엔드 모드(`BACKEND_URL`이 있음)에서 입구에 닿으면 **기록하고 던진다**. 던지므로 요청은 500으로 실패한다 — 조용히 목 답이 나가지 않는다.
3. 서버 환경 변수 `MOCK_CALL_LOG`가 있으면 그 파일에 시각 · 입구 이름 · 부른 자리를 한 줄씩 적는다. 백엔드를 붙여 검사를 돌리는 실행기가 끝에 이 파일이 0줄인지 본다.
4. 이 모듈은 `server-only`다 — 브라우저 번들에 들어가지 않는다.

## 결과

좋아진 것

- 입구를 넓힌 뒤 같은 위반을 다시 주입하자 빨간불(500 + 기록 1건)이 났다. 연결층이 넘기지 못한 요청이 시험을 통과한 것처럼 보이는 일을 막는다.
- 「목 호출 0」이 말이 아니라 숫자(기록 줄 수)로 남는다.

감수한 것

- 목에 새 입구를 만들면 `guardBackendMode`를 부르는 것을 잊지 않아야 한다. 이 규칙은 사람이 지키고, 빠진 입구는 위반 주입으로만 드러난다.
- 던지는 방식이라 백엔드 모드에서 연결층 누락은 사용자에게 500으로 보인다(목 답이 섞여 나가는 것보다 낫다고 판단).

## 근거 코드

- `lib/mock/guard.ts` — `guardBackendMode()`: 백엔드 모드면 `MOCK_CALL_LOG`에 기록하고 던짐
- `lib/mock/store.ts` — `state` · `resetState` · `sessions` · `reauths` 입구에서 `guardBackendMode` 호출
- `lib/mock/http.ts` — `respond` · `sessionCookie` · `jsonBody` 입구에서 `guardBackendMode` 호출
- `lib/api/backend.ts` — `BACKEND_URL`(백엔드 모드 판정)
- `scripts/with-backend.mjs` — 백엔드를 붙여 검사를 돌리고 `MOCK_CALL_LOG`가 0줄이 아니면 실패
- `scripts/check-flow-line.mjs` — `MOCK_CALL_LOG`를 주면 끝에 0줄인지 확인
