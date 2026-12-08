# ADR 0005: 화면 흐름 시험을 Playwright 크롬 · 파이어폭스 · 웹킷 세 엔진으로

- 상태: Accepted
- 날짜: 2026-10-29

## 맥락

화면 흐름 시험(`scripts/flow/*.mjs` — 명령 화면마다 결과 · 거절 · 두 번 누르기 · 연결 끊김 뒤 같은 키로 다시 시도를 브라우저로 따라가는 모듈)은 `check:flow` 하나로 돌았고, 그 브라우저는 크롬(Chromium) 하나였다.

그 결과 파이어폭스 · 웹킷에서만 나는 화면 결함을 놓쳤다. 장바구니에서 수량 「+」를 누른 뒤 수량 칸이 서버 값보다 한 단계 늦게 보이는 결함이었다. 요구사항의 지원 브라우저에는 사파리가 들어 있고, 사파리의 엔진은 웹킷이다.

`check:flow`에 엔진 옵션을 더하는 길도 있었지만, `scripts/check-flow.mjs`는 판정 표(계약 응답 대조 시험) 잠금(`contract/lock.json`) 대상이라 고치면 계약 변경 절차가 필요했다. 또 그 안의 API 판정 표 · 같은 키 다시 보내기 · 주소 대조는 서버 판정이라 엔진과 무관하다.

## 결정

1. **새 실행기 `scripts/check-flow-engines.mjs`** 를 둔다. 같은 흐름 모듈을 `ENGINES`(chromium · firefox · webkit)로 그대로 돌린다. `ONLY`로 모듈을 좁히고 `PART=k/n`으로 나눠 돌릴 수 있다.
2. 모듈 모양은 `check:flow`와 같다(`run({ browser, base })`). 크롬 전용 기능(CDP — 움직임 중간 모습 · 터치 미끄러짐 등)을 쓰는 줄만 모듈이 `browser.browserType().name()`으로 건너뛴다.
3. API 판정 표 · 같은 키 다시 보내기 · 주소 대조는 크롬 한 번만(`check:flow-table`) 돌린다.
4. 게이트(`pnpm gate` · `pnpm gate:backend`)에는 **엔진마다 단계**를 둔다. 한 명령이 너무 길어져 지금은 엔진마다 둘로 나눴다(`check:flow-{chromium,firefox,webkit}-{1,2}`).
5. 좁은 폭 가로 넘침도 엔진마다 다르다(입력 칸 · select · fieldset의 고유 최소 폭). 레이아웃 게이트는 크롬 네 폭으로 재고, 파이어폭스 · 웹킷 320px 넘침은 `check:layout-engines`로 따로 잰다(W6).

## 결과

좋아진 것

- 놓쳤던 결함을 세 엔진에서 재현 · 확인한 뒤 고쳤고, 같은 꼴은 게이트에서 다시 잡힌다.
- 흐름 모듈을 하나 더하면 세 엔진 모두에서 돈다 — 엔진별 시험을 따로 쓰지 않는다.
- 엔진마다 다른 동작(예: 폭 접기를 CSS만으로 하면 웹킷이 넓은 폭에서도 숨김)을 W8까지 여러 번 이 게이트에서 찾았다.

감수한 것

- 게이트 시간이 엔진 수만큼 는다. 그래서 단계를 엔진 × 조각으로 나눴다.
- 웹킷은 Playwright가 빌드한 엔진이지 실제 사파리가 아니다. 실제 사파리 확인은 사람 손 시험으로 남는다. 실제 파이어폭스 기기 확인은 Playwright 파이어폭스 실측으로 갈음했다.
- 한글 입력기(IME) 조합은 Playwright에서 크롬(CDP)만 흉내 낼 수 있다. 파이어폭스 · 웹킷은 보낸 사건으로 처리기만 재고, 엔진별 조합 순서는 사람 손 시험으로 확인한다.
- 브라우저 게이트는 설치 분량이 커서 CI(`.github/workflows/gate.yml`)가 아니라 로컬 `pnpm gate`에서 돈다. CI는 브라우저 없이 도는 검사와 응답 머리글만 맡는다.

## 근거 코드

- `scripts/check-flow-engines.mjs` — 흐름 모듈을 `ENGINES` · `ONLY` · `PART`로 세 엔진에서 실행
- `scripts/flow/` — 흐름 모듈(예: `photo.mjs`는 `browser.browserType().name()`으로 크롬 전용 줄을 건너뜀)
- `scripts/check-flow.mjs` — API 판정 표 · 같은 키 다시 보내기 · 주소 대조(`check:flow-table`)
- `scripts/check-layout-engines.mjs` — 파이어폭스 · 웹킷 320px 가로 넘침
- `package.json` — `check:flow-{chromium,firefox,webkit}-{1,2}` · `check:layout-engines` · `gate` · `gate:backend`
- `contract/lock.json` — `scripts/check-flow.mjs` 잠금(엔진 옵션을 그 파일에 넣지 않은 까닭)
- `.github/workflows/gate.yml` — CI는 브라우저 없이 도는 검사만
