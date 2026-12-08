# 계약 변경 기록

이 파일은 사용자 웹(`b2b-order-web`)이 API 계약에 낸 변경 · 받은 변경의 기록이다.

- 계약 `contract/openapi.yaml`의 원본은 백엔드 레포 `b2b-order-backend`에 있다. 이 레포의 파일은 원본과 바이트까지 같은 사본이다(`pnpm check:contract-copy`). W3 고정(1.0.0) 전까지는 이 레포가 계약 초안을 썼고, W4b부터 원본이 백엔드 레포로 넘어갔다.
- **UW-NN** = 사용자 웹이 낸 계약 · 약속 변경 번호. **CC-NN** = 어드민 레포 `b2b-order-admin`이 쓰는 같은 꼴의 번호.
- `pnpm check:lock`이 이 파일의 마지막 변경 번호와 `contract/lock.json`의 `record`를 대조한다 — 기록 없이 잠금만(또는 잠금 없이 기록만) 바꿀 수 없다. 표 줄의 꼴(`| UW-NN |`로 시작)을 바꾸지 않는다.

## 계약 초안 시기 (v0.5 ~ v0.6)

어드민 레포 사본의 출발점은 계약 v0.4.0이다. 그 뒤 이 레포가 바꾼 것.

| # | 무엇 | 왜 | 영향 |
| --- | --- | --- | --- |
| UW-01 | v0.5 — `setQuoteBasketQuantity`(`POST /quote-basket/lines/{productId}/quantity` — MOQ · 주문 단위만 보고 재고는 보지 않는다 · 200 `QuoteBasket` · 409 `QuoteRejected`) | 견적함에서 수량을 바꿀 길이 없었다 | 어드민 — 사본만 맞춘다 |
| UW-02 | v0.6 — `QuoteLine.notice`(필수 · `QuoteLineNotice` none · stock_short · unavailable — 조회 때 계산 · 전환됨 · 기한 지남은 늘 none) · `canConvert` = 견적서 도착 · 유효기한 안 · 모든 품목 none · `getQuote` 설명 | 재고 없는 품목도 견적 요청이 되어(Q8) 견적서가 와도 주문에서 거절됐는데 거래처 화면에 표시가 없었다(W2 판정) | 스키마는 호환(`AdminQuoteLine`은 따로). 어드민 견적 쓰기 화면(M06)에 재고 모자람 표시를 제안 — 뒤에 CC-38로 받음(UW-10) |
| UW-03 | Q8 확정 — 견적 요청은 재고와 상관없이 받는다 · 판매 중지 · 공개되지 않은 상품만 거절(`LINE_UNAVAILABLE`) · 요청됨 화면의 재고 모자람은 중립 안내 | W2 판정 결정 | 어드민 견적 목록에 재고 없는 품목의 요청이 온다 |
| UW-04 | 목 데이터 최상위 `taxInfos`(한빛 세금계산서 정보 — U18) | 사용자 웹 세금계산서 화면 | 어드민 목 데이터(`admin-extra.json` `taxInfo`)와 값이 달라, 합칠 때 어드민 값으로 맞춤(아래 「합침」) |
| UW-05 | 견적 막힘 문의 — 견적서의 「담당자에게 문의하기」가 제목 「견적 (번호) — 주문할 수 없는 품목 N개」와 내용(품목 · SKU · 수량 · 이유 · 원하는 처리)을 미리 채운다. 견적을 문의에 붙이는 칸은 두지 않음(번호는 글에) | W2 판정 중 지적 | 어드민 문의 목록(M09)에 이 제목으로 온다 |
| UW-06 | 검토 도구 「견적서 보내기」(시험 약속 `testStaffOfferQuote`를 부르는 단추)의 값 — 공급가 95% · 유효 7일 | 어드민 웹 없이 견적 흐름을 끝까지 밀어 보려고(W2 F8) | 어드민 CC-08(견적 유효 기본 30일)과 달라 합칠 때 설정값을 따르게 고침(아래 CC-08) |
| — | 장갑 묶음 단위 「묶음」 → 「봉」(gl-0801 · gl-0802) | 「1묶음 10묶음」처럼 읽혔다 | 어드민 사본 목 데이터에 이미 같다 |

## 합침 — 어드민 CC-01 ~ CC-37을 원본에 (v0.7.0)

- 방법: 3자 병합(`git merge-file` — 공통 출발점 v0.4.0 · 이 레포 v0.6.0 · 어드민 사본) → 충돌 0 → v0.7.0. 어드민 사본에 없던 UW-01 · UW-02는 그대로 남았다.
- 어드민 연산(`/admin/*`)은 이 레포의 목이 갖추지 않는다 — 주소 대조(`check:routes` · `check:flow` 끝)는 어드민 몫을 따로 센다(`scripts/lib/contract-ops.mjs`).
- 어드민 사본은 이 원본을 그대로 받는다.

| 어드민 # | 처리 | 이 레포에서 바뀐 곳 |
| --- | --- | --- |
| CC-08 | 목 데이터 `settings.quoteValidDays: 30` · 검토 도구 「견적서 보내기」 유효기한도 이 값(UW-06 — 7일 → 30일) | `lib/mock/fixtures/build.mjs` · `components/review/staff-plans.ts` |
| CC-10 | `OrderStatus` 설명 바로잡기 · 시험 약속 `TestAdvance.to`에 `paid` · `awaiting_payment`(어드민 `updateOrderStatus`와 같은 되돌리기 규칙 — 입금 기한이 지났으면 409) · 거래처 주문 상세 이력에서 앞 단계로 간 줄에 「담당자가 되돌림」 · 판정 표 6줄 | 계약 · `lib/mock/staff.ts` · `app/(site)/my/orders/[id]/page.tsx` · `scripts/lib/flow-commerce.mjs` · `scripts/flow/staff.mjs` |
| CC-12 | 판정 표 줄은 시험 약속 그대로 — 어드민 연산은 어드민 판정 표가 본다 | 없음 |
| CC-13 · UW-04 | 목 데이터 최상위 `signups`(계정마다 신청 때 · 사업자등록증 파일 · 지난 반려 사유) — 가입 · 다시 신청이 이 칸을 채운다. 한빛 세금계산서 목 값은 어드민 값(업태 「도매 및 소매업」 · 종목 「포장재 · 산업용 소모품」 · `tax@hanbit.example.com`)으로 | `lib/mock/fixtures/build.mjs` · `lib/mock/store.ts` · `lib/mock/account.ts` |
| CC-28 | 사용자 웹 `Inquiry`에도 `answerEditedAt`(필수 · nullable) — 거래처 문의 상세에 「답변을 고쳤어요 · 날짜」 · 목 데이터 iq-02에 고친 때 | 계약 · `lib/mock/*` · `app/(site)/my/inquiries/[id]/page.tsx` |
| CC-31 | `listBanners`는 노출한 것만 · 정한 순서(응답에 `visible` 없음) · 목 데이터에 숨긴 배너 bn-4 — 판정 표가 거르기를 잰다 | 계약 설명 · `lib/mock/service.ts` · 목 데이터 · `scripts/check-flow.mjs` |
| CC-34 | 확인만 — 주문은 입금 기한을 주문할 때 저장한다(운영 설정을 바꿔도 이미 낸 주문은 그대로) | 없음 |
| CC-36 | 사용자 웹 `ProductSummary.name`에도 `maxLength: 100` · 목 데이터 점검이 100자를 넘는 품명을 막는다 | 계약 · `scripts/check-fixtures.mjs` |

## W3 검토 (v0.8.0)

W3 검토가 찾은 계약 지적의 처리. W3 안의 변경은 v0.8.0 한 판에 모으고, 고정 때 1.0.0으로 올렸다.

| # | 무엇 | 왜 | 영향 |
| --- | --- | --- | --- |
| UW-07 | 사용자 웹 · 시험 약속 연산 27개에 목이 실제로 내는 응답을 적음 — 403 `NotApproved`(승인 전 계정) · 422 `IdempotencyKeyReused`(키를 받는 명령) · 400 `BadRequest`(쪽 · 기간 · 본문 검사) · 404(`placeOrder` — 견적이 없거나 남의 견적) · `changePassword` 401 본문 | 판정 표에 응답 ↔ 계약 대조를 넣자 7건이 빨강, 목 코드의 정적 대조에서 나머지(W3-01) | 사용자 웹 연산의 응답 목록만 늘었다 |
| UW-08 | 입금 기한 작업의 시점 — `testRunExpireJob` 설명에 「백엔드는 5분마다 돈다 · 기한 뒤 다음 실행까지는 카드 결제 시작 409 · 주문은 아직 입금 대기로 보임」 · `OrderStatus` auto_canceled 설명 | 「입금 기한 초과 주문 자동 취소」(R26)의 반영 시점이 계약에 없어 하루 한 번으로 만들어도 위반이 아니었다(W3-08 · 5분은 권고값) | 어드민 결제 목록이 그 틈에 「입금 대기」로 보인다 — 「기한 지남 · 곧 자동 취소」 문구를 권고 |
| UW-09 | 어드민 `adminApplyProductUpload`에 422 `IdempotencyKeyReused` | 어드민 목이 같은 키 · 다른 token에 이미 422를 냈다(W3-09 정적 대조) | 없음 — 계약을 실제 동작에 맞춤 |
| UW-10 | 어드민 CC-38 합침 — `AdminQuoteLine.stockQty`(필수 · 지금 재고 묶음) · 3자 병합 충돌 0 | UW-02 제안을 어드민이 받음 — W3는 두 레포의 계약을 한 번에 고정한다 | 어드민은 고정본 1.0.0에서 CC-38을 받는다 |
| UW-11 | **고정 1.0.0** — 버전 · `info.description`에 고정 표시(원본은 W4b부터 백엔드 · 바꾸는 절차) · 남은 `x-planned` 표시 넷 지움 | W3 고정(W3-13) | 어드민 · 백엔드가 고정본을 그대로 받는다 |

## 고정 — 1.0.0

- 연산 123: 사용자 웹 46 · 시험 약속 11(`x-test-only`) · 어드민 64 · 어드민 시험 약속 2 · 자리만 둔 연산(`x-planned`) 0.
- **판정 표 잠금** `contract/lock.json` — 계약 버전 + 판정 표 파일(`contract/openapi.yaml` · `scripts/check-flow.mjs` · `scripts/lib/flow-commerce.mjs` · `scripts/lib/flow-account.mjs` · `scripts/lib/flow-quotes.mjs` · `scripts/lib/contract-check.mjs`)의 sha256 + 이 파일의 마지막 변경 번호. `pnpm check:lock`(`pnpm gate` · CI)이 하나라도 다르면 실패한다.
- 갱신은 계약 변경 절차에서만: 버전 올림 → 이 파일에 UW 줄 → 생성 타입 · 목 데이터 · 판정 표 → `pnpm lock:update` → 한 커밋에.
- 원본의 자리: W4b부터 백엔드 레포. 이 레포 · 어드민 레포는 원본을 바이트 그대로 받는다. 화면이 새 연산을 먼저 요구하면 이 레포가 초안(`contract/draft.json` 표시)을 쓰고, 원본이 같은 바이트를 받으면 표시를 지운다.

## 고정 뒤 변경

| # | 무엇 | 왜 | 영향 |
| --- | --- | --- | --- |
| UW-12 | **1.1.0** — 어드민 CC-39 받음: `adminUpdateAccount`(`PATCH /admin/accounts/{id}` — 회사 칸 넷(상호 · 대표자 · 주소 · 회사 전화)을 보낸 칸만 + 사유 필수) · `AccountCompanyPatch` · `AuditAction` `account.update`. 1.0.0에서 더하기만 | W3 지적 AD-01 「거래처 회사 정보 고치기」(어드민 범위 늘림) | 사용자 웹 화면 · 목 · 판정 표 변경 없음(거래처 회사 칸은 읽기만 · 담당자 칸은 `updateProfile` 그대로) |
| UW-13 | **계약 그대로(1.1.0)** — 판정 표 실행기 `scripts/check-flow.mjs`만: 백엔드 직접(`FLOW_BASE`)이면 화면 절을 건너뛰고, 게이트가 부르지 않은 연산을 실패 대신 끝 줄에 센다(화면만 부르는 `login` · `uploadFile` · `removeQuoteBasketLine`은 Next 경유에서 덮음). 계약에 없는 요청은 그대로 막는다 · 잠금 갱신(실행기 해시만) | 백엔드 주소에는 화면이 없어 실행기가 화면 절에서 빨강이 됐다(W5). 백엔드 직접 · 목 모두 초록, 계약에 없는 요청을 주입하면 빨강임을 확인 | 없음 — 계약 본문 그대로 |
| UW-14 | **1.2.0** — 시험 약속 시계 읽기 `testGetClock`(`GET /review/clock` · `x-test-only` · 200 `TestClockState { now, shiftDays }` — shiftDays = (시계 − 실제 시각) ÷ 하루 반올림). 이 레포: 목 Route Handler · 검토 막대 시계(백엔드 모드는 이 연산) · 판정 표 두 줄(5일 옮긴 뒤 5 · 되돌린 뒤 0) | 백엔드 모드 검토 막대가 옮긴 시계를 보지 못하고 「시계 되돌리기」가 숨었다(W5) | 이 레포 초안을 백엔드 원본 · 어드민 사본이 같은 바이트로 받음 · 검토 모드에서만 열린다 |
| UW-15 | **1.3.0** — 어드민 CC-40을 원본이 받음: `adminAcceptInvite` · `adminResendInvite` · 시험 약속 `adminTestListMails` · `updateOrderStatus` · `AdminOrderRejected`에 409 `PG_CANCEL_FAILED` · 502 `PG_UNAVAILABLE` · `refunded` 설명(카드는 PG 전액 취소) · `AuditAction` `admin.accept` · 이 레포 시험 약속 `testStaffAdvanceOrder`에 409 설명 · 502 응답 | W6 판정 H-1 · H-2 · H-5 | 사용자 웹 연산 · 판정 표 줄 그대로(목은 PG를 부르지 않는다) · 잠금은 계약 해시 · 버전 · 기록 번호만 |
| UW-16 | **1.4.0** — 상품 사진: `ProductImage`(`key` 불변 · `i_` + base32 26자 · `small` 긴 변 400 · `large` 긴 변 1200 — 서버가 만든 절대 주소, 프론트는 키로 주소를 조립하지 않음) · `ProductSummary.image`(필수 · null 가능 — 장바구니 · 견적함 줄이 따라옴) · `ProductDetail.images`(0 ~ 5 · 순서대로) · 어드민 `adminUploadProductImage`(multipart JPEG · 선택 칸 `replace` · `small` · `large` 각 4MB 이하) · `adminArrangeProductImages` · `ProductImageRejected`(`IMAGE_INVALID` · `IMAGE_LIMIT` · `IMAGES_CHANGED` · `STORAGE_UNAVAILABLE`) · 시험 약속 `adminTestRunImageSweep`. 이 레포: 목 데이터 견본 사진 · 판정 표 「상품 사진」 열 줄(0 · 1 · 여러 · 5장 · 순서 · 대표 · 판매 중지 · 목록 · 장바구니 · 견적함 줄 · 받은 주소에서 JPEG) | 범위 추가 결정 — 상품 사진(상품당 최대 5장) | 이 레포 초안 → 어드민 사본 → W2 판정 → 백엔드 원본이 같은 바이트로 받음. 사진 올리기 · 정렬은 어드민 몫 |
| UW-17 | **1.5.0** — 대표 사진을 순서와 따로: `AdminProductDetail.cover` · `AdminProductImages.cover`(필수 · 키 또는 null) · `ProductImageArrangement.cover` · `baseCover`(불러온 대표가 지금 대표와 다르면 409 `IMAGES_CHANGED` · 목록 밖 키면 422). 사용자 웹은 모양 그대로 설명만(`ProductSummary.image` = 대표 — 순서의 첫째가 아닐 수 있다). 이 레포: 목 데이터 `products[].cover` · 판정 표(대표가 첫째가 아닌 상품) | 대표 사진이 꼭 첫째일 까닭이 없다는 결정 — 「대표로」가 순서를 바꾸지 않고 상세는 대표에서 시작 | 어드민 사본 · 백엔드 원본(대표 칸 마이그레이션 · 시드가 목 데이터 cover를 읽음)이 같은 바이트 |
| UW-18 | **1.6.0** — 원본을 바이트 그대로 받음 · 설명 줄 셋만(`uploadFile` 「JPG · PNG · 10MB까지 — 형식은 파일 내용으로 판정, 아니면 409 `FILE_INVALID`」 · 어드민 사업자등록증 파일 요약). 이 레포: 거절 문구에서 PDF 뺌 · 가입 · 다시 신청 파일 칸 JPG · PNG · 목이 형식을 앞머리로 판정(JPEG `FF D8 FF` · PNG 8바이트 서명 — 적어 보낸 형식은 믿지 않음) · 판정 표(PDF 409 · 「image/png라고 적은 PDF」 409 · 「형식을 적지 않은 PNG」 201) | 사업자등록증은 이미지만 받기로 결정(PDF는 안에 코드를 담을 수 있다) | 1.6.0 전에 올린 PDF는 그대로 열린다 · 어드민은 원본을 그대로 받는다 |
| UW-19 | **1.7.0** — W7 검증 결함: 처리 못한 서버 오류 `ServerError`(500 problem+json · `INTERNAL`) · `PlaceOrderRequest.expectedLines`(필수 — 화면이 본 줄 · `ExpectedLine` productId · quantity 1 ~ 1억 · packPrice) · `OrderRejectionCode`에 `LINES_CHANGED` · 합계 상한 400 · `cancelOrder` 409 설명 · `StockLevel` out = 재고 < MOQ · `LineInput.quantity` 상한 1억. 이 레포: 문구 원본 `lib/api/messages.ts`(`INTERNAL` · `LINES_CHANGED` · `PRICE_CHANGED` · `NOT_CANCELABLE` 중립 글 · `quoteOrder` 묶음) · 목(줄 대조 · 합계 상한 · 재고 < MOQ면 out) · 주문서가 본 줄을 보냄 · 판정 표 새 줄 아홉 | W7 결함 D13 · B02 · B03 · B15 · G60-a — 주문서가 본 줄과 서버 장바구니가 다르면 막아야 했다 | **하위 호환 아님**(`expectedLines` 필수 — 백엔드 · 웹을 함께 배포) · 이 레포 초안을 백엔드 원본이 받음 · 어드민은 CC-45로 사본 |
| UW-20 | **1.8.0** — 원본을 받음(어드민 CC-46 초안이 원본이 됨). 사용자 웹에 닿는 것: 견적에서 온 주문은 견적 수량 그대로(MOQ · 주문 단위를 다시 보지 않음) · 환불 계좌 가림(`RefundAccount` — 거래처 응답은 늘 끝 4자리 · `masked`) · `Claim.requestedBy`(필수 — dealer · staff) · 주문 상태 전이 설명. 이 레포: 목(저장은 전체 번호 · 응답은 가림 · 환불 완료면 저장 번호도 가림) · 판정 표(계좌 `***-******-*3333` · masked · requestedBy · 「견적 뒤 MOQ가 올라도 견적 수량 그대로 201」로 뒤집음) | W7 결함 · 결정 B05 · B06 · B09 · Q09 · R10 · R17 | 어드민 연산(`adminCancelOrder` · `adminConfirmCardPayment` · `PRICING_CHANGED` 등)은 어드민 몫 · 화면 표시(「담당자 취소」 · 계좌 끝 4자리 안내)는 뒤따름 |
| UW-21 | **1.9.0** — 비밀번호 다시 확인 `getReauth`(`GET /me/reauth`) · `reauthenticate`(POST — 맞으면 이 세션에 10분 · 틀린 셈은 로그인과 같음) · `updateProfile` · `changePassword`에 403 `REAUTH_REQUIRED`(차례 401 → 403 → 400) · `changePassword` 본문 `{ next }`만 · `cancelOrder` 502 `PG_UNAVAILABLE`(카드 입금 대기 · 기억하지 않음) · 시험 약속 `testSetPg`(`POST /review/pg`). 이 레포: 문구 원본 · 목(세션별 최근 확인 — 로그아웃 · 재설정 · 탈퇴가 지움 · PG 끊김 상태) · 라우트 `app/api/me/reauth` · `app/api/review/pg` · 판정 표 · 같은 키 다시 보내기 대조에서 첫 응답이 5xx인 요청은 뺌(서버가 기억하지 않는 답) | 손 시험에서 나온 판단 — 비밀번호 · 담당자 변경 전에 비밀번호를 다시 확인해야 했고, PG 장애 때 바로 취소의 응답이 계약에 없었다 | **하위 호환 아님**(옛 웹의 비밀번호 · 담당자 변경이 늘 403) · 이 레포 초안을 백엔드 원본이 받음 · 어드민은 CC-47로 사본 |
| UW-22 | **1.10.0** — 원본을 받음(연산 154 · 새 연산 19). 사용자 웹에 닿는 것: 정지 계정(`AccountStatus` suspended · 403 `ACCOUNT_SUSPENDED` · 로그인 `ACCOUNT_WITHDRAWN` — 비밀번호가 맞을 때만) · `cancelSignup`(409 `NOT_PENDING`) · `updateCompany`(다시 확인) · `Company.zip` · 가입 우편번호 필수 · `Me.appliedAt` · `withdrawClaim`(409 `CLAIM_CLOSED`) · `updateRefundAccount`(409 `REFUND_ACCOUNT_LOCKED`) · `withdrawQuote`(409 `QUOTE_CLOSED`) · 견적 rejected · withdrawn · reply · rejectReason · revision · offeredAt · previousTotal · 주문 약관 동의 필수(409 `AGREEMENT_REQUIRED`) · `listOrders` q · Payment 환불 칸 · receiptUrl · `lastClaim` · 이력 `event` · CartLineNotice qty_rule · `Settings.banks` · 「고른 거래처만」 상품. 이 레포: 사본 · 생성 타입 · 문구 원본 · 상태 이름표 · 목 · 판정 표 · 화면 | W8 결정 — 추가 기능 · 개선 사항을 모두 넣는다 | **하위 호환 아님**(가입 우편번호 · 주문 약관 동의 · 새 필수 칸) · 백엔드는 문구 사본을 이 레포에서 받음 · 어드민은 백엔드 뒤 사본 |
| UW-23 | **1.11.0**(하위 호환) — 같은 품목으로 다시 요청 `requoteQuote`(`POST /quotes/{id}/requote` — 거절 · 거둠 · 기한 지남 견적에 한 번 · 한 줄이라도 걸리면 통째로 409 · 이미 다시 요청했으면 409 `NOT_REQUOTABLE` + `nextQuoteId`) · `QuoteDetail.canRequote` · `previousQuote` · `nextQuote`(`QuoteRef`) · 견적서 판 기록 `QuoteDetail.offers`(`QuoteOfferRecord` — 최근 판부터) · `OrderSummary.quoteId` · `listProducts` `field`(`ProductSearchField` — all · name · sku · spec). 이 레포: 문구 원본(`QUOTE.NOT_REQUOTABLE` · `requote` 묶음) · 목(판은 백엔드 시드와 같은 셈) · 라우트 `app/api/quotes/[id]/requote` · 판정 표(다시 요청 열넷 · 판 기록 셋 · 검색 칸 셋) | 백엔드 레포 변경안의 권고안 채택 | 백엔드는 문구 사본(`requote` 묶음)을 이 레포에서 받음 · 어드민 연산(내려받기 다시 확인 · 등록증 교체 · 거래처 검색 칸)은 어드민 몫 |
| UW-24 | **1.12.0**(하위 호환) — 견적함 줄 알림 `QuoteBasket.lines[].notice`(`QuoteBasketLineNotice` none · unavailable · qty_rule · stock_short — 장바구니와 같은 차례 · price_changed 없음) · 견적 줄 품목 글(sku · name · spec · pack)과 `firstLineName`은 요청 때 사본 · 찾기 `q` 한글 자모 비교 | 견적함에서도 막힐 품목을 미리 보이고, 요청 뒤 상품이 바뀌어도 견적 줄 글은 그대로 두려고 | 판정 표 견적함 알림 다섯 줄 · 요청 뒤 품명 바꾸기는 시험 약속이 없어 판정 표 밖(목은 사본을 갖는다) |
| UW-25 | **1.13.0**(하위 호환) — 어드민 연산만(`AccountPriceFilter` visible · discontinued · unoffered · `AccountPriceRow.blockedBy` · 상품 내려받기 이름에 검색어) | 백엔드 레포 변경안 | 사용자 웹 화면 · 목 · 판정 표 변경 없음(생성 타입만) |
| UW-26 | **1.14.0**(하위 호환) — 데모 전환: 사업자등록증 올리기 10MB → 4MB · 데모 체험 계정 막기 403 `DEMO_LOCKED`(공통 코드 — 문구 원본 `lib/api/messages.ts` · 목은 내지 않음) · 상품 사진 각 2MB(어드민 몫) | 데모 배포(Vercel 무료 플랜)에 맞춰 업로드 상한을 줄임 | 판정 표 `flow-account` 「4MB 넘으면 409」 · 「딱 4MB → 201」 |
