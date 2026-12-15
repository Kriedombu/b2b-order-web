// 기능 게이트의 API 판정 표 — 장바구니 · 주문 · 결제 · 취소 · 반품 · 견적 · 고객 지원 · 시험 약속(W1 단위 2). check-flow.mjs가 단위 1 표 뒤에 잇는다
// 줄 모양은 check-flow와 같다: [이름, 요청, 기대] — 기대 { status, code?, see?, covers? }. covers는 그 줄이 덮는 거절 코드(200 응답의 rejected 등)
// 위에서 아래로 상태가 이어진다(앞 줄이 만든 주문 · 견적을 뒤 줄이 쓴다 — ctx). 목 데이터(lib/mock/fixtures/build.mjs)의 이야기를 쓴다:
//   한빛(A 등급) 장바구니 넷(그대로 · 가격 바뀜 · 재고 모자람 · 판매 중지) · or-01 입금 대기 · or-02 기한 지남 · or-03 카드 실패 · or-04 결제 완료 ·
//   or-05 출고 준비(카드) · or-06 출고(반품 기한 안) · or-07 출고(기한 지남) · or-11 반품 요청 · or-14 반품 불가 품목 ·
//   qt-01 요청됨 · qt-02 도착 · qt-03 전환됨 · qt-04 기한 지남 · qt-05 품목 판매 중지 / 다온(C 등급 — 무통장만 · 견적 없음 · 장바구니 비었음)
import { AGREED } from "./agreements.mjs"

const H = "acc-hanbit"
const D = "acc-dawon"
const PENDING = "acc-saebom"
const REJECTED = "acc-mirae"
const SHIP = {
  receiver: "김하나",
  phone: "010-0000-0001",
  zip: "10010",
  address: "경기도 김포시 견본로 12",
  detail: null,
}
const REFUND = {
  bank: "국민은행",
  number: "111-222222-33333",
  holder: "한빛물산",
}
const DAY = 86_400_000
const KST = 9 * 3_600_000
const kstDay = (iso) => Math.floor((Date.parse(iso) + KST) / DAY)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** api(user, method, url, body, key, raw) — check-flow의 요청 함수 */
export function commerceRows(api) {
  const ctx = {}
  const cart = async (u) => (await api(u, "GET", "/api/cart")).body
  const order = async (u, id) => (await api(u, "GET", `/api/orders/${id}`)).body
  const lineOf = (c, pid) => c.lines.find((l) => l.product.id === pid)
  // 화면이 본 줄(계약 1.7.0 expectedLines — B02 · B03): 줄이 따로 주지 않으면 그때 장바구니 · 견적서로 채운다(1.6.0 줄들의 뜻 그대로).
  //   본문에 expectedLines 키가 있으면(undefined 포함 — 빠짐 시험) 그대로 보낸다
  const seenLines = async (u, source) => {
    if (source?.kind === "quote") {
      const r = await api(u, "GET", `/api/quotes/${source.quoteId}`)
      return r.status === 200
        ? r.body.lines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            packPrice: l.quotedPackPrice ?? 0,
          }))
        : []
    }
    const r = await api(u, "GET", "/api/cart")
    return r.status === 200
      ? r.body.lines.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          packPrice: l.product.price?.packPrice ?? 0,
        }))
      : []
  }
  const place = async (u, body, key) =>
    api(
      u,
      "POST",
      "/api/orders",
      {
        shipping: SHIP,
        payMethod: "transfer",
        // 약관 동의(계약 1.10.0 R07 — 필수). 줄이 agreements 키를 주면(undefined 포함 — 빠짐 시험) 그것으로
        agreements: AGREED,
        ...("expectedLines" in body
          ? {}
          : { expectedLines: await seenLines(u, body.source) }),
        ...body,
      },
      key
    )
  const placeCart = async (u, payMethod = "transfer", key) =>
    place(
      u,
      {
        source: { kind: "cart" },
        payMethod,
        expectedTotal: (await cart(u)).totals.total,
      },
      key
    )
  const add = (u, lines, key) =>
    api(u, "POST", "/api/cart/lines", { lines }, key)
  const staff = (path, body) => api(null, "POST", `/api/review/${path}`, body)
  const act = (u, id, what, body) =>
    api(u, "POST", `/api/orders/${id}/${what}`, body)
  const codes = (b) =>
    b.rejected.map((r) => `${r.productId}:${r.code}`).join(",")
  const check = (ok, why) => (ok ? true : why)

  return [
    // ── 장바구니(A6 · A7 · A21 · A30) ──
    [
      "손님 장바구니 → 401",
      () => api("guest", "GET", "/api/cart"),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "승인 대기 장바구니 → 403(A2)",
      () => api(PENDING, "GET", "/api/cart"),
      { status: 403, code: "ACCOUNT_NOT_APPROVED" },
    ],
    [
      "한빛 장바구니 — 줄 알림 넷 · 주문 불가 · 합계는 판매 중지 줄 빼고 · 부가세 끝수 버림(256,225 → 25,622)",
      () => api(H, "GET", "/api/cart"),
      {
        status: 200,
        see: (b) => {
          const n = Object.fromEntries(
            b.lines.map((l) => [l.product.id, l.notice])
          )
          return check(
            same(n, {
              "bx-0103": "none",
              "cs-0402": "price_changed",
              "ml-0310": "stock_short",
              "tp-0299": "unavailable",
            }) &&
              b.orderable === false &&
              b.totals.subtotal === 256225 &&
              b.totals.vat === 25622 &&
              b.totals.total === 281847,
            `${JSON.stringify(n)} · orderable ${b.orderable} · ${JSON.stringify(b.totals)}`
          )
        },
      },
    ],
    [
      "여러 줄 담기 — 담긴 줄 + 거절 줄 다섯(열리지 않음 · 판매 중지 · MOQ 미만 · 단위 배수 아님 · 재고)",
      () =>
        add(H, [
          { productId: "cs-0401", quantity: 10 },
          { productId: "gl-0810", quantity: 1 },
          { productId: "tp-0299", quantity: 1 },
          { productId: "bx-0210", quantity: 3 },
          { productId: "bx-0399", quantity: 3 },
          { productId: "ml-0310", quantity: 2 },
        ]),
      {
        status: 200,
        covers: [
          "PRODUCT_NOT_OFFERED",
          "DISCONTINUED",
          "QTY_BELOW_MOQ",
          "QTY_NOT_MULTIPLE",
          "OUT_OF_STOCK",
        ],
        see: (b) =>
          check(
            codes(b) ===
              "gl-0810:PRODUCT_NOT_OFFERED,tp-0299:DISCONTINUED,bx-0210:QTY_BELOW_MOQ,bx-0399:QTY_NOT_MULTIPLE,ml-0310:OUT_OF_STOCK" &&
              lineOf(b.cart, "cs-0401")?.quantity === 10,
            codes(b)
          ),
      },
    ],
    [
      "모든 줄이 거절이면 409 + 걸린 줄",
      () => add(H, [{ productId: "gl-0810", quantity: 1 }]),
      {
        status: 409,
        code: "PRODUCT_NOT_OFFERED",
        see: (b) => check(b.rejected?.length === 1, JSON.stringify(b.rejected)),
      },
    ],
    [
      "같은 Idempotency-Key로 두 번 담기 → 한 번만",
      async () => {
        await add(H, [{ productId: "lb-0601", quantity: 1 }], "k-cart-1")
        return add(H, [{ productId: "lb-0601", quantity: 1 }], "k-cart-1")
      },
      {
        status: 200,
        see: (b) =>
          check(
            lineOf(b.cart, "lb-0601")?.quantity === 1,
            `lb-0601 ${lineOf(b.cart, "lb-0601")?.quantity}`
          ),
      },
    ],
    [
      "같은 키를 다른 본문에 → 422",
      () => add(H, [{ productId: "lb-0601", quantity: 2 }], "k-cart-1"),
      { status: 422, code: "IDEMPOTENCY_KEY_REUSED" },
    ],
    [
      "수량 바꾸기 → 그 줄 알림 없음",
      () => api(H, "POST", "/api/cart/lines/bx-0103/quantity", { quantity: 3 }),
      {
        status: 200,
        see: (b) =>
          check(
            lineOf(b, "bx-0103")?.quantity === 3 &&
              lineOf(b, "bx-0103").notice === "none",
            JSON.stringify(lineOf(b, "bx-0103"))
          ),
      },
    ],
    [
      "수량 0 → 400",
      () => api(H, "POST", "/api/cart/lines/bx-0103/quantity", { quantity: 0 }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "없는 줄 수량 → 404",
      () => api(H, "POST", "/api/cart/lines/nope/quantity", { quantity: 1 }),
      { status: 404, code: "NOT_FOUND" },
    ],
    [
      "재고보다 많은 수량 → 409",
      () => api(H, "POST", "/api/cart/lines/ml-0310/quantity", { quantity: 2 }),
      { status: 409, code: "OUT_OF_STOCK" },
    ],
    [
      "담기 본문 깨짐 → 400",
      () => api(H, "POST", "/api/cart/lines", { lines: [] }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "재고 모자람 · 판매 중지 줄 빼기 → 주문 가능(가격 바뀜 줄은 확인 뒤 주문 — A7)",
      async () => {
        await api(H, "POST", "/api/cart/lines/ml-0310/remove")
        return api(H, "POST", "/api/cart/lines/tp-0299/remove")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.orderable === true && b.lines.length === 4,
            `orderable ${b.orderable} · ${b.lines.length}줄`
          ),
      },
    ],

    [
      "설정 — 은행 고르기 목록(1.10.0 Settings.banks · 결정 ⑭)",
      () => api("guest", "GET", "/api/settings"),
      {
        status: 200,
        see: (b) =>
          check(
            Array.isArray(b.banks) &&
              b.banks.length >= 10 &&
              b.banks.includes("국민은행"),
            JSON.stringify(b.banks)
          ),
      },
    ],

    // ── 주문서 제출(A7 · A27 · A37 · A40) ──
    [
      "화면 합계와 다르면 409 PRICE_CHANGED + 새 합계",
      async () => {
        ctx.cartTotal = (await cart(H)).totals.total
        return place(H, { source: { kind: "cart" }, expectedTotal: 1 })
      },
      {
        status: 409,
        code: "PRICE_CHANGED",
        see: (b) =>
          check(b.totals?.total === ctx.cartTotal, JSON.stringify(b.totals)),
      },
    ],
    [
      "화면이 본 줄의 수량이 지금과 다르면(합계는 지금 합계) 409 LINES_CHANGED + 그 품목 + 새 합계(B03 · 1.7.0)",
      async () => {
        const c = await cart(H)
        const lines = (await seenLines(H, { kind: "cart" })).map((l, i) =>
          i === 0 ? { ...l, quantity: l.quantity + 1 } : l
        )
        ctx.movedId = lines[0].productId
        return place(H, {
          source: { kind: "cart" },
          expectedTotal: c.totals.total,
          expectedLines: lines,
        })
      },
      {
        status: 409,
        code: "LINES_CHANGED",
        see: (b) =>
          check(
            same(b.productIds, [ctx.movedId]) &&
              b.totals?.total === ctx.cartTotal &&
              b.title === "주문 내용이 바뀌었습니다",
            `${JSON.stringify(b.productIds)} · ${b.totals?.total} · ${b.title}`
          ),
      },
    ],
    [
      "화면이 본 줄에서 품목 하나가 빠졌으면 409 LINES_CHANGED + 그 품목(B03)",
      async () => {
        const lines = await seenLines(H, { kind: "cart" })
        ctx.droppedId = lines.at(-1).productId
        return place(H, {
          source: { kind: "cart" },
          expectedTotal: ctx.cartTotal,
          expectedLines: lines.slice(0, -1),
        })
      },
      {
        status: 409,
        code: "LINES_CHANGED",
        see: (b) =>
          check(
            same(b.productIds, [ctx.droppedId]),
            JSON.stringify(b.productIds)
          ),
      },
    ],
    [
      "다온 카드 결제 → 등급 권한 밖(장바구니가 비어도 이 사유가 먼저 — 우선순위)",
      () =>
        place(D, {
          source: { kind: "cart" },
          payMethod: "card",
          expectedTotal: 0,
        }),
      { status: 409, code: "PAY_METHOD_NOT_ALLOWED" },
    ],
    [
      "다온 빈 장바구니 주문 → 409",
      () => place(D, { source: { kind: "cart" }, expectedTotal: 0 }),
      { status: 409, code: "CART_EMPTY" },
    ],
    [
      "배송지 우편번호 형식 → 400",
      () =>
        place(H, {
          source: { kind: "cart" },
          shipping: { ...SHIP, zip: "123" },
          expectedTotal: 0,
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "화면이 본 줄(expectedLines)이 없으면 → 400(1.7.0 필수)",
      () =>
        place(H, {
          source: { kind: "cart" },
          expectedTotal: 0,
          expectedLines: undefined,
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "화면이 본 줄에 같은 상품이 두 번 → 400",
      async () => {
        const [first] = await seenLines(H, { kind: "cart" })
        return place(H, {
          source: { kind: "cart" },
          expectedTotal: 0,
          expectedLines: [first, first],
        })
      },
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "약관 동의 없음 → 409 AGREEMENT_REQUIRED(1.10.0 R07 — 필수)",
      async () =>
        place(H, {
          source: { kind: "cart" },
          expectedTotal: (await cart(H)).totals.total,
          agreements: undefined,
        }),
      { status: 409, code: "AGREEMENT_REQUIRED" },
    ],
    [
      "옛 판 이용약관 · 개인정보 동의 빠짐 → 409 AGREEMENT_REQUIRED",
      async () =>
        place(H, {
          source: { kind: "cart" },
          expectedTotal: (await cart(H)).totals.total,
          agreements: [{ doc: "terms", version: "2000-01-01" }],
        }),
      { status: 409, code: "AGREEMENT_REQUIRED" },
    ],
    [
      "동의가 다른 거절보다 먼저 — 다온 카드(권한 밖) + 동의 없음 → AGREEMENT_REQUIRED",
      () =>
        place(D, {
          source: { kind: "cart" },
          payMethod: "card",
          expectedTotal: 0,
          agreements: [],
        }),
      { status: 409, code: "AGREEMENT_REQUIRED" },
    ],
    [
      "견적 주문도 동의 필수 → 409 AGREEMENT_REQUIRED · 같은 글(견적 묶음)",
      () =>
        place(H, {
          source: { kind: "quote", quoteId: "qt-02" },
          expectedTotal: 0,
          agreements: [],
        }),
      {
        status: 409,
        code: "AGREEMENT_REQUIRED",
        see: (b) => check(b.title === "필수 약관에 동의해 주십시오", b.title),
      },
    ],
    [
      "한빛 무통장 주문 — 입금 대기 · 계좌 · 기한(주문한 한국 날짜 + 3일 24:00 — A40) · 단가는 지금 거래처 가격",
      async () => {
        // 다시 보내기는 처음 본문 그대로(화면은 같은 시도의 본문 · 키를 지닌다 — components/command/attempt.ts)
        ctx.o5Body = {
          source: { kind: "cart" },
          expectedTotal: (await cart(H)).totals.total,
          expectedLines: await seenLines(H, { kind: "cart" }),
        }
        const r = await place(H, ctx.o5Body, "k-order-1")
        ctx.o5 = r.body?.id
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.status === "awaiting_payment" &&
              b.payment.status === "pending" &&
              b.payment.depositTo?.number &&
              b.priceSource === "cart" &&
              (Date.parse(b.payment.deadline) + KST) % DAY === 0 &&
              kstDay(b.payment.deadline) - kstDay(b.placedAt) === 4 &&
              b.totals.total === ctx.cartTotal &&
              same(b.actions, ["cancel"]),
            `${b.status} · ${b.payment.deadline} · ${b.placedAt} · ${b.totals.total} · ${b.actions}`
          ),
      },
    ],
    [
      "같은 키로 다시 제출 → 같은 주문(두 번 눌러도 한 번 — 검수 2-5)",
      () => place(H, ctx.o5Body, "k-order-1"),
      {
        status: 201,
        see: (b) => check(b.id === ctx.o5, `${b.id} ≠ ${ctx.o5}`),
      },
    ],
    [
      "주문 뒤 장바구니는 비었다",
      () => api(H, "GET", "/api/cart"),
      {
        status: 200,
        see: (b) => check(b.lines.length === 0, `${b.lines.length}줄`),
      },
    ],
    [
      "주문 순간 수량 규칙 — 담은 뒤 MOQ가 바뀌면 409 QTY_RULE + 품목",
      async () => {
        await add(H, [{ productId: "tp-0305", quantity: 1 }])
        await staff("staff/products", { productId: "tp-0305", moq: 2, step: 2 })
        return placeCart(H)
      },
      {
        status: 409,
        code: "QTY_RULE",
        see: (b) =>
          check(same(b.productIds, ["tp-0305"]), JSON.stringify(b.productIds)),
      },
    ],
    [
      "장바구니 줄 알림 qty_rule — 담은 수량이 지금 MOQ · 주문 단위에 맞지 않으면 그 줄 qty_rule · 주문 불가(1.10.0 · D21)",
      () => api(H, "GET", "/api/cart"),
      {
        status: 200,
        see: (b) =>
          check(
            lineOf(b, "tp-0305")?.notice === "qty_rule" &&
              b.orderable === false,
            `${JSON.stringify(lineOf(b, "tp-0305"))} · orderable ${b.orderable}`
          ),
      },
    ],
    [
      "(정리) 그 줄 빼기",
      () => api(H, "POST", "/api/cart/lines/tp-0305/remove"),
      { status: 200 },
    ],
    [
      "동시 주문 — 재고 3에 2 + 2가 함께 들어오면 하나만 성공(A27)",
      async () => {
        await staff("staff/products", { productId: "bx-0105", stock: 3 })
        await add(H, [{ productId: "bx-0105", quantity: 2 }])
        await add(D, [{ productId: "bx-0105", quantity: 2 }])
        const [h, d] = await Promise.all([placeCart(H), placeCart(D)])
        const win = h.status === 201 ? [H, h] : [D, d]
        const lose = h.status === 201 ? [D, d] : [H, h]
        ctx.winner = { user: win[0], id: win[1].body?.id }
        ctx.loser = lose[0]
        return {
          status: 200,
          type: "",
          body: { statuses: [h.status, d.status].sort(), lose: lose[1].body },
        }
      },
      {
        status: 200,
        covers: ["OUT_OF_STOCK"],
        see: (b) =>
          check(
            same(b.statuses, [201, 409]) &&
              b.lose?.code === "OUT_OF_STOCK" &&
              same(b.lose.productIds, ["bx-0105"]),
            JSON.stringify(b)
          ),
      },
    ],
    [
      "(정리) 진 쪽 장바구니 빼기",
      () => api(ctx.loser, "POST", "/api/cart/lines/bx-0105/remove"),
      { status: 200 },
    ],

    // ── 견적에서 주문(A8 · A9) ──
    [
      "요청됨 견적 → 409",
      () =>
        place(H, {
          source: { kind: "quote", quoteId: "qt-01" },
          expectedTotal: 0,
        }),
      { status: 409, code: "QUOTE_NOT_OFFERED" },
    ],
    [
      "기한 지난 견적 → 409",
      () =>
        place(H, {
          source: { kind: "quote", quoteId: "qt-04" },
          expectedTotal: 0,
        }),
      { status: 409, code: "QUOTE_EXPIRED" },
    ],
    [
      "전환된 견적 → 409",
      () =>
        place(H, {
          source: { kind: "quote", quoteId: "qt-03" },
          expectedTotal: 0,
        }),
      { status: 409, code: "QUOTE_ALREADY_CONVERTED" },
    ],
    [
      "견적 품목이 판매 중지 → 409 + 품목",
      () =>
        place(H, {
          source: { kind: "quote", quoteId: "qt-05" },
          expectedTotal: 0,
        }),
      {
        status: 409,
        code: "LINE_UNAVAILABLE",
        see: (b) =>
          check(same(b.productIds, ["tp-0299"]), JSON.stringify(b.productIds)),
      },
    ],
    [
      "남의 견적 → 404",
      () =>
        place(D, {
          source: { kind: "quote", quoteId: "qt-02" },
          expectedTotal: 0,
        }),
      { status: 404, code: "NOT_FOUND" },
    ],
    [
      "도착 견적 — 견적 단가 · 지금 공급가 · 합계 · 전환 가능",
      () => api(H, "GET", "/api/quotes/qt-02"),
      {
        status: 200,
        see: (b) => {
          ctx.q2 = b.totals?.total
          return check(
            b.status === "offered" &&
              b.canConvert &&
              b.lines[0].quotedPackPrice === 18000 &&
              b.lines[0].currentPrice?.packPrice === 19425,
            JSON.stringify(b.lines[0])
          )
        },
      },
    ],
    [
      "도착 견적 품목이 판매 중지되면 — 품목 notice unavailable · 전환 불가(v0.6 · W2 2회차 5번)",
      async () => {
        await staff("staff/products", {
          productId: "cs-0410",
          discontinued: true,
        })
        return api(H, "GET", "/api/quotes/qt-02")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "offered" &&
              !b.canConvert &&
              same(
                b.lines.map((l) => l.notice),
                ["none", "unavailable"]
              ),
            `${b.canConvert} · ${b.lines?.map((l) => l.notice)}`
          ),
      },
    ],
    [
      "(정리) 다시 판매 — 품목 notice none · 전환 가능",
      async () => {
        await staff("staff/products", {
          productId: "cs-0410",
          discontinued: false,
        })
        return api(H, "GET", "/api/quotes/qt-02")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.canConvert && b.lines.every((l) => l.notice === "none"),
            `${b.canConvert} · ${b.lines?.map((l) => l.notice)}`
          ),
      },
    ],
    [
      "견적 → 카드 주문 — 단가는 견적 단가로 고정(A9)",
      async () => {
        const r = await place(H, {
          source: { kind: "quote", quoteId: "qt-02" },
          payMethod: "card",
          expectedTotal: ctx.q2,
        })
        ctx.o18 = r.body?.id
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.priceSource === "quote" &&
              b.quoteId === "qt-02" &&
              same(
                b.lines.map((l) => l.packPrice),
                [18000, 32500]
              ) &&
              same(b.actions, ["pay_card", "cancel"]),
            `${b.priceSource} · ${b.lines?.map((l) => l.packPrice)} · ${b.actions}`
          ),
      },
    ],
    [
      "전환 뒤 견적 — converted · 주문 id · 다시 전환 불가",
      () => api(H, "GET", "/api/quotes/qt-02"),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "converted" && b.orderId === ctx.o18 && !b.canConvert,
            `${b.status} · ${b.orderId}`
          ),
      },
    ],

    // ── 견적함 · 견적 요청(A8 · A18 · Q8) ──
    [
      "다온 견적함 담기 → 권한 밖",
      () =>
        api(D, "POST", "/api/quote-basket/lines", {
          lines: [{ productId: "bx-0101", quantity: 2 }],
        }),
      { status: 409, code: "QUOTE_NOT_ALLOWED" },
    ],
    [
      "다온 견적 요청 → 권한 밖",
      () => api(D, "POST", "/api/quotes", { memo: null }),
      { status: 409, code: "QUOTE_NOT_ALLOWED" },
    ],
    [
      "견적함 MOQ 미만 → 409",
      () =>
        api(H, "POST", "/api/quote-basket/lines", {
          lines: [{ productId: "bx-0210", quantity: 3 }],
        }),
      { status: 409, code: "QTY_RULE" },
    ],
    [
      "견적함 열리지 않은 상품 → 409",
      () =>
        api(H, "POST", "/api/quote-basket/lines", {
          lines: [{ productId: "gl-0810", quantity: 1 }],
        }),
      { status: 409, code: "LINE_UNAVAILABLE" },
    ],
    [
      "견적함 수량 바꾸기 — 재고 없는 상품도(Q8 · v0.5) → 200(뒤 줄의 견적서 합계가 2묶음 기준이라 되돌린다)",
      async () => {
        const r = await api(
          H,
          "POST",
          "/api/quote-basket/lines/ml-0310/quantity",
          { quantity: 3 }
        )
        ctx.basketQty = lineOf(r.body, "ml-0310")?.quantity
        return api(H, "POST", "/api/quote-basket/lines/ml-0310/quantity", {
          quantity: 2,
        })
      },
      {
        status: 200,
        see: (b) =>
          check(
            ctx.basketQty === 3 && lineOf(b, "ml-0310")?.quantity === 2,
            `3으로 ${ctx.basketQty} · 되돌려 ${lineOf(b, "ml-0310")?.quantity}`
          ),
      },
    ],
    [
      "견적함 줄 빼기 — 담은 줄을 빼면 그 줄만 없어진다(판정 표가 연산을 직접 부름 — FLOW_PART=table 주소 대조)",
      async () => {
        await api(H, "POST", "/api/quote-basket/lines", {
          lines: [{ productId: "bx-0101", quantity: 2 }],
        })
        return api(H, "POST", "/api/quote-basket/lines/bx-0101/remove")
      },
      {
        status: 200,
        see: (b) =>
          check(
            !lineOf(b, "bx-0101") && Boolean(lineOf(b, "ml-0310")),
            JSON.stringify(b.lines?.map((l) => l.product.id))
          ),
      },
    ],
    [
      "견적함 수량 단위 어긋남 → 409",
      () =>
        api(H, "POST", "/api/quote-basket/lines/fm-0502/quantity", {
          quantity: 5,
        }),
      { status: 409, code: "QTY_RULE" },
    ],
    [
      "견적함에 없는 줄 수량 → 404",
      () =>
        api(H, "POST", "/api/quote-basket/lines/bx-0101/quantity", {
          quantity: 2,
        }),
      { status: 404, code: "NOT_FOUND" },
    ],
    [
      "다온 견적함 수량 → 권한 밖",
      () =>
        api(D, "POST", "/api/quote-basket/lines/bx-0101/quantity", {
          quantity: 2,
        }),
      { status: 409, code: "QUOTE_NOT_ALLOWED" },
    ],
    [
      "견적함 — 재고 없는 상품도 담겨 있다(Q8)",
      () => api(H, "GET", "/api/quote-basket"),
      {
        status: 200,
        see: (b) =>
          check(
            same(
              b.lines.map((l) => l.product.id),
              ["fm-0502", "ml-0310"]
            ),
            b.lines.map((l) => l.product.id).join(",")
          ),
      },
    ],
    [
      "견적 요청 → 요청됨 · 단가 없음",
      async () => {
        const r = await api(
          H,
          "POST",
          "/api/quotes",
          { memo: "정기 납품" },
          "k-quote-1"
        )
        ctx.q6 = r.body?.id
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.status === "requested" &&
              b.lines.length === 2 &&
              b.totals === null &&
              b.memo === "정기 납품",
            `${b.status} · ${b.lines?.length}`
          ),
      },
    ],
    [
      "보낸 뒤 견적함은 비었다",
      () => api(H, "GET", "/api/quote-basket"),
      {
        status: 200,
        see: (b) => check(b.lines.length === 0, `${b.lines.length}줄`),
      },
    ],
    [
      "빈 견적함으로 요청 → 409",
      () => api(H, "POST", "/api/quotes", { memo: null }),
      { status: 409, code: "BASKET_EMPTY" },
    ],
    [
      "담당자 견적서 쓰기 → 도착 · 합계",
      async () => {
        await staff(`staff/quotes/${ctx.q6}/offer`, {
          lines: [
            { productId: "fm-0502", quotedPackPrice: 40000 },
            { productId: "ml-0310", quotedPackPrice: 28000 },
          ],
          validUntil: new Date(Date.now() + 7 * DAY).toISOString(),
        })
        return api(H, "GET", `/api/quotes/${ctx.q6}`)
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "offered" &&
              b.totals?.subtotal === 4 * 40000 + 2 * 28000,
            `${b.status} · ${JSON.stringify(b.totals)}`
          ),
      },
    ],
    [
      "견적 단가 맞바꿈(합계 같음) 뒤 본 줄로 전환 → 409 PRICE_CHANGED · 두 품목 · 견적 문구(B02 · B15 · 1.7.0)",
      async () => {
        // ml-0310은 재고 0(견적은 재고를 보지 않는다 — Q8) — 주문 판정이 재고에 먼저 걸리지 않게 잠시 채운다(정리 줄이 0으로)
        await staff("staff/products", { productId: "ml-0310", stock: 50 })
        const seen = (await api(H, "GET", `/api/quotes/${ctx.q6}`)).body
        await staff(`staff/quotes/${ctx.q6}/offer`, {
          lines: [
            { productId: "fm-0502", quotedPackPrice: 39000 },
            { productId: "ml-0310", quotedPackPrice: 30000 },
          ],
          validUntil: new Date(Date.now() + 7 * DAY).toISOString(),
        })
        ctx.swapBody = {
          source: { kind: "quote", quoteId: ctx.q6 },
          expectedTotal: seen.totals.total,
          expectedLines: seen.lines.map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            packPrice: l.quotedPackPrice,
          })),
        }
        ctx.swapTotal = seen.totals.total
        return place(H, ctx.swapBody, "k-order-swap")
      },
      {
        status: 409,
        code: "PRICE_CHANGED",
        see: (b) =>
          check(
            same([...(b.productIds ?? [])].sort(), ["fm-0502", "ml-0310"]) &&
              b.totals?.total === ctx.swapTotal &&
              b.title === "견적 단가가 바뀌었습니다",
            `${JSON.stringify(b.productIds)} · ${b.totals?.total} · ${b.title}`
          ),
      },
    ],
    [
      "같은 키로 다시 보내기 → 같은 거절(409 PRICE_CHANGED · 같은 품목)",
      () => place(H, ctx.swapBody, "k-order-swap"),
      {
        status: 409,
        code: "PRICE_CHANGED",
        see: (b) =>
          check(
            same([...(b.productIds ?? [])].sort(), ["fm-0502", "ml-0310"]),
            JSON.stringify(b.productIds)
          ),
      },
    ],
    [
      "견적 뒤 MOQ가 올라도 견적에서 온 주문은 견적 수량 그대로 → 201(계약 1.8.0 B05 · Q33 — UW-19의 QTY_RULE 줄을 뒤집음)",
      async () => {
        await staff("staff/products", { productId: "fm-0502", moq: 6 })
        const q = (await api(H, "GET", `/api/quotes/${ctx.q6}`)).body
        const r = await place(H, {
          source: { kind: "quote", quoteId: ctx.q6 },
          expectedTotal: q.totals.total,
        })
        ctx.b05 = r.body?.id
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.priceSource === "quote" &&
              b.quoteId === ctx.q6 &&
              b.lines.find((l) => l.productId === "fm-0502")?.quantity === 4,
            `${b.priceSource} · ${b.quoteId} · ${JSON.stringify(b.lines?.map((l) => [l.productId, l.quantity]))}`
          ),
      },
    ],
    [
      "(정리) 그 주문 바로 취소(재고 되돌림) · fm-0502 MOQ 4 · ml-0310 재고 0으로",
      async () => {
        if (ctx.b05) await act(H, ctx.b05, "cancel")
        await staff("staff/products", { productId: "fm-0502", moq: 4 })
        return staff("staff/products", { productId: "ml-0310", stock: 0 })
      },
      { status: 204 },
    ],
    [
      "전환된 견적에 견적서 → 409",
      () =>
        staff("staff/quotes/qt-03/offer", {
          lines: [],
          validUntil: new Date().toISOString(),
        }),
      { status: 409, code: "TRANSITION_NOT_ALLOWED" },
    ],
    [
      "견적 내역 — 기한 지남 거르기",
      () => api(H, "GET", "/api/quotes?status=expired"),
      {
        status: 200,
        see: (b) =>
          check(
            same(
              b.items.map((q) => q.id),
              ["qt-04"]
            ),
            b.items.map((q) => q.id).join(",")
          ),
      },
    ],

    // ── 취소 · 반품(A11 · A12 · A13 · A32 · A42) ──
    [
      "결제 끝난 주문 바로 취소 → 409",
      () => act(H, "or-04", "cancel"),
      { status: 409, code: "NOT_CANCELABLE" },
    ],
    [
      "출고된 주문(낡은 상세) 바로 취소 → 409 NOT_CANCELABLE · 안내가 없는 「취소 요청」을 부르지 않는다(B15 · G60-a · 1.7.0)",
      () => act(H, "or-06", "cancel"),
      {
        status: 409,
        code: "NOT_CANCELABLE",
        see: (b) =>
          check(
            !b.detail.includes("취소 요청") && b.detail.includes("새로고침"),
            b.detail
          ),
      },
    ],
    [
      "결제 대행사 흉내 ① 카드 결제 등급(한빛)으로 카드 주문 → 입금 대기(계약 1.9.0 · 1.8.0 구현 판단 ②)",
      async () => {
        await add(H, [{ productId: "bx-0101", quantity: 2 }])
        const r = await placeCart(H, "card")
        ctx.pgOrder = r.body?.id
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.status === "awaiting_payment" && b.payment.method === "card",
            `${b.status} · ${b.payment?.method}`
          ),
      },
    ],
    [
      "결제 대행사 흉내 ② 답하지 않음(testSetPg down) → 바로 취소 502 PG_UNAVAILABLE",
      async () => {
        await staff("pg", { down: true })
        return api(
          H,
          "POST",
          `/api/orders/${ctx.pgOrder}/cancel`,
          undefined,
          "k-pg-cancel"
        )
      },
      { status: 502, code: "PG_UNAVAILABLE" },
    ],
    [
      "결제 대행사 흉내 ③ 주문 · 결제 그대로 · 같은 키로 다시(아직 down) → 다시 502(같은 답)",
      async () => {
        const o = await order(H, ctx.pgOrder)
        ctx.pgKept = `${o.status}/${o.payment.status}`
        return api(
          H,
          "POST",
          `/api/orders/${ctx.pgOrder}/cancel`,
          undefined,
          "k-pg-cancel"
        )
      },
      {
        status: 502,
        code: "PG_UNAVAILABLE",
        see: () =>
          check(
            ctx.pgKept === "awaiting_payment/pending",
            `그사이 주문 ${ctx.pgKept}`
          ),
      },
    ],
    [
      "결제 대행사 흉내 ④ down 끔 → 같은 키로 다시 → 200 취소됨(502를 기억하지 않았다)",
      async () => {
        await staff("pg", { down: false })
        return api(
          H,
          "POST",
          `/api/orders/${ctx.pgOrder}/cancel`,
          undefined,
          "k-pg-cancel"
        )
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "canceled" && b.payment.status === "canceled",
            `${b.status} · ${b.payment.status}`
          ),
      },
    ],
    [
      "입금 대기 바로 취소 → 취소 · 결제 취소 · 재주문만",
      () => act(H, "or-01", "cancel"),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "canceled" &&
              b.payment.status === "canceled" &&
              same(b.actions, ["reorder"]),
            `${b.status} · ${b.payment.status} · ${b.actions}`
          ),
      },
    ],
    [
      "무통장 취소 요청 — 환불 계좌 없음 → 409",
      () => act(H, "or-04", "cancel-request", { reason: "수량 착오" }),
      { status: 409, code: "REFUND_ACCOUNT_REQUIRED" },
    ],
    [
      "무통장 취소 요청 → 취소 요청 · 요청 내용",
      () =>
        act(H, "or-04", "cancel-request", {
          reason: "수량 착오",
          refundAccount: REFUND,
        }),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "cancel_requested" &&
              b.claim?.kind === "cancel" &&
              b.claim.requestedBy === "dealer" &&
              // 거래처 응답의 환불 계좌는 늘 가린다 — 끝 4자리만(계약 1.8.0 RefundAccount · B09)
              b.claim.refundAccount?.number === "***-******-*3333" &&
              b.claim.refundAccount.masked === true &&
              b.claim.refundAccount.bank === REFUND.bank &&
              b.claim.refundAccount.holder === REFUND.holder,
            `${b.status} · ${JSON.stringify(b.claim)}`
          ),
      },
    ],
    [
      "같은 주문 또 취소 요청 → 409",
      () =>
        act(H, "or-04", "cancel-request", {
          reason: "수량 착오",
          refundAccount: REFUND,
        }),
      { status: 409, code: "ALREADY_REQUESTED" },
    ],
    [
      "카드 출고 준비 취소 요청 — 환불 계좌 없이",
      () =>
        act(H, "or-05", "cancel-request", { reason: "다른 곳에서 샀습니다" }),
      { status: 200 },
    ],
    [
      "출고된 주문 취소 요청 → 409",
      () =>
        act(H, "or-06", "cancel-request", {
          reason: "취소",
          refundAccount: REFUND,
        }),
      { status: 409, code: "NOT_REQUESTABLE" },
    ],
    [
      "할 수 있는 것 — 반품 기한 안 · 지남 · 반품 불가 품목",
      async () => ({
        status: 200,
        type: "",
        body: await Promise.all(
          ["or-06", "or-07", "or-14"].map((id) => order(H, id))
        ),
      }),
      {
        status: 200,
        see: ([a, b, c]) =>
          check(
            same(a.actions, ["request_return", "reorder"]) &&
              same(b.actions, ["reorder"]) &&
              same(c.actions, ["reorder"]) &&
              a.returnDeadline,
            `${a.actions} / ${b.actions} / ${c.actions}`
          ),
      },
    ],
    [
      "반품 기한 지남 → 409",
      () => act(H, "or-07", "return-request", { reason: "불량" }),
      { status: 409, code: "RETURN_PERIOD_OVER" },
    ],
    [
      "반품 불가 품목 → 409",
      () =>
        act(H, "or-14", "return-request", {
          reason: "불량",
          refundAccount: REFUND,
        }),
      { status: 409, code: "NON_RETURNABLE" },
    ],
    [
      "반품 요청 → 반품 요청",
      () =>
        act(H, "or-06", "return-request", {
          reason: "박스가 찌그러져 왔습니다",
          refundAccount: REFUND,
        }),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "return_requested" && b.claim?.kind === "return",
            b.status
          ),
      },
    ],
    [
      "반품 요청한 주문 또 → 409",
      () => act(H, "or-11", "return-request", { reason: "불량" }),
      { status: 409, code: "ALREADY_REQUESTED" },
    ],
    // ── 요청 거두기 · 환불 계좌 고치기(1.10.0 · 6-② · R16) ──
    [
      "요청 거두기 — 열린 요청 없음(결제 완료 or-15) → 409 CLAIM_CLOSED",
      () => act(H, "or-15", "claim/withdraw"),
      { status: 409, code: "CLAIM_CLOSED" },
    ],
    [
      "열린 요청에만 거두기 단추 — 취소 요청 or-10 · 반품 요청 or-11(withdraw_claim)",
      async () => ({
        status: 200,
        type: "",
        body: await Promise.all(
          ["or-10", "or-11", "or-15"].map((id) => order(H, id))
        ),
      }),
      {
        status: 200,
        see: ([a, b, c]) =>
          check(
            a.actions.includes("withdraw_claim") &&
              b.actions.includes("withdraw_claim") &&
              !c.actions.includes("withdraw_claim"),
            `${a.actions} / ${b.actions} / ${c.actions}`
          ),
      },
    ],
    [
      "취소 요청 거두기(or-10) → 요청 전 결제 완료 · 열린 요청 없음 · 지난 요청 「거둠」 · 이력 claim_withdrawn · 다시 취소 요청 가능",
      () => act(H, "or-10", "claim/withdraw"),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "paid" &&
              b.claim === null &&
              b.lastClaim?.kind === "cancel" &&
              b.lastClaim.outcome === "withdrawn" &&
              b.lastClaim.reason === null &&
              b.history.at(-1).event === "claim_withdrawn" &&
              b.history.at(-1).status === "paid" &&
              b.actions.includes("request_cancel") &&
              !b.actions.includes("withdraw_claim"),
            `${b.status} · ${JSON.stringify(b.lastClaim)} · ${JSON.stringify(b.history?.at(-1))} · ${b.actions}`
          ),
      },
    ],
    [
      "거둔 요청 또 거두기 → 409 CLAIM_CLOSED",
      () => act(H, "or-10", "claim/withdraw"),
      { status: 409, code: "CLAIM_CLOSED" },
    ],
    [
      "거둔 뒤 다시 취소 요청 → 취소 요청(결정 ⑦) · 지난 요청 결과는 그대로 「거둠」",
      () =>
        act(H, "or-10", "cancel-request", {
          reason: "다시 생각해 보니 취소합니다",
          refundAccount: REFUND,
        }),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "cancel_requested" &&
              b.lastClaim?.outcome === "withdrawn" &&
              b.actions.includes("withdraw_claim"),
            `${b.status} · ${JSON.stringify(b.lastClaim)} · ${b.actions}`
          ),
      },
    ],
    [
      "반품 요청 거두기(or-11) → 요청 전 출고 완료 · 지난 요청 반품 「거둠」",
      () => act(H, "or-11", "claim/withdraw"),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "shipped" &&
              b.claim === null &&
              b.lastClaim?.kind === "return" &&
              b.lastClaim.outcome === "withdrawn",
            `${b.status} · ${JSON.stringify(b.lastClaim)}`
          ),
      },
    ],
    [
      "남의 주문 요청 거두기 → 404",
      () => act(H, "or-21", "claim/withdraw"),
      { status: 404, code: "NOT_FOUND" },
    ],
    [
      "끝난 요청(목 데이터 or-12 반품 완료) — 지난 요청 「완료」 · 무통장 환불 대기라 환불 계좌 고치기(refund_account)",
      () => order(H, "or-12").then((b) => ({ status: 200, type: "", body: b })),
      {
        status: 200,
        see: (b) =>
          check(
            b.lastClaim?.kind === "return" &&
              b.lastClaim.outcome === "done" &&
              b.lastClaim.reason === null &&
              b.payment.status === "refund_pending" &&
              b.actions.includes("refund_account"),
            `${JSON.stringify(b.lastClaim)} · ${b.payment.status} · ${b.actions}`
          ),
      },
    ],
    [
      "환불 계좌 고치기 — 비밀번호 다시 확인 없이 → 403 REAUTH_REQUIRED(바뀌지 않음)",
      () =>
        api(H, "PATCH", "/api/orders/or-12/refund-account", {
          bank: "신한은행",
          number: "333-444444-55555",
          holder: "한빛물산",
        }),
      { status: 403, code: "REAUTH_REQUIRED" },
    ],
    [
      "(앞 준비) 비밀번호 다시 확인 — 10분",
      () => api(H, "POST", "/api/me/reauth", { password: "test1234" }),
      { status: 200 },
    ],
    [
      "환불 계좌 고치기 — 은행이 목록 밖(「기타: 」 없이) → 400(결정 ⑭)",
      () =>
        api(H, "PATCH", "/api/orders/or-12/refund-account", {
          bank: "견본은행",
          number: "333-444444-55555",
          holder: "한빛물산",
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "환불 계좌 고치기 — 남의 주문 → 404",
      () =>
        api(H, "PATCH", "/api/orders/or-21/refund-account", {
          bank: "신한은행",
          number: "333-444444-55555",
          holder: "한빛물산",
        }),
      { status: 404, code: "NOT_FOUND" },
    ],
    [
      "환불 계좌 고치기 — 환불 대기 아님(결제 완료 or-15) → 409 REFUND_ACCOUNT_LOCKED",
      () =>
        api(H, "PATCH", "/api/orders/or-15/refund-account", {
          bank: "신한은행",
          number: "333-444444-55555",
          holder: "한빛물산",
        }),
      { status: 409, code: "REFUND_ACCOUNT_LOCKED" },
    ],
    [
      "환불 계좌 고치기 — 환불 대기(or-12) → 새 계좌 · 번호는 가린 꼴",
      () =>
        api(H, "PATCH", "/api/orders/or-12/refund-account", {
          bank: "신한은행",
          number: "333-444444-55555",
          holder: "한빛물산",
        }),
      {
        status: 200,
        see: (b) =>
          check(
            same(b.claim?.refundAccount, {
              bank: "신한은행",
              number: "***-******-*5555",
              holder: "한빛물산",
              masked: true,
            }),
            JSON.stringify(b.claim?.refundAccount)
          ),
      },
    ],
    [
      "환불 계좌 고치기 — 목록에 없는 은행은 「기타: 은행 이름」 → 200",
      () =>
        api(H, "PATCH", "/api/orders/or-12/refund-account", {
          bank: "기타: 견본저축은행",
          number: "444-555555-66666",
          holder: "한빛물산",
        }),
      {
        status: 200,
        see: (b) =>
          check(
            b.claim?.refundAccount?.bank === "기타: 견본저축은행",
            JSON.stringify(b.claim?.refundAccount)
          ),
      },
    ],
    [
      "사유 한 글자 → 400",
      () =>
        act(H, "or-04", "cancel-request", {
          reason: "x",
          refundAccount: REFUND,
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "남의 주문 → 404",
      () => api(D, "GET", "/api/orders/or-01"),
      { status: 404, code: "NOT_FOUND" },
    ],
    [
      "재주문 — 지금 가격으로 장바구니에(A14)",
      () => act(H, "or-07", "reorder"),
      {
        status: 200,
        see: (b) =>
          check(
            b.rejected.length === 0 &&
              lineOf(b.cart, "tp-0305")?.quantity === 2 &&
              lineOf(b.cart, "tp-0305").product.price.packPrice === 51800,
            codes(b)
          ),
      },
    ],

    // ── 카드 결제(A39 · W1 목 결제 창) ──
    [
      "무통장 주문 카드 결제 → 409",
      () => act(H, "or-04", "payments"),
      { status: 409, code: "PAYMENT_NOT_ALLOWED" },
    ],
    [
      "카드 결제 시작 → 목 결제 창 주소 · 금액",
      () => act(H, "or-03", "payments"),
      {
        status: 200,
        see: (b) =>
          check(
            b.checkoutUrl === "/checkout/pay/or-03" && b.amount > 0,
            JSON.stringify(b)
          ),
      },
    ],
    [
      "결제 금액이 주문과 다름 → 409",
      () =>
        act(H, "or-03", "payments/confirm", { result: "success", amount: 1 }),
      { status: 409, code: "PAYMENT_MISMATCH" },
    ],
    [
      "카드 실패 → 결제 실패 · 주문은 결제 대기(다시 결제)",
      async () =>
        act(H, "or-03", "payments/confirm", {
          result: "fail",
          amount: (await order(H, "or-03")).total,
          failReason: "잔액 부족",
        }),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "awaiting_payment" &&
              b.payment.status === "failed" &&
              b.actions.includes("pay_card"),
            `${b.status} · ${b.payment.status}`
          ),
      },
    ],
    [
      "카드 성공 → 결제 완료",
      async () =>
        act(H, "or-03", "payments/confirm", {
          result: "success",
          amount: (await order(H, "or-03")).total,
        }),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "paid" &&
              b.payment.status === "paid" &&
              b.payment.paidAt &&
              // 카드 영수증 주소(1.10.0 · 단골-15 — 새 카드 결제부터). 목은 견본 주소 · 백엔드 벌은 결제 키 없는 시험 결제라 null일 수 있다
              //   (백엔드 confirm은 paymentKey가 있을 때만 결제사 receipt.url — 계약 「없으면 null」)
              (process.env.API_BACKEND_URL || process.env.FLOW_BASE
                ? b.payment.receiptUrl === null ||
                  /^https:\/\//.test(b.payment.receiptUrl)
                : /^https:\/\//.test(b.payment.receiptUrl ?? "")),
            `${b.status} · ${b.payment.status} · 영수증 ${b.payment.receiptUrl}`
          ),
      },
    ],
    [
      "옛 카드 결제(목 데이터 or-07)는 영수증 없음 · 무통장도 없음(결정 ⑯)",
      async () => ({
        status: 200,
        type: "",
        body: await Promise.all(["or-07", "or-04"].map((id) => order(H, id))),
      }),
      {
        status: 200,
        see: ([a, b]) =>
          check(
            a.payment.receiptUrl === null && b.payment.receiptUrl === null,
            `${a.payment.receiptUrl} · ${b.payment.receiptUrl}`
          ),
      },
    ],
    [
      "결제 끝난 주문 또 확인 → 409",
      () =>
        act(H, "or-03", "payments/confirm", { result: "success", amount: 1 }),
      { status: 409, code: "PAYMENT_NOT_ALLOWED" },
    ],

    // ── 내 거래 목록 ──
    [
      "주문 내역 — 출고 완료 거르기",
      () => api(H, "GET", "/api/orders?status=shipped&size=48"),
      {
        status: 200,
        see: (b) =>
          check(
            b.items.length > 0 && b.items.every((o) => o.status === "shipped"),
            b.items.map((o) => o.status).join(",")
          ),
      },
    ],
    [
      "주문 내역 — 기간 형식 → 400",
      () => api(H, "GET", "/api/orders?from=2026-1-1"),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "주문 내역 둘째 쪽",
      () => api(H, "GET", "/api/orders?page=2"),
      {
        status: 200,
        see: (b) =>
          check(
            b.total > 12 && b.items.length === b.total - 12,
            `total ${b.total} · ${b.items.length}줄`
          ),
      },
    ],
    [
      "주문 찾기 q — 품목 이름 부분 일치(1.10.0 · 단골-06)",
      () =>
        api(
          H,
          "GET",
          `/api/orders?size=48&q=${encodeURIComponent("에어캡 롤 0.2")}`
        ),
      {
        status: 200,
        see: (b) =>
          check(
            b.items.some((o) => o.id === "or-04") &&
              !b.items.some((o) => o.id === "or-01"),
            b.items.map((o) => o.id).join(",")
          ),
      },
    ],
    [
      "주문 찾기 q — 품번은 하이픈 · 대소문자 없이(cs0401)",
      () => api(H, "GET", "/api/orders?size=48&q=cs0401"),
      {
        status: 200,
        see: (b) =>
          check(
            b.items.some((o) => o.id === "or-04"),
            b.items.map((o) => o.id).join(",")
          ),
      },
    ],
    [
      "주문 찾기 q — 주문번호로 그 주문 하나",
      async () => {
        const n = (await order(H, "or-04")).number
        return api(H, "GET", `/api/orders?q=${encodeURIComponent(n)}`)
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.total === 1 && b.items[0]?.id === "or-04",
            `total ${b.total} · ${b.items.map((o) => o.id)}`
          ),
      },
    ],
    [
      "주문 찾기 q — 맞는 주문 없음 → 빈 쪽",
      () =>
        api(H, "GET", `/api/orders?q=${encodeURIComponent("없는품목이름")}`),
      {
        status: 200,
        see: (b) =>
          check(b.total === 0 && b.items.length === 0, `total ${b.total}`),
      },
    ],
    [
      "주문 찾기 q — 51자 → 400",
      () =>
        api(H, "GET", `/api/orders?q=${encodeURIComponent("가".repeat(51))}`),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "결제 내역 — 주문마다 하나",
      async () => ({
        status: 200,
        type: "",
        body: [
          (await api(H, "GET", "/api/payments?size=48")).body,
          (await api(H, "GET", "/api/orders?size=48")).body,
        ],
      }),
      {
        status: 200,
        see: ([p, o]) =>
          check(p.total === o.total, `결제 ${p.total} · 주문 ${o.total}`),
      },
    ],
    [
      "내 거래 수 — 장바구니 줄 수가 장바구니와 같다",
      async () => ({
        status: 200,
        type: "",
        body: [(await api(H, "GET", "/api/me/summary")).body, await cart(H)],
      }),
      {
        status: 200,
        see: ([s, c]) =>
          check(
            s.cartLines === c.lines.length &&
              s.quotesInProgress >= 2 &&
              s.shipping >= 1,
            JSON.stringify(s)
          ),
      },
    ],
    [
      "승인 대기 내 거래 수 → 403",
      () => api(PENDING, "GET", "/api/me/summary"),
      { status: 403, code: "ACCOUNT_NOT_APPROVED" },
    ],

    // ── 고객 지원(A23) ──
    [
      "공지 — 고정 먼저 · 한 쪽 12 · 모두 14",
      () => api("guest", "GET", "/api/notices"),
      {
        status: 200,
        see: (b) =>
          check(
            b.total === 14 &&
              b.items.length === 12 &&
              b.items[0].pinned &&
              b.items[1].pinned &&
              !b.items[2].pinned,
            `total ${b.total}`
          ),
      },
    ],
    [
      "없는 공지 → 404",
      () => api("guest", "GET", "/api/notices/nope"),
      { status: 404, code: "NOT_FOUND" },
    ],
    [
      "FAQ 8",
      () => api("guest", "GET", "/api/faqs"),
      { status: 200, see: (b) => check(b.length === 8, `${b.length}`) },
    ],
    [
      "손님 문의 → 401",
      () => api("guest", "GET", "/api/inquiries"),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "남의 주문을 붙인 문의 → 400",
      () =>
        api(H, "POST", "/api/inquiries", {
          subject: "문의",
          body: "다른 회사 주문 문의",
          orderId: "or-21",
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "상품을 붙인 문의 → 답변 대기",
      () =>
        api(H, "POST", "/api/inquiries", {
          subject: "입고 예정",
          body: "다음 입고 날짜를 알려 주세요",
          productId: "bx-0105",
        }),
      {
        status: 201,
        see: (b) =>
          check(
            b.status === "waiting" && b.productId === "bx-0105",
            `${b.status}`
          ),
      },
    ],
    [
      "승인 대기 계정도 문의(A2 · A23)",
      () =>
        api(PENDING, "POST", "/api/inquiries", {
          subject: "승인 문의",
          body: "가입 승인은 언제 되나요",
        }),
      { status: 201 },
    ],
    [
      "남의 문의 → 404",
      () => api(D, "GET", "/api/inquiries/iq-01"),
      { status: 404, code: "NOT_FOUND" },
    ],

    // ── 시험 약속 — 담당자 동작 · 시계 · 작업 · 메일 ──
    [
      "입금 확인 → 결제 완료",
      async () => {
        await staff(`staff/orders/${ctx.winner.id}/confirm-transfer`)
        return api(ctx.winner.user, "GET", `/api/orders/${ctx.winner.id}`)
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "paid" && b.payment.status === "paid",
            `${b.status} · ${b.payment.status}`
          ),
      },
    ],
    [
      "입금 확인 두 번 → 409",
      () => staff(`staff/orders/${ctx.winner.id}/confirm-transfer`),
      { status: 409, code: "TRANSITION_NOT_ALLOWED" },
    ],
    [
      "바로잡기 — 입금 확인 되돌리기 → 입금 대기 · 결제 대기 · 이력에 한 줄(v0.7 · CC-10)",
      async () => {
        await staff(`staff/orders/${ctx.winner.id}/advance`, {
          to: "awaiting_payment",
        })
        return api(ctx.winner.user, "GET", `/api/orders/${ctx.winner.id}`)
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "awaiting_payment" &&
              b.payment.status === "pending" &&
              b.payment.paidAt == null &&
              same(
                b.history.map((h) => h.status),
                ["awaiting_payment", "paid", "awaiting_payment"]
              ),
            `${b.status} · ${b.payment.status} · ${b.history?.map((h) => h.status)}`
          ),
      },
    ],
    [
      "(정리) 다시 입금 확인",
      () => staff(`staff/orders/${ctx.winner.id}/confirm-transfer`),
      { status: 204 },
    ],
    [
      "바로잡기 — 입금 기한이 지난 뒤 입금 확인 되돌리기 → 409",
      async () => {
        await staff("clock", { shiftDays: 5 })
        return staff(`staff/orders/${ctx.winner.id}/advance`, {
          to: "awaiting_payment",
        })
      },
      { status: 409, code: "TRANSITION_NOT_ALLOWED" },
    ],
    [
      "시계 읽기 — 5일 옮긴 뒤 shiftDays 5 · 지금 시계도 5일 뒤(testGetClock · UW-14)",
      () => api(null, "GET", "/api/review/clock"),
      {
        status: 200,
        see: (b) =>
          check(
            b.shiftDays === 5 &&
              Math.abs(Date.parse(b.now) - (Date.now() + 5 * DAY)) < 60_000,
            `${b.now} · ${b.shiftDays}일`
          ),
      },
    ],
    ["(정리) 시계를 실제 시각으로", () => staff("clock", {}), { status: 200 }],
    [
      "시계 읽기 — 실제 시각으로 되돌린 뒤 0일(UW-14)",
      () => api(null, "GET", "/api/review/clock"),
      {
        status: 200,
        see: (b) =>
          check(
            b.shiftDays === 0 &&
              Math.abs(Date.parse(b.now) - Date.now()) < 60_000,
            `${b.now} · ${b.shiftDays}일`
          ),
      },
    ],
    [
      "입금 기한 작업 — 기한 지난 or-02 자동 취소",
      async () => {
        await staff("jobs/expire-transfers")
        return api(H, "GET", "/api/orders/or-02")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "auto_canceled" && b.payment.status === "canceled",
            `${b.status} · ${b.payment.status}`
          ),
      },
    ],
    [
      "결제 기한이 지난 카드 주문 — 결제 시작 409 · 결제 단추 없음(작업이 돌기 전 틈 — 2026-10-24)",
      async () => {
        await staff("clock", { shiftDays: 5 })
        const r = await act(H, ctx.o18, "payments")
        ctx.o18Actions = (await order(H, ctx.o18)).actions
        return r
      },
      {
        status: 409,
        code: "PAYMENT_NOT_ALLOWED",
        see: () =>
          check(
            !ctx.o18Actions.includes("pay_card"),
            `actions ${ctx.o18Actions}`
          ),
      },
    ],
    [
      "시계 +5일 → 작업 → 오늘 낸 무통장 · 카드 미결제 주문도 자동 취소",
      async () => {
        await staff("clock", { shiftDays: 5 })
        const job = await staff("jobs/expire-transfers")
        const [a, b] = await Promise.all([order(H, ctx.o5), order(H, ctx.o18)])
        return {
          status: 200,
          type: "",
          body: { canceled: job.body.canceled, a: a.status, b: b.status },
        }
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.canceled >= 2 &&
              b.a === "auto_canceled" &&
              b.b === "auto_canceled",
            JSON.stringify(b)
          ),
      },
    ],
    [
      "시계를 실제 시각으로",
      () => staff("clock", {}),
      {
        status: 200,
        see: (b) =>
          check(Math.abs(Date.parse(b.now) - Date.now()) < 60_000, b.now),
      },
    ],
    [
      "무통장 취소 완료 → 환불 대기 → 환불 완료(A12)",
      async () => {
        await staff("staff/orders/or-04/advance", { to: "canceled" })
        const mid = (await order(H, "or-04")).payment.status
        await staff("staff/orders/or-04/advance", { to: "refunded" })
        const end = await order(H, "or-04")
        return {
          status: 200,
          type: "",
          body: { mid, status: end.status, payment: end.payment.status },
        }
      },
      {
        status: 200,
        see: (b) =>
          check(
            same(b, {
              mid: "refund_pending",
              status: "canceled",
              payment: "refunded",
            }),
            JSON.stringify(b)
          ),
      },
    ],
    [
      "환불 완료 뒤 — 환불 금액(주문 합계) · 시각 · 이력 refunded(상태 그대로) · 지난 요청 「완료」 · 환불 계좌 고치기 없음(1.10.0)",
      () => order(H, "or-04").then((b) => ({ status: 200, type: "", body: b })),
      {
        status: 200,
        see: (b) =>
          check(
            b.payment.refundAmount === b.totals.total &&
              Boolean(b.payment.refundedAt) &&
              b.history.at(-1).event === "refunded" &&
              b.history.at(-1).status === "canceled" &&
              b.lastClaim?.kind === "cancel" &&
              b.lastClaim.outcome === "done" &&
              !b.actions.includes("refund_account"),
            `${b.payment.refundAmount}/${b.totals.total} · ${b.payment.refundedAt} · ${JSON.stringify(b.history.at(-1))} · ${JSON.stringify(b.lastClaim)} · ${b.actions}`
          ),
      },
    ],
    [
      "환불 완료 두 번 → 409",
      () => staff("staff/orders/or-04/advance", { to: "refunded" }),
      { status: 409, code: "TRANSITION_NOT_ALLOWED" },
    ],
    [
      "카드 취소 완료 → 결제 취소(PG 취소)",
      async () => {
        await staff("staff/orders/or-05/advance", { to: "canceled" })
        return api(H, "GET", "/api/orders/or-05")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "canceled" &&
              b.payment.status === "canceled" &&
              // 결제 뒤 카드 취소도 환불 칸에(1.10.0 — 환불 대기를 거치지 않음)
              b.payment.refundAmount === b.totals.total &&
              Boolean(b.payment.refundedAt),
            `${b.status} · ${b.payment.status} · 환불 ${b.payment.refundAmount} ${b.payment.refundedAt}`
          ),
      },
    ],
    [
      "상태 전이표 밖(출고 → 출고 준비) → 409",
      () => staff("staff/orders/or-07/advance", { to: "preparing" }),
      { status: 409, code: "TRANSITION_NOT_ALLOWED" },
    ],
    [
      "출고 준비 → 송장 없이 출고 → 400",
      async () => {
        await staff(`staff/orders/${ctx.winner.id}/advance`, {
          to: "preparing",
        })
        return staff(`staff/orders/${ctx.winner.id}/advance`, { to: "shipped" })
      },
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "바로잡기 — 출고 준비 → 결제 완료(v0.7 · CC-10)",
      async () => {
        await staff(`staff/orders/${ctx.winner.id}/advance`, { to: "paid" })
        return api(ctx.winner.user, "GET", `/api/orders/${ctx.winner.id}`)
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "paid" && b.history.at(-1).status === "paid",
            `${b.status} · ${b.history?.map((h) => h.status)}`
          ),
      },
    ],
    [
      "(정리) 다시 출고 준비",
      () => staff(`staff/orders/${ctx.winner.id}/advance`, { to: "preparing" }),
      { status: 204 },
    ],
    [
      "송장 등록 → 출고 · 조회 링크 · 반품 가능",
      async () => {
        await staff(`staff/orders/${ctx.winner.id}/advance`, {
          to: "shipped",
          shipment: { carrier: "CJ대한통운", trackingNo: "123456789012" },
        })
        return api(ctx.winner.user, "GET", `/api/orders/${ctx.winner.id}`)
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "shipped" &&
              b.shipment?.trackingUrl &&
              b.actions.includes("request_return"),
            `${b.status} · ${b.actions}`
          ),
      },
    ],
    [
      "반품 완료 → 환불 대기(A31)",
      async () => {
        await staff("staff/orders/or-06/advance", { to: "returned" })
        return api(H, "GET", "/api/orders/or-06")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "returned" && b.payment.status === "refund_pending",
            `${b.status} · ${b.payment.status}`
          ),
      },
    ],
    [
      "보낸 메일(A16) — 주문 접수 · 견적서 · 입금 확인 · 자동 취소 · 출고 · 취소 · 환불",
      () => api(null, "GET", "/api/review/mails"),
      {
        status: 200,
        see: (b) => {
          const want = [
            "주문을 받았습니다",
            "견적서가 도착했습니다",
            "입금을 확인했습니다",
            "입금 기한이 지나",
            "상품이 출고되었습니다",
            "주문이 취소되었습니다",
            "환불이 끝났습니다",
          ]
          const miss = want.filter((w) => !b.some((m) => m.subject.includes(w)))
          return check(!miss.length, `없음: ${miss.join(" · ")}`)
        },
      },
    ],
    [
      "가입 승인 → 거래처 · 등급 권한",
      async () => {
        await staff(`staff/signups/${PENDING}/decide`, {
          approve: true,
          grade: "A",
        })
        return api(PENDING, "GET", "/api/me")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "approved" &&
              b.grade === "A 등급" &&
              b.permissions.card,
            `${b.status} · ${b.grade}`
          ),
      },
    ],
    [
      "승인 대기가 아닌 계정 결정 → 409",
      () => staff(`staff/signups/${REJECTED}/decide`, { approve: true }),
      { status: 409, code: "TRANSITION_NOT_ALLOWED" },
    ],
    [
      "없는 계정 결정 → 404",
      () => staff("staff/signups/nope/decide", { approve: true }),
      { status: 404, code: "NOT_FOUND" },
    ],
    [
      "담당자 상품별 공급가 → 그 가격 · 지우면 할인가로",
      async () => {
        await staff("staff/prices", {
          productId: "bx-0103",
          accountId: H,
          contractPrice: 20000,
        })
        const a = (await api(H, "GET", "/api/products/bx-0103")).body.price
        await staff("staff/prices", {
          productId: "bx-0103",
          accountId: H,
          contractPrice: null,
        })
        const b = (await api(H, "GET", "/api/products/bx-0103")).body.price
        return {
          status: 200,
          type: "",
          body: [a, b],
        }
      },
      {
        status: 200,
        see: (b) =>
          check(
            same(b, [
              { packPrice: 20000, unitPrice: 666 },
              { packPrice: 24975, unitPrice: 832 },
            ]),
            JSON.stringify(b)
          ),
      },
    ],
    [
      "담은 뒤 기본가가 오르면 — 장바구니 줄 알림 · 제출하면 PRICE_CHANGED(A7)",
      async () => {
        await add(H, [{ productId: "bx-0103", quantity: 2 }])
        const before = (await cart(H)).totals.total
        await staff("staff/prices", { productId: "bx-0103", listPrice: 30000 })
        const c = await cart(H)
        ctx.notice = lineOf(c, "bx-0103")?.notice
        return place(H, { source: { kind: "cart" }, expectedTotal: before })
      },
      {
        status: 409,
        code: "PRICE_CHANGED",
        see: (b) =>
          check(
            ctx.notice === "price_changed" && b.totals?.total > 0,
            `알림 ${ctx.notice}`
          ),
      },
    ],
    [
      "시험 약속 본문 깨짐 → 400",
      () => staff("staff/products", { productId: "bx-0101", moq: 3, step: 2 }),
      { status: 400, code: "BAD_REQUEST" },
    ],

    // ── 동시 요청 · 시간(W3 검토 — 수주 워크플로 W1 「동시 요청 줄」: 여러 번 반복 · 같은 키 동시 · 검수 1-4) ──
    // 앞 줄들이 남긴 장바구니 · 견적함을 비우고 시작한다. 줄마다 만든 주문은 그 줄에서 취소해 뒤 표(계정 — 탈퇴 거절 사유)를 건드리지 않는다
    [
      "(정리) 한빛 · 다온 장바구니 · 견적함 비우기",
      async () => {
        for (const u of [H, D]) {
          for (const l of (await cart(u)).lines)
            await api(u, "POST", `/api/cart/lines/${l.product.id}/remove`)
          const basket = (await api(u, "GET", "/api/quote-basket")).body
          for (const l of basket?.lines ?? [])
            await api(
              u,
              "POST",
              `/api/quote-basket/lines/${l.product.id}/remove`
            )
        }
        return {
          status: 200,
          type: "",
          body: [(await cart(H)).lines.length, (await cart(D)).lines.length],
        }
      },
      { status: 200, see: (b) => check(same(b, [0, 0]), JSON.stringify(b)) },
    ],
    [
      "동시 주문 다섯 번 — 재고 3에 2 + 2가 함께 들어오면 언제나 하나만 성공 · 진 쪽은 재고(A27 · 검수 1-4)",
      async () => {
        const rounds = []
        for (let i = 0; i < 5; i++) {
          await staff("staff/products", { productId: "bx-0105", stock: 3 })
          await add(H, [{ productId: "bx-0105", quantity: 2 }])
          await add(D, [{ productId: "bx-0105", quantity: 2 }])
          const [h, d] = await Promise.all([placeCart(H), placeCart(D)])
          const lose = [h, d].find((r) => r.status !== 201)
          rounds.push(
            `${[h.status, d.status].sort().join("+")}${lose ? ` ${lose.body?.code}` : ""}`
          )
          for (const [u, r] of [
            [H, h],
            [D, d],
          ])
            if (r.status === 201) await act(u, r.body.id, "cancel")
            else await api(u, "POST", "/api/cart/lines/bx-0105/remove")
        }
        return { status: 200, type: "", body: rounds }
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.length === 5 && b.every((r) => r === "201+409 OUT_OF_STOCK"),
            JSON.stringify(b)
          ),
      },
    ],
    [
      "같은 키로 동시에 두 번 제출 — 주문은 하나 · 두 응답이 같다(검수 2-5 · Idempotency-Key)",
      async () => {
        const count = async () =>
          (await api(H, "GET", "/api/orders?size=1")).body.total
        const before = await count()
        await add(H, [{ productId: "bx-0101", quantity: 2 }])
        const body = {
          source: { kind: "cart" },
          expectedTotal: (await cart(H)).totals.total,
          expectedLines: await seenLines(H, { kind: "cart" }), // 두 요청이 같은 본문이어야 같은 키(도우미가 따로 채우면 사이에 장바구니가 비어 422)
        }
        const [a, b] = await Promise.all([
          place(H, body, "k-same-at-once"),
          place(H, body, "k-same-at-once"),
        ])
        const made = (await count()) - before
        const left = (await cart(H)).lines.length
        if (a.status === 201) await act(H, a.body.id, "cancel")
        return {
          status: 200,
          type: "",
          body: {
            statuses: [a.status, b.status],
            same: same(a.body, b.body),
            made,
            left,
          },
        }
      },
      {
        status: 200,
        see: (b) =>
          check(
            same(b.statuses, [201, 201]) &&
              b.same &&
              b.made === 1 &&
              b.left === 0,
            JSON.stringify(b)
          ),
      },
    ],
    [
      "견적 동시 전환 — 같은 견적서로 두 주문을 함께 → 하나만 성공(A8 「견적서 하나에 전환 한 번」 · 검수 1-4)",
      async () => {
        await api(H, "POST", "/api/quote-basket/lines", {
          lines: [{ productId: "bx-0101", quantity: 2 }],
        })
        const q = (await api(H, "POST", "/api/quotes", { memo: null })).body
        await staff(`staff/quotes/${q.id}/offer`, {
          lines: [{ productId: "bx-0101", quotedPackPrice: 20000 }],
          validUntil: new Date(Date.now() + 3 * DAY).toISOString(),
        })
        const total = (await api(H, "GET", `/api/quotes/${q.id}`)).body.totals
          ?.total
        const body = {
          source: { kind: "quote", quoteId: q.id },
          expectedTotal: total,
        }
        const [a, b] = await Promise.all([place(H, body), place(H, body)])
        const win = [a, b].find((r) => r.status === 201)
        const lose = [a, b].find((r) => r !== win)
        if (win) await act(H, win.body.id, "cancel")
        return {
          status: 200,
          type: "",
          body: {
            statuses: [a.status, b.status].sort(),
            code: lose?.body?.code,
          },
        }
      },
      {
        status: 200,
        see: (b) =>
          check(
            same(b.statuses, [201, 409]) &&
              b.code === "QUOTE_ALREADY_CONVERTED",
            JSON.stringify(b)
          ),
      },
    ],
    [
      "견적 유효기한이 지나면(시계 +2일) — 조회 때 기한 지남 · 전환 불가 · 주문하면 QUOTE_EXPIRED(A8 · 조회 때 계산)",
      async () => {
        await api(H, "POST", "/api/quote-basket/lines", {
          lines: [{ productId: "bx-0101", quantity: 2 }],
        })
        const q = (await api(H, "POST", "/api/quotes", { memo: null })).body
        await staff(`staff/quotes/${q.id}/offer`, {
          lines: [{ productId: "bx-0101", quotedPackPrice: 20000 }],
          validUntil: new Date(Date.now() + DAY).toISOString(),
        })
        const fresh = (await api(H, "GET", `/api/quotes/${q.id}`)).body
        await staff("clock", { shiftDays: 2 })
        const later = (await api(H, "GET", `/api/quotes/${q.id}`)).body
        const r = await place(H, {
          source: { kind: "quote", quoteId: q.id },
          expectedTotal: fresh.totals?.total ?? 0,
        })
        await staff("clock", {})
        return {
          status: 200,
          type: "",
          body: {
            before: [fresh.status, fresh.canConvert],
            after: [later.status, later.canConvert],
            code: r.body?.code,
          },
        }
      },
      {
        status: 200,
        see: (b) =>
          check(
            same(b.before, ["offered", true]) &&
              same(b.after, ["expired", false]) &&
              b.code === "QUOTE_EXPIRED",
            JSON.stringify(b)
          ),
      },
    ],
    [
      "R22 — 주문 뒤 상품별 공급가 · 할인율 · 기본가를 바꿔도 그 주문의 줄 단가 · 합계는 그대로 · 장바구니는 새 가격(A7 · A37)",
      async () => {
        await add(H, [{ productId: "bx-0101", quantity: 2 }])
        const o = (await placeCart(H)).body
        const frozen = (x) => ({
          lines: x.lines.map((l) => [l.productId, l.packPrice, l.lineTotal]),
          totals: x.totals,
        })
        const before = frozen(o)
        await staff("staff/prices", {
          productId: "bx-0101",
          accountId: H,
          contractPrice: 25000,
        })
        await staff("staff/prices", {
          productId: "bx-0101",
          accountId: H,
          discountRate: 0.2,
        })
        await staff("staff/prices", { productId: "bx-0101", listPrice: 30000 })
        const after = frozen(await order(H, o.id))
        const now = (await api(H, "GET", "/api/products/bx-0101")).body.price
        await staff("staff/prices", {
          productId: "bx-0101",
          accountId: H,
          contractPrice: 21600,
          discountRate: 0.075,
        })
        await staff("staff/prices", { productId: "bx-0101", listPrice: 24000 })
        await act(H, o.id, "cancel")
        return {
          status: 200,
          type: "",
          body: { same: same(before, after), before, now },
        }
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.same &&
              b.before.lines[0][1] === 21600 &&
              b.now?.packPrice === 25000,
            JSON.stringify(b)
          ),
      },
    ],
    [
      "다른 창에서 — 거래처 바로 취소와 담당자 입금 확인이 함께 → 하나만 성공(검수 1-4 · 브라우저 점검 8)",
      async () => {
        await add(H, [{ productId: "bx-0101", quantity: 2 }])
        const o = (await placeCart(H)).body
        const [c, t] = await Promise.all([
          act(H, o.id, "cancel"),
          staff(`staff/orders/${o.id}/confirm-transfer`),
        ])
        const after = (await order(H, o.id)).status
        if (after === "paid") {
          await act(H, o.id, "cancel-request", {
            reason: "정리",
            refundAccount: REFUND,
          })
          await staff(`staff/orders/${o.id}/advance`, { to: "canceled" })
          await staff(`staff/orders/${o.id}/advance`, { to: "refunded" })
        }
        return {
          status: 200,
          type: "",
          body: { cancel: c.status, confirm: t.status, after },
        }
      },
      {
        status: 200,
        see: (b) =>
          check(
            (b.cancel === 200 && b.confirm === 409 && b.after === "canceled") ||
              (b.cancel === 409 && b.confirm === 204 && b.after === "paid"),
            JSON.stringify(b)
          ),
      },
    ],
  ]
}
