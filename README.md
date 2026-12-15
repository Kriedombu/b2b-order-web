# b2b-order-web

포장재 도매 회사(가상 회사 「대런패키징」)의 거래처가 상품을 찾아 **주문하거나 견적을 요청하는 쇼핑몰**입니다. 거래처마다 정해진 가격이 보이고, 받은 견적서를 그대로 주문으로 바꿀 수 있습니다.

**데모** https://b2b-demo-web.vercel.app — 로그인 화면의 「체험 계정으로 로그인」으로 바로 들어갑니다. 매시 정각에 처음 모습으로 돌아갑니다.

|                                                                                                              |                                                                                   |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| ![상품 목록](docs/screenshots/products.png) 상품 목록 — 검색 · 분류 · 거래처 가격                            | ![상품 상세](docs/screenshots/product.png) 상품 상세 — 우리 회사 가격 · 묶음 수량 |
| ![장바구니](docs/screenshots/cart.png) 장바구니 — 가격이 바뀐 줄 · 재고가 모자란 줄 · 주문할 수 없는 줄 표시 | ![주문서](docs/screenshots/checkout.png) 주문서 — 배송지 · 결제 수단 · 합계       |

## 이 레포가 보여 주는 것

- **거래처의 업무 흐름 전체** — 가입 신청 → 담당자 승인 → 거래처 가격으로 주문 또는 견적 요청 → 무통장 입금 · 카드 결제 → 출고 확인 → 취소 · 반품 요청. 화면 33개입니다.
- **백엔드 없이도 도는 화면** — API 계약(OpenAPI)에서 만든 타입만 쓰고, 같은 계약을 따르는 목 API 62개로 모든 화면이 돕니다. 환경 변수 하나로 실제 백엔드에 붙습니다.
- **세 엔진에서 확인하는 흐름** — 흐름 테스트 85개가 크롬 · 파이어폭스 · 웹킷에서 돌고, 접근성(axe · WCAG 2.2 AA)과 320px 넘침을 검사합니다.

```mermaid
flowchart LR
  dealer([거래처]) --> web[b2b-order-web<br/>사용자 웹 · Next.js]
  staff([담당자]) --> admin[b2b-order-admin<br/>어드민 웹 · Next.js]
  web -- "같은 출처 /api → proxy" --> api[b2b-order-backend<br/>Hono API]
  admin -- "같은 출처 /api → proxy" --> api
  api --> db[(PostgreSQL)]
  contract{{contract/openapi.yaml<br/>계약 원본 1.14.0 · 연산 156}}
  api --- contract
  contract -. "바이트 사본 · 검사" .-> web
  contract -. "바이트 사본 · 검사" .-> admin
  style web stroke-width:4px
```

세 레포의 관계 · 설계 사례는 [프로젝트 소개](https://github.com/Kriedombu/b2b-order)에 있습니다. 포트폴리오용 프로젝트이고 회사 · 거래처 · 상품은 모두 지어낸 것입니다.

세 레포는 API 계약 파일 하나를 경계로 나뉩니다. 모노레포로 묶지 않습니다. 이 레포의 `contract/openapi.yaml`은 백엔드 원본과 바이트까지 같은 사본입니다. 계약이 바뀐 기록은 [CHANGELOG.md](CHANGELOG.md)에 있습니다.

## 업무 흐름

거래처가 이 웹에서 하는 일의 순서입니다.

```text
가입 신청 → 담당자 승인 → 상품 찾기(거래처 가격) → 장바구니 → 주문서 → 결제(무통장 입금 · 카드) → 출고 확인 → 취소 · 반품 요청
                                               └→ 견적함 → 견적 요청 → 견적서 도착 → 주문으로 전환 ┘
```

상태 이름은 `contract/openapi.yaml`의 enum 그대로입니다. 세 레포가 같은 값을 씁니다.

**계정 — `AccountStatus`(다섯)**

| 값          | 뜻                        |
| ----------- | ------------------------- |
| `pending`   | 승인 대기                 |
| `rejected`  | 반려                      |
| `approved`  | 거래처(승인됨)            |
| `withdrawn` | 탈퇴(가입 신청 취소 포함) |
| `suspended` | 정지된 거래처             |

**주문 — `OrderStatus`(아홉)**

| 값                 | 뜻                                                                          |
| ------------------ | --------------------------------------------------------------------------- |
| `awaiting_payment` | 결제 대기                                                                   |
| `paid`             | 결제 완료                                                                   |
| `preparing`        | 출고 준비                                                                   |
| `shipped`          | 출고(「배송 완료」 상태는 두지 않습니다 — 택배 연동 없음)                   |
| `cancel_requested` | 취소 요청(결제 완료 · 출고 준비에서)                                        |
| `canceled`         | 취소(결제 대기에서 거래처가 바로 · 취소 요청을 담당자가 처리 · 담당자 취소) |
| `auto_canceled`    | 입금 기한이 지나 자동 취소                                                  |
| `return_requested` | 반품 요청(출고에서)                                                         |
| `returned`         | 반품(담당자가 처리)                                                         |

```text
awaiting_payment → paid → preparing → shipped
awaiting_payment → canceled · auto_canceled
paid · preparing → cancel_requested → canceled
shipped → return_requested → returned
```

**견적 — `QuoteStatus`(여섯)**

| 값          | 뜻                          |
| ----------- | --------------------------- |
| `requested` | 요청됨                      |
| `offered`   | 견적서 도착                 |
| `converted` | 주문으로 전환됨             |
| `expired`   | 유효기한 지남(조회 때 계산) |
| `rejected`  | 담당자가 거절               |
| `withdrawn` | 거래처가 거둠(요청됨에서만) |

전환한 주문이 취소되면 견적은 `offered`로 돌아갑니다. 결제 상태(`PaymentStatus`)는 주문 상태와 따로 여섯 값(`pending` · `paid` · `failed` · `canceled` · `refund_pending` · `refunded`)을 가집니다.

## 화면

화면은 33개입니다(`app/**/page.tsx`에서 센 값).

<details>
<summary>화면 목록(경로 · 하는 일)</summary>

| 경로                         | 화면                                                                                            |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| `/`                          | 홈 — 분류 · 신상품 · 추천 · 배너 · 내 거래 수. 손님 · 승인 전 · 거래처에 따라 다르게 보입니다   |
| `/products`                  | 상품 목록 — 분류 · 거르기 · 찾기 · 정렬 · 쪽. 조건은 모두 주소에 남습니다                       |
| `/products/[id]`             | 상품 상세 — 가격 · 묶음 · 수량 · 장바구니 담기 · 견적함 담기 · 정보 표 · 관련 상품              |
| `/cart`                      | 장바구니 — 줄 · 합계 · 주문서로 · 견적함으로. 거래처만                                          |
| `/quote-basket`              | 견적함 — 담은 품목 · 수량 · 메모로 견적 요청. 견적 권한이 있는 등급만                           |
| `/checkout`                  | 주문서 — 배송지 · 결제 수단 · 합계. 장바구니에서, 또는 견적서 전환(`?quote=`)으로               |
| `/checkout/pay/[id]`         | 카드 결제 창(사이트 셸 없이) — 일반 빌드는 토스페이먼츠 결제창, 검토 모드는 목 결제 창          |
| `/checkout/pay/[id]/success` | 결제창 성공에서 돌아온 쪽 — 금액 · 주문 번호를 대조한 뒤 승인                                   |
| `/checkout/pay/[id]/fail`    | 결제창 실패 · 취소에서 돌아온 쪽 — 사유를 보이고 주문은 결제 대기로 남습니다                    |
| `/orders/[id]/complete`      | 주문 완료 — 무통장은 계좌 · 금액 · 기한, 카드는 결과와 다시 결제                                |
| `/my`                        | 마이페이지 첫 화면 — 회사 · 등급 · 이용 권한 · 내 거래 수 · 최근 주문 · 바로가기                |
| `/my/orders`                 | 주문 내역 — 상태 거르기 · 기간 · 찾기 · 쪽 · 재주문                                             |
| `/my/orders/[id]`            | 주문 상세 — 확정 단가 · 결제 · 배송(송장) · 취소 · 반품 요청 · 재주문 · 상태 이력 · 인쇄용 보기 |
| `/my/payments`               | 결제 내역 — 주문마다 결제 수단 · 결제 상태 · 금액 · 시각                                        |
| `/my/shipping`               | 배송 현황 — 출고 준비 주문과 출고된 주문의 택배사 · 송장 · 조회 링크 · 반품 신청 기한           |
| `/my/quotes`                 | 견적 내역 — 상태 거르기 · 쪽                                                                    |
| `/my/quotes/[id]`            | 견적서 상세 — 품목 · 수량 · 견적 단가 · 지금 공급가 · 합계 · 유효기한 · 주문으로 전환 · 인쇄    |
| `/my/inquiries`              | 내 문의 — 답변 대기 · 답변 완료 · 쪽                                                            |
| `/my/inquiries/new`          | 문의하기 — 상품 · 주문을 붙여 남길 수 있습니다                                                  |
| `/my/inquiries/[id]`         | 내 문의 하나 — 내용 · 붙인 상품 · 주문 · 답변                                                   |
| `/my/account`                | 계정 정보 — 로그인 이메일 · 담당자 · 비밀번호 · 회사 정보                                       |
| `/my/tax-info`               | 세금계산서 정보                                                                                 |
| `/my/status`                 | 가입 상태 안내 — 승인 전 계정이 보는 화면                                                       |
| `/my/withdraw`               | 회원 탈퇴 — 지워지는 것 · 탈퇴할 수 없는 때 · 비밀번호 확인                                     |
| `/login`                     | 로그인 — 이메일 + 비밀번호 · 로그인 뒤 원래 가려던 곳으로                                       |
| `/signup`                    | 기업 회원가입 — 로그인 정보 · 사업자 정보 · 사업자등록증 · 담당자 · 약관 동의                   |
| `/password-reset`            | 비밀번호 재설정 — 이메일로 요청 · 메일 링크(`?token=`)로 새 비밀번호                            |
| `/notices`                   | 공지사항 목록 — 고정 공지가 먼저 · 쪽                                                           |
| `/notices/[id]`              | 공지 하나                                                                                       |
| `/faq`                       | 자주 묻는 질문 — 분류 링크 · 질문마다 펼침                                                      |
| `/support`                   | 고객센터 홈 — 문의하기 · FAQ 찾기 · 공지 · 연락처 안내                                          |
| `/terms`                     | 이용약관                                                                                        |
| `/privacy`                   | 개인정보 처리방침                                                                               |

</details>

## 스택

| 층            | 선택                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------- |
| 프레임워크    | Next.js 16(App Router · 정확한 판 고정) · React 19.2 · TypeScript                            |
| UI            | HeroUI v3(`@heroui/react` · `@heroui/styles` — Provider 없음) + react-aria · Tailwind CSS v4 |
| 글꼴          | Pretendard 동적 서브셋                                                                       |
| 계약          | OpenAPI 3.1 · `openapi-typescript` → `lib/api/schema.d.ts`                                   |
| 린트 · 서식   | ESLint 9 + `eslint-config-next` · Prettier                                                   |
| 브라우저 검사 | Playwright(크롬 · 파이어폭스 · 웹킷) · axe-core                                              |
| 오류 추적     | Sentry(DSN이 있고 검토 모드가 아닐 때만)                                                     |
| 런타임        | Node 24 · pnpm 11.24.0                                                                       |

설계 원칙:

- 데이터는 계약에서 생성한 API 클라이언트로만 가져옵니다 — 서버 화면은 `lib/api/server.ts`, 브라우저 명령은 `lib/api/client.ts`(POST + `Idempotency-Key` · 실패는 problem+json).
- Server Actions · Next 데이터 캐시를 쓰지 않습니다.
- 응답 머리글은 `next.config.ts` 한 곳, CSP 값은 `lib/csp.ts` 한 곳에 둡니다 — 문서 응답은 `proxy.ts`가 요청마다 nonce를 넣습니다.

## 실행

```bash
pnpm install
pnpm exec playwright install chromium firefox webkit   # 게이트 · 흐름 테스트용 브라우저
pnpm dev                                                # http://localhost:3000 — 검토 모드 켜짐
```

- **목 API(기본)** — `API_BACKEND_URL`이 비어 있으면 `app/api/**`의 목 Route Handler가 계약대로 답합니다. 백엔드 없이 모든 화면이 돕니다. 목 계정 비밀번호는 `test1234`입니다.
- **검토 모드** — 상태 스위치(`?state=`) · 검토 막대(계정 바꾸기 · 목 시계) · 목 리셋 · 테스트 로그인이 켜집니다. `pnpm dev`와 `pnpm build:review`(= `NEXT_PUBLIC_REVIEW=1 next build`)에서만 켜지고, 일반 `pnpm build`에서는 꺼집니다(`pnpm check:review-off`가 확인).
- **백엔드 붙이기** — `pnpm with-backend [--direct] [--no-review] [--keep-going] <pnpm 스크립트…>`. 백엔드 레포의 정해 둔 커밋을 이 레포 `.cache/backend/`에 풀어 설치 · 마이그레이션 · 시드한 뒤 띄우고, 스크립트마다 테스트 약속을 리셋하며 차례로 돌립니다. 끝에 목에 닿은 호출이 0건인지 봅니다.
  - 백엔드 레포 위치: 기본은 형제 폴더 `../b2b-order-backend` — `BACKEND_REPO`로 바꿉니다. 띄울 커밋 `BACKEND_COMMIT` · 풀 폴더 `BACKEND_DIR` · DB `BACKEND_DATABASE_URL`(기본 `127.0.0.1:54331`의 PostgreSQL — Docker로 띄워 둡니다) · 포트 `BACKEND_PORT`(기본 18181).
  - Next 경유(기본)는 `API_BACKEND_URL`로, `--direct`는 판정 표를 백엔드에 바로(`FLOW_BASE`) 보냅니다. 공유 비밀 `INTERNAL_SECRET`은 실행마다 무작위로 만듭니다.
  - 예: `pnpm with-backend check:flow-line` · 백엔드 벌 게이트 전체는 `pnpm gate:backend`.
- **데모 빌드** — `NEXT_PUBLIC_DEMO=1 pnpm build`면 데모 띠 · 체험 계정 안내 · noindex · 가상 회사 값이 켜집니다. 환경 변수 목록은 [docs/데모-배포.md](docs/데모-배포.md)에 있습니다.

## 검증

판정은 명령의 종료 코드로 합니다(0이 아니면 실패). 게이트는 빈 포트를 스스로 골라 서버를 띄우고 끕니다.

### CI가 푸시마다 돌리는 것

`.github/workflows/gate.yml`이 push · PR · 매주 월요일 09:00(한국 시간)에 아래 단계를 차례로 돌립니다.

| 단계                  | 보는 것                                                                                              |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| `pnpm gate:fast`      | 타입 검사(`next typegen` 뒤 `tsc`) · 린트(경고도 실패) · 서식                                        |
| `pnpm check:residue`  | 견본 · 옛 UI 잔재                                                                                    |
| `pnpm check:terms`    | 화면 용어(옛 용어 재유입)                                                                            |
| `pnpm check:audit`    | 운영 의존성 취약점                                                                                   |
| `pnpm check:contract` | 생성 타입이 계약과 같은지                                                                            |
| `pnpm check:lock`     | 판정 표 잠금 — 계약 버전 · 판정 표 파일 해시 · 마지막 변경 번호                                      |
| `pnpm check:routes`   | 주소 대조 — `app/api` Route Handler ↔ 계약 연산 양방향                                               |
| `pnpm check:fixtures` | 목 데이터 점검                                                                                       |
| `pnpm build`          | 일반 빌드                                                                                            |
| `pnpm check:headers`  | 보안 응답 머리글 · HSTS · noindex — 이 단계만 브라우저(헤드리스 크롬 셸)를 설치해 문서 응답을 엽니다 |

실행 결과는 이 레포의 Actions 탭에 있습니다.

### 로컬 게이트에서만 도는 것

아래 항목은 CI에 없습니다. `pnpm gate`로 직접 돌립니다.

- **브라우저 검사** — 레이아웃(`check:layout` — 320 · 360 · 768 · 1280px) · 파이어폭스 · 웹킷 좁은 폭 가로 넘침(`check:layout-engines`) · 접근성(`check:a11y` — axe WCAG 2.2 AA) · 상태 캡처(`capture`) · 토큰 대비(`check:tokens`)
- **흐름 테스트** — API 판정 표(`check:flow-table`)와 화면 흐름을 크롬 · 파이어폭스 · 웹킷에서(`check:flow-{chromium,firefox,webkit}-{1,2}`)
- **빌드에 붙여 보는 것** — 검토 빌드(`build:review`) · 일반 빌드에서 검토 모드가 꺼졌는지(`check:review-off`) · 같은 출처 연결(`check:proxy`) · 오류 추적 이벤트(`check:sentry`) · 게이트 서버 정리(`check:server`)
- **브라우저 없이 돌지만 CI에는 없는 것** — 문구(`check:copy`) · 계약 사본이 백엔드 원본과 바이트까지 같은지(`check:contract-copy` — 원본 레포가 없는 기계에서는 건너뜀)
- **백엔드에 붙인 게이트** — `pnpm gate:backend`. 백엔드 레포와 Docker DB가 필요합니다.

<details>
<summary>검사 명령 전체</summary>

| 명령                                                             | 하는 일                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm gate:fast`                                                 | 타입 검사(`next typegen` 뒤 `tsc`) · 린트(경고도 실패) · 서식 — 커밋 전에                                                                                                                                                                                                    |
| `pnpm gate`                                                      | 전부(목 벌): gate:fast → 잔재 · 화면 용어 · 문구 · 운영 의존성 → 계약 · 잠금 · 계약 사본 · 주소 대조 · 목 데이터 → 검토 빌드 → 레이아웃 · 엔진 셋 좁은 폭 · 접근성 · 판정 표 · 흐름(엔진 셋) · 캡처 · Sentry → 일반 빌드 → 토큰 · 스위치 꺼짐 · 응답 머리글 · 같은 출처 연결 |
| `pnpm gate:backend`                                              | 백엔드 벌 게이트 — 잠금 · 사본 → 판정 표 백엔드 직접 → 검토 빌드 · Next 경유 검사들 → 일반 빌드 · 검토 모드를 끈 백엔드로 토큰 · 스위치 꺼짐 · 응답 머리글. 백엔드 레포와 Docker DB 필요                                                                                     |
| `pnpm check:contract` · `contract:types`                         | 생성 타입이 계약과 같은지 · 계약에서 타입 다시 만들기                                                                                                                                                                                                                        |
| `pnpm check:lock` · `lock:update`                                | 판정 표 잠금 — 계약 버전 · 판정 표 파일 해시 · [CHANGELOG.md](CHANGELOG.md)의 마지막 변경 번호가 `contract/lock.json`과 같은지 / 잠금 다시 쓰기(계약 변경 절차에서만)                                                                                                        |
| `pnpm check:contract-copy`                                       | 계약 사본이 백엔드 원본과 바이트까지 같은지(원본 레포가 없는 기계에서는 건너뜀)                                                                                                                                                                                              |
| `pnpm check:routes`                                              | 주소 대조 — `app/api` Route Handler ↔ 계약 연산 양방향                                                                                                                                                                                                                       |
| `pnpm check:fixtures` · `fixtures:build`                         | 목 데이터 점검(생성기와 같은지 · 무결성 · 계약 값 · 가격 규칙) · 목 데이터 만들기                                                                                                                                                                                            |
| `pnpm check:flow`                                                | API 판정 표(응답 ↔ 계약 대조 · 같은 키 다시 보내기) + 명령 흐름 + 화면 흐름(`scripts/flow/*.mjs`) — 게이트는 `check:flow-table`과 `check:flow-{chromium,firefox,webkit}-{1,2}`로 나눠 돕니다                                                                                 |
| `pnpm check:layout` · `check:layout-engines`                     | 레이아웃(320 · 360 · 768 · 1280px) · 파이어폭스 · 웹킷 좁은 폭 가로 넘침                                                                                                                                                                                                     |
| `pnpm check:a11y`                                                | 접근성(axe WCAG 2.2 AA — 경로 × 폭 × 라이트 · 다크)                                                                                                                                                                                                                          |
| `pnpm check:tokens`                                              | 토큰 대비(라이트 · 다크) · 다크 블록이 라이트 색을 모두 다시 정했는지                                                                                                                                                                                                        |
| `pnpm check:review-off`                                          | 일반 빌드에서 검토 모드 · 테스트 약속(`x-test-only`마다 404)이 꺼졌는지                                                                                                                                                                                                      |
| `pnpm check:headers` · `check:proxy`                             | 보안 응답 머리글 · HSTS · noindex / 같은 출처 연결이 백엔드 주소를 드러내지 않고 요청 · 응답을 그대로 넘기는지                                                                                                                                                               |
| `pnpm check:residue` · `check:terms` · `check:copy`              | 견본 · 옛 UI 잔재 · 화면 용어(옛 용어 재유입) · 문구(합니다체 · 화면 글은 `lib/copy/ko.ts` 한 곳)                                                                                                                                                                            |
| `pnpm check:audit` · `check:server` · `check:sentry`             | 운영 의존성 취약점 · 게이트 서버 정리 · 오류 추적 이벤트(개인 정보 미포함)                                                                                                                                                                                                   |
| `pnpm capture`                                                   | 상태 캡처(프리셋 × 화면 × 폭 × 상태 × 모드)                                                                                                                                                                                                                                  |
| `pnpm check:demo`                                                | 데모 빌드 점검(데모 띠 · noindex · 체험 안내) — 게이트 밖                                                                                                                                                                                                                    |
| `pnpm check:toss` · `check:toss-window` · `check:postcode-popup` | 토스 결제창 · 카카오 우편번호 팝업 실제 열림 — 게이트 밖(외부 서비스 · 네트워크)                                                                                                                                                                                             |

</details>

## 구조

<details>
<summary>폴더와 파일</summary>

| 경로                               | 내용                                                                                                                                                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/(site)/`                      | 사이트 화면 — 홈 · 상품(`products`) · 장바구니(`cart`) · 견적함(`quote-basket`) · 주문서(`checkout`) · 주문(`orders`) · 마이페이지(`my`) · 로그인 · 가입 · 비밀번호 재설정 · 공지 · FAQ · 고객센터 · 약관 · 개인정보 처리방침 |
| `app/checkout/pay/[id]/`           | 카드 결제 창(사이트 셸 없이) — 일반 빌드는 토스페이먼츠 결제창, 검토 모드는 목 결제 창                                                                                                                                        |
| `app/api/`                         | 목 API(Route Handler) — 계약대로 응답하고 실패는 problem+json. 테스트 약속(`x-test-only` — `/api/review/*`)은 검토 모드에서만 열리고 일반 빌드에서는 404                                                                      |
| `components/`                      | 화면별 부품(`home` · `product(s)` · `cart` · `checkout` · `quotes` · `orders` · `my` · `account` · `support` · `legal`) · 공통 부품(`kit` · `screen` · `command`) · 셸(`site` · `presets`) · 검토 막대(`review`)              |
| `lib/api/`                         | 생성 타입(`schema.d.ts`) · 서버 조회 · 브라우저 명령 · 세션 · 거절 문구(모든 코드 — `messages.ts`) · 백엔드 모드 스위치(`backend.ts`)                                                                                         |
| `lib/mock/`                        | 목 상태 · 시계 · 상품 · 장바구니 · 주문 · 결제 · 견적 · 계정 · 고객 지원 · 테스트 약속 · 목 데이터(`fixtures/build.mjs` → `data.json`) · 백엔드 모드에서 목 호출을 막는 guard(`guard.ts`)                                     |
| `lib/copy/ko.ts`                   | 화면 글 한 곳                                                                                                                                                                                                                 |
| `lib/presets/` · `app/presets.css` | 프리셋(테마 토큰 + 머리글 · 바닥글 변형) 대장                                                                                                                                                                                 |
| `lib/` (그 밖)                     | 사이트 값(`site.ts`) · CSP(`csp.ts` · `nonce.ts`) · 데모 모드(`demo.ts`) · 찾기(`search.ts`) · 테마(`theme.ts`) · Sentry(`sentry.ts`)                                                                                         |
| `proxy.ts`                         | 같은 출처 연결 — 백엔드 모드면 `/api` 요청을 공유 비밀 머리글과 함께 백엔드로 넘김 · 문서 응답에 CSP nonce                                                                                                                    |
| `contract/`                        | 계약 사본 `openapi.yaml` · 판정 표 잠금 `lock.json`                                                                                                                                                                           |
| `scripts/`                         | 게이트 · 캡처 · 백엔드 붙이기(`with-backend.mjs` · `lib/backend.mjs`) · 흐름 테스트(`flow/*.mjs`) · 판정 표(`check-flow.mjs` · `lib/flow-*.mjs`)                                                                              |
| `public/`                          | 아이콘 · 데모 자산(`demo/`) · 목 상품 사진(`mock-images/`)                                                                                                                                                                    |
| `docs/`                            | 레이아웃 근거 · 용어 점검 · 데모 배포 · ADR(`adr/`) · 화면 그림(`screenshots/`)                                                                                                                                               |
| `Dockerfile`                       | 배포 이미지(일반 빌드 · `standalone` 출력 · 비루트)                                                                                                                                                                           |
| `.github/workflows/gate.yml`       | CI — push · PR · 매주(브라우저 없이 도는 검사 + 헤드리스 크롬으로 여는 응답 머리글 검사)                                                                                                                                      |

</details>

## 핵심 결정

결정 기록(ADR)은 [docs/adr/](docs/adr/)에 있습니다.

1. 테스트용 연산(`x-test-only`)은 일반 빌드에서 404 — 검토 모드 분리
2. 멱등 응답은 `structuredClone`으로 저장 · 같은 키 다시 보내기를 게이트로 확인
3. 같은 출처 백엔드 연결은 rewrites 대신 Next Proxy로(공유 비밀 머리글)
4. 백엔드 모드에서 목 호출을 막는 guard
5. 흐름 테스트는 세 엔진(크롬 · 파이어폭스 · 웹킷)에서
6. CSP는 nonce + `strict-dynamic`

## 문서

| 문서                                           | 내용                                    |
| ---------------------------------------------- | --------------------------------------- |
| [docs/레이아웃-근거.md](docs/레이아웃-근거.md) | 레이아웃 · 프리셋을 고른 근거           |
| [docs/용어-점검.md](docs/용어-점검.md)         | 화면 용어 점검(`check:terms`의 근거)    |
| [docs/데모-배포.md](docs/데모-배포.md)         | 데모 배포 환경 변수 · 가상 회사 값 자리 |
| [CHANGELOG.md](CHANGELOG.md)                   | 계약 변경 기록(UW-01 ~)                 |

## 라이선스

MIT — [LICENSE](LICENSE).
