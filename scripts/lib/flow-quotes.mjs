// 기능 게이트의 API 판정 표 — 견적 1.10.0(UW-22): 거절 · 거둠 · 담당자 답 · 차수 · 앞 판 합계 · 취소된 견적 주문 뒤 되살림
//   + 1.11.0(UW-23): 같은 품목으로 다시 요청(requoteQuote · 6 가) · 견적서 판 기록(offers · 8) · 주문 목록의 견적(OrderSummary.quoteId · 9)
//   + 1.12.0(UW-24): 견적함 줄 알림 notice(계약 1.12.0 변경안 2절 나)
//   — 근거 계약 1.11.0 변경안 1절 최소안(한 줄이라도 걸리면 통째로 거절 · 견적 하나에 한 번). 새 상태는 고정 데이터가 아니라 이 표의 흐름 안에서 만든다
// check-flow.mjs가 단위 2 표(flow-commerce) 뒤에 잇는다. 줄 모양은 같다: [이름, 요청, 기대] — 기대 { status, code?, see?, covers? }
// 근거: 계약 withdrawQuote · QuoteStatus · QuoteSummary · QuoteDetail · OrderRejectionCode 설명 · 계약 1.10.0 변경안 4절 · 결정 ⑧
// 목 데이터(lib/mock/fixtures/build.mjs): qt-01 요청됨 · qt-05 도착(품목 판매 중지) · qt-06 거절(사유) · qt-07 다시 보낸 견적서(2차 · 답) · qt-08 거둠
//   앞 표(flow-commerce)는 qt-01 · qt-05로 주문 거절만 보고 상태를 바꾸지 않는다 — 이 표가 qt-01을 거둔다
const H = "acc-hanbit"
const D = "acc-dawon"
const SHIP = {
  receiver: "김하나",
  phone: "010-0000-0001",
  zip: "10010",
  address: "경기도 김포시 견본로 12",
  detail: null,
}
const DAY = 86_400_000
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** api(user, method, url, body, key, raw) — check-flow의 요청 함수 */
export function quoteRows(api) {
  const ctx = {}
  const check = (ok, why) => (ok ? true : why)
  const staff = (path, body) => api(null, "POST", `/api/review/${path}`, body)
  const quote = async (id) => (await api(H, "GET", `/api/quotes/${id}`)).body
  const withdraw = (u, id, key) =>
    api(u, "POST", `/api/quotes/${id}/withdraw`, undefined, key)
  const requote = (u, id, body, key) =>
    api(u, "POST", `/api/quotes/${id}/requote`, body ?? { memo: null }, key)
  // 견적서로 주문 — 화면이 본 줄 · 합계는 그때 견적서로 · 약관은 지금 판(계약 1.10.0 R07 — 동의 필수)
  const placeQuote = async (id, key) => {
    const q = await quote(id)
    const docs = (await api(H, "GET", "/api/settings")).body?.documents ?? []
    return api(
      H,
      "POST",
      "/api/orders",
      {
        source: { kind: "quote", quoteId: id },
        shipping: SHIP,
        payMethod: "transfer",
        expectedTotal: q.totals?.total ?? 0,
        expectedLines: q.lines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          packPrice: l.quotedPackPrice ?? 0,
        })),
        agreements: docs.map((d) => ({ doc: d.doc, version: d.version })),
      },
      key
    )
  }

  return [
    // ── 거절 · 거둠이 보인다(9-① · 9-③) ──
    [
      "견적 내역 — 거절 거르기",
      () => api(H, "GET", "/api/quotes?status=rejected"),
      {
        status: 200,
        see: (b) =>
          check(
            same(
              b.items.map((q) => q.id),
              ["qt-06"]
            ) && b.items[0].total === null,
            b.items.map((q) => q.id).join(",")
          ),
      },
    ],
    [
      "견적 내역 — 거둠 거르기",
      () => api(H, "GET", "/api/quotes?status=withdrawn"),
      {
        status: 200,
        see: (b) =>
          check(
            same(
              b.items.map((q) => q.id),
              ["qt-08"]
            ),
            b.items.map((q) => q.id).join(",")
          ),
      },
    ],
    [
      "거절 견적 상세 — 거절 사유 · 견적서 없음 · 전환 불가 · 품목 알림 없음",
      () => api(H, "GET", "/api/quotes/qt-06"),
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "rejected" &&
              typeof b.rejectReason === "string" &&
              b.rejectReason.length > 0 &&
              b.reply === null &&
              b.revision === 0 &&
              b.offeredAt === null &&
              b.totals === null &&
              !b.canConvert &&
              b.lines.every((l) => l.notice === "none"),
            `${b.status} · ${b.rejectReason} · ${b.canConvert} · ${b.lines?.map((l) => l.notice)}`
          ),
      },
    ],
    [
      "거절 견적으로 주문 → 409 QUOTE_NOT_OFFERED(계약 1.10.0 — 새 코드 없음)",
      () => placeQuote("qt-06"),
      { status: 409, code: "QUOTE_NOT_OFFERED" },
    ],
    [
      "거둔 견적으로 주문 → 409 QUOTE_NOT_OFFERED",
      () => placeQuote("qt-08"),
      { status: 409, code: "QUOTE_NOT_OFFERED" },
    ],

    // ── 다시 보낸 견적서 · 담당자 답(왕복-16 · 9-②) ──
    [
      "다시 보낸 견적서 — 차수 2 · 앞 판 합계 · 보낸 때 · 담당자 답",
      () => api(H, "GET", "/api/quotes/qt-07"),
      {
        status: 200,
        see: (b) => {
          ctx.q7 = b.totals?.total
          return check(
            b.status === "offered" &&
              b.revision === 2 &&
              b.previousTotal === 552_200 &&
              b.totals?.total === 522_500 &&
              typeof b.offeredAt === "string" &&
              Date.parse(b.offeredAt) > Date.parse(b.requestedAt) &&
              typeof b.reply === "string" &&
              b.rejectReason === null &&
              b.canConvert,
            `${b.revision} · ${b.previousTotal} · ${b.totals?.total} · ${b.offeredAt} · ${b.reply}`
          )
        },
      },
    ],
    [
      "견적 내역 요약에도 차수 · 앞 판 합계 · 보낸 때(요청됨은 0 · null)",
      () => api(H, "GET", "/api/quotes?size=48"),
      {
        status: 200,
        see: (b) => {
          const q7 = b.items.find((q) => q.id === "qt-07")
          const q1 = b.items.find((q) => q.id === "qt-01")
          const q2 = b.items.find((q) => q.id === "qt-02")
          return check(
            q7?.revision === 2 &&
              q7.previousTotal === 552_200 &&
              q7.offeredAt !== null &&
              q1?.revision === 0 &&
              q1.offeredAt === null &&
              q1.previousTotal === null &&
              q2?.revision === 1 &&
              q2.previousTotal === null,
            JSON.stringify(
              [q7, q1, q2].map(
                (q) => q && [q.id, q.revision, q.previousTotal, q.offeredAt]
              )
            )
          )
        },
      },
    ],
    [
      "담당자가 견적서를 다시 보냄(답 포함 · qt-05) → 차수 1 → 2 · 앞 판 합계 = 직전 합계 · 답은 앞뒤 공백을 뗀다",
      async () => {
        const before = await quote("qt-05")
        ctx.q5before = [before.revision, before.totals?.total]
        const r = await staff("staff/quotes/qt-05/offer", {
          lines: [
            { productId: "tp-0301", quotedPackPrice: 35000 },
            { productId: "tp-0299", quotedPackPrice: 34000 },
          ],
          validUntil: new Date(Date.now() + 10 * DAY).toISOString(),
          reply: "  수량을 보고 한 번 더 내렸습니다.  ",
        })
        if (r.status !== 204) return r
        return api(H, "GET", "/api/quotes/qt-05")
      },
      {
        status: 200,
        see: (b) =>
          check(
            same(ctx.q5before, [1, 1_177_000]) &&
              b.status === "offered" &&
              b.revision === 2 &&
              b.previousTotal === 1_177_000 &&
              b.reply === "수량을 보고 한 번 더 내렸습니다." &&
              b.totals?.subtotal === 20 * 35000 + 10 * 34000,
            `앞 ${ctx.q5before} · ${b.revision} · ${b.previousTotal} · ${b.reply} · ${b.totals?.subtotal}`
          ),
      },
    ],
    [
      "답 1,001자 → 400",
      () =>
        staff("staff/quotes/qt-05/offer", {
          lines: [
            { productId: "tp-0301", quotedPackPrice: 35000 },
            { productId: "tp-0299", quotedPackPrice: 34000 },
          ],
          validUntil: new Date(Date.now() + 7 * DAY).toISOString(),
          reply: "가".repeat(1001),
        }),
      { status: 400, code: "BAD_REQUEST" },
    ],

    // ── 견적 요청 거두기(withdrawQuote · 9-③) ──
    [
      "손님 거두기 → 401",
      () => withdraw("guest", "qt-01"),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "남의 견적 거두기 → 404",
      () => withdraw(D, "qt-01"),
      { status: 404, code: "NOT_FOUND" },
    ],
    [
      "견적서가 온 견적 거두기 → 409 QUOTE_CLOSED",
      () => withdraw(H, "qt-05"),
      { status: 409, code: "QUOTE_CLOSED" },
    ],
    [
      "거절된 견적 거두기 → 409 QUOTE_CLOSED",
      () => withdraw(H, "qt-06"),
      { status: 409, code: "QUOTE_CLOSED" },
    ],
    [
      "요청됨 견적 거두기 → 200 withdrawn · 견적서 없음",
      () => withdraw(H, "qt-01", "k-quote-withdraw"),
      {
        status: 200,
        see: (b) =>
          check(
            b.id === "qt-01" &&
              b.status === "withdrawn" &&
              !b.canConvert &&
              b.lines.every((l) => l.notice === "none"),
            `${b.status} · ${b.canConvert}`
          ),
      },
    ],
    [
      "같은 키로 다시 거두기 → 처음 응답 그대로(200)",
      () => withdraw(H, "qt-01", "k-quote-withdraw"),
      {
        status: 200,
        see: (b) => check(b.status === "withdrawn", b.status),
      },
    ],
    [
      "새 키로 다시 거두기 → 409 QUOTE_CLOSED(이미 거둠)",
      () => withdraw(H, "qt-01"),
      { status: 409, code: "QUOTE_CLOSED" },
    ],
    [
      "거둔 견적에 담당자 견적서 → 409(시험 약속 — 거절 · 거둠은 보내지 않는다)",
      () =>
        staff("staff/quotes/qt-01/offer", {
          lines: [
            { productId: "bx-0103", quotedPackPrice: 24000 },
            { productId: "bx-0105", quotedPackPrice: 30000 },
          ],
          validUntil: new Date(Date.now() + 7 * DAY).toISOString(),
        }),
      { status: 409, code: "TRANSITION_NOT_ALLOWED" },
    ],
    [
      "진행 중 견적 수(내 거래) — 거둔 · 거절 견적은 세지 않는다(그때 목록의 요청됨 · 도착 수와 같다)",
      async () => {
        const all = (await api(H, "GET", "/api/quotes?size=48")).body.items
        ctx.progress = all.filter((q) =>
          ["requested", "offered"].includes(q.status)
        ).length
        ctx.closed = all.filter((q) =>
          ["rejected", "withdrawn"].includes(q.status)
        ).length
        return api(H, "GET", "/api/me/summary")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.quotesInProgress === ctx.progress && ctx.closed === 3,
            `${b.quotesInProgress}(기대 ${ctx.progress}) · 거절 · 거둠 ${ctx.closed}(기대 3)`
          ),
      },
    ],

    // ── 취소된 견적 주문 뒤 같은 견적으로 다시 주문(9-⑤ · 결정 ⑧) ──
    [
      "다시 보낸 견적서(qt-07)로 무통장 주문 → 201 · 견적 전환",
      async () => {
        const r = await placeQuote("qt-07", "k-q7-order-1")
        ctx.q7order = r.body?.id
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.priceSource === "quote" &&
              b.quoteId === "qt-07" &&
              b.total === ctx.q7,
            `${b.priceSource} · ${b.quoteId} · ${b.total}`
          ),
      },
    ],
    [
      "전환된 qt-07 — converted · 주문 id · 다시 주문 → 409 QUOTE_ALREADY_CONVERTED",
      async () => {
        const q = await quote("qt-07")
        ctx.q7converted = q.status === "converted" && q.orderId === ctx.q7order
        return placeQuote("qt-07")
      },
      {
        status: 409,
        code: "QUOTE_ALREADY_CONVERTED",
        see: () =>
          check(ctx.q7converted, "전환 뒤 견적이 converted · 주문 id가 아니다"),
      },
    ],
    [
      "그 주문 바로 취소 → 견적은 견적서 보냄으로 · 주문 id null · 다시 전환 가능",
      async () => {
        const c = await api(H, "POST", `/api/orders/${ctx.q7order}/cancel`)
        if (c.status !== 200) return c
        return api(H, "GET", "/api/quotes/qt-07")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.status === "offered" &&
              b.orderId === null &&
              b.canConvert &&
              b.revision === 2,
            `${b.status} · ${b.orderId} · ${b.canConvert}`
          ),
      },
    ],
    [
      "견적 내역 — 되살아난 견적은 도착 거르기에 · 전환 거르기에 없음",
      async () => {
        const conv = (
          await api(H, "GET", "/api/quotes?status=converted&size=48")
        ).body
        ctx.q7inConverted = conv.items.some((q) => q.id === "qt-07")
        return api(H, "GET", "/api/quotes?status=offered&size=48")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.items.some((q) => q.id === "qt-07") && !ctx.q7inConverted,
            `도착에 ${b.items.some((q) => q.id === "qt-07")} · 전환에 ${ctx.q7inConverted}`
          ),
      },
    ],
    [
      "같은 견적으로 다시 주문 → 201(QUOTE_ALREADY_CONVERTED는 취소되지 않은 주문이 있을 때만)",
      async () => {
        const r = await placeQuote("qt-07", "k-q7-order-2")
        ctx.q7order2 = r.body?.id
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.quoteId === "qt-07" && b.id !== ctx.q7order,
            `${b.quoteId} · ${b.id}`
          ),
      },
    ],
    [
      "(정리) 두 번째 주문도 바로 취소 — 뒤 표(탈퇴 · 진행 중 주문)에 남기지 않는다",
      () => api(H, "POST", `/api/orders/${ctx.q7order2}/cancel`),
      { status: 200 },
    ],

    // ── 주문 목록의 견적(1.11.0 · 9 — OrderSummary.quoteId) ──
    [
      "주문 목록 — 견적 주문은 quoteId(or-15 → qt-03 · 취소된 qt-07 주문도 남음) · 장바구니 주문은 null · 줄마다 상세의 quoteId와 같음",
      async () => {
        const r = await api(H, "GET", "/api/orders?size=48")
        ctx.detailQuote = Object.fromEntries(
          await Promise.all(
            (r.body?.items ?? []).map(async (o) => [
              o.id,
              (await api(H, "GET", `/api/orders/${o.id}`)).body?.quoteId,
            ])
          )
        )
        return r
      },
      {
        status: 200,
        see: (b) => {
          const of = (id) => b.items.find((o) => o.id === id)
          return check(
            of("or-15")?.quoteId === "qt-03" &&
              of(ctx.q7order)?.quoteId === "qt-07" &&
              of(ctx.q7order2)?.quoteId === "qt-07" &&
              b.items.some((o) => o.quoteId === null) &&
              b.items.every((o) => o.quoteId === ctx.detailQuote[o.id]),
            JSON.stringify(
              b.items.map((o) => [o.id, o.quoteId, ctx.detailQuote[o.id]])
            )
          )
        },
      },
    ],

    // ── 견적서 판 기록(1.11.0 · 8 — QuoteDetail.offers) ──
    [
      "견적서 판 기록 — 요청됨 · 거절 · 거둠은 빈 배열",
      async () => {
        const [a, b, c] = await Promise.all(
          ["qt-01", "qt-06", "qt-08"].map((id) => quote(id))
        )
        return { status: 200, body: { a, b, c } }
      },
      {
        status: 200,
        see: (b) =>
          check(
            [b.a, b.b, b.c].every(
              (q) => Array.isArray(q?.offers) && q.offers.length === 0
            ),
            [b.a, b.b, b.c].map((q) => q?.offers?.length).join(",")
          ),
      },
    ],
    [
      "견적서 판 기록 — 목 데이터 2차(qt-07): 최근 판부터 · 지금 판 = 지금 합계 · 답 · 앞 판 = 앞 판 합계 · 답 없음 · 보낸 때 모름",
      () => api(H, "GET", "/api/quotes/qt-07"),
      {
        status: 200,
        see: (b) => {
          const [now, prev] = b.offers ?? []
          return check(
            b.offers?.length === 2 &&
              now.no === 2 &&
              prev.no === 1 &&
              now.total === b.totals?.total &&
              now.reply === b.reply &&
              typeof now.reply === "string" &&
              now.sentAt === b.offeredAt &&
              now.validUntil === b.validUntil &&
              prev.total === 552_200 &&
              prev.reply === null &&
              prev.sentAt === null &&
              same(
                now.lines.map((l) => [l.productId, l.quotedPackPrice]),
                b.lines.map((l) => [l.productId, l.quotedPackPrice])
              ) &&
              !("sentBy" in now),
            JSON.stringify(b.offers)
          )
        },
      },
    ],
    [
      "견적서 판 기록 — 이 표가 다시 보낸 qt-05: 새 판에 새 답 · 앞 판은 앞 단가 · 답 없음",
      () => api(H, "GET", "/api/quotes/qt-05"),
      {
        status: 200,
        see: (b) => {
          const [now, prev] = b.offers ?? []
          return check(
            b.offers?.length === 2 &&
              now.no === 2 &&
              now.reply === "수량을 보고 한 번 더 내렸습니다." &&
              now.total === b.totals?.total &&
              typeof now.sentAt === "string" &&
              same(
                now.lines.map((l) => l.quotedPackPrice),
                [35000, 34000]
              ) &&
              prev.no === 1 &&
              prev.total === 1_177_000 &&
              prev.reply === null &&
              same(
                prev.lines.map((l) => l.quotedPackPrice),
                [36000, 35000]
              ),
            JSON.stringify(b.offers)
          )
        },
      },
    ],

    // ── 같은 품목으로 다시 요청(1.11.0 · 6 가 — requoteQuote) ──
    [
      "다시 요청할 수 있는 견적 — 거절(qt-06) · 거둠(qt-08) · 기한 지남(qt-04)은 canRequote · 진행 중(qt-02) · 전환(qt-03)은 아님 · 이전 · 다음 견적 없음",
      async () => {
        const all = await Promise.all(
          ["qt-06", "qt-08", "qt-04", "qt-02", "qt-03"].map((id) => quote(id))
        )
        return { status: 200, body: all }
      },
      {
        status: 200,
        see: (b) =>
          check(
            same(
              b.map((q) => [q.status, q.canRequote]),
              [
                ["rejected", true],
                ["withdrawn", true],
                ["expired", true],
                ["offered", false],
                ["converted", false],
              ]
            ) &&
              b.every((q) => q.previousQuote === null && q.nextQuote === null),
            JSON.stringify(b.map((q) => [q.id, q.status, q.canRequote]))
          ),
      },
    ],
    [
      "손님 다시 요청 → 401",
      () => requote("guest", "qt-06"),
      { status: 401, code: "UNAUTHORIZED" },
    ],
    [
      "남의 견적 다시 요청 → 404",
      () => requote(D, "qt-06"),
      { status: 404, code: "NOT_FOUND" },
    ],
    [
      "메모 501자 → 400",
      () => requote(H, "qt-06", { memo: "가".repeat(501) }),
      { status: 400, code: "BAD_REQUEST" },
    ],
    [
      "견적서가 유효한 견적(qt-02) 다시 요청 → 409 NOT_REQUOTABLE",
      () => requote(H, "qt-02"),
      { status: 409, code: "NOT_REQUOTABLE" },
    ],
    [
      "전환된 견적(qt-03) 다시 요청 → 409 NOT_REQUOTABLE",
      () => requote(H, "qt-03"),
      { status: 409, code: "NOT_REQUOTABLE" },
    ],
    [
      "거절 견적(qt-06) 다시 요청 → 201 새 견적(새 번호 · 요청됨 · 차수 0 · 같은 품목 · 수량 · 메모 · 이전 견적) · 견적함 그대로",
      async () => {
        const old = await quote("qt-06")
        ctx.q6lines = old.lines.map((l) => [l.productId, l.quantity])
        ctx.basketBefore = (await api(H, "GET", "/api/quote-basket")).body
        const r = await requote(
          H,
          "qt-06",
          { memo: "  같은 품목으로 다시 부탁드립니다.  " },
          "k-requote-6"
        )
        ctx.rq6 = r.body?.id
        ctx.rq6number = r.body?.number
        ctx.basketAfter = (await api(H, "GET", "/api/quote-basket")).body
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.id !== "qt-06" &&
              b.number !== "" &&
              b.status === "requested" &&
              b.revision === 0 &&
              b.offers.length === 0 &&
              b.totals === null &&
              b.memo === "같은 품목으로 다시 부탁드립니다." &&
              same(
                b.lines.map((l) => [l.productId, l.quantity]),
                ctx.q6lines
              ) &&
              b.previousQuote?.id === "qt-06" &&
              b.previousQuote.status === "rejected" &&
              b.nextQuote === null &&
              !b.canRequote &&
              same(ctx.basketBefore, ctx.basketAfter),
            `${b.id} · ${b.status} · ${JSON.stringify(b.previousQuote)} · ${b.memo} · 견적함 같음 ${same(ctx.basketBefore, ctx.basketAfter)}`
          ),
      },
    ],
    [
      "같은 키로 다시 보내기 → 처음 응답 그대로(같은 새 견적)",
      () =>
        requote(
          H,
          "qt-06",
          { memo: "  같은 품목으로 다시 부탁드립니다.  " },
          "k-requote-6"
        ),
      {
        status: 201,
        see: (b) => check(b.id === ctx.rq6, `${b.id}(기대 ${ctx.rq6})`),
      },
    ],
    [
      "새 키로 두 번째 다시 요청 → 409 NOT_REQUOTABLE + nextQuoteId(견적 하나에 한 번)",
      () => requote(H, "qt-06", { memo: null }, "k-requote-6b"),
      {
        status: 409,
        code: "NOT_REQUOTABLE",
        see: (b) =>
          check(b.nextQuoteId === ctx.rq6, `${b.nextQuoteId}(기대 ${ctx.rq6})`),
      },
    ],
    [
      "원래 견적(qt-06) — 다음 견적 · canRequote 없음",
      () => api(H, "GET", "/api/quotes/qt-06"),
      {
        status: 200,
        see: (b) =>
          check(
            b.nextQuote?.id === ctx.rq6 &&
              b.nextQuote.number === ctx.rq6number &&
              b.nextQuote.status === "requested" &&
              b.previousQuote === null &&
              !b.canRequote,
            `${JSON.stringify(b.nextQuote)} · ${b.canRequote}`
          ),
      },
    ],
    [
      "견적 내역 — 새 견적이 요청됨 거르기에",
      () => api(H, "GET", "/api/quotes?status=requested&size=48"),
      {
        status: 200,
        see: (b) =>
          check(
            b.items.some((q) => q.id === ctx.rq6),
            b.items.map((q) => q.id).join(",")
          ),
      },
    ],
    [
      "판매 중지된 품목이 든 거둔 견적(qt-08 · lb-0640) 다시 요청 → 409 LINE_UNAVAILABLE(통째로 · 새 견적 없음)",
      async () => {
        const off = await staff("staff/products", {
          productId: "lb-0640",
          discontinued: true,
        })
        if (off.status !== 204) return off
        ctx.countBefore = (
          await api(H, "GET", "/api/quotes?size=48")
        ).body.total
        const r = await requote(H, "qt-08")
        ctx.countAfter = (await api(H, "GET", "/api/quotes?size=48")).body.total
        ctx.q8 = await quote("qt-08")
        await staff("staff/products", {
          productId: "lb-0640",
          discontinued: false,
        })
        return r
      },
      {
        status: 409,
        code: "LINE_UNAVAILABLE",
        see: () =>
          check(
            ctx.countBefore === ctx.countAfter &&
              ctx.q8.nextQuote === null &&
              ctx.q8.canRequote,
            `견적 수 ${ctx.countBefore} → ${ctx.countAfter} · ${JSON.stringify(ctx.q8.nextQuote)}`
          ),
      },
    ],
    [
      "최소 주문 수량이 바뀐 기한 지난 견적(qt-04 · lb-0601 20 < 30) 다시 요청 → 409 QTY_RULE(수량을 몰래 바꾸지 않음)",
      async () => {
        const up = await staff("staff/products", {
          productId: "lb-0601",
          moq: 30,
          step: 1,
        })
        if (up.status !== 204) return up
        const r = await requote(H, "qt-04")
        await staff("staff/products", { productId: "lb-0601", moq: 1, step: 1 })
        return r
      },
      { status: 409, code: "QTY_RULE" },
    ],
    [
      "기준을 되돌린 뒤 기한 지난 견적(qt-04) 다시 요청 → 201 · 이전 견적은 기한 지남",
      async () => {
        const r = await requote(H, "qt-04", { memo: null }, "k-requote-4")
        ctx.rq4 = r.body?.id
        return r
      },
      {
        status: 201,
        see: (b) =>
          check(
            b.previousQuote?.id === "qt-04" &&
              b.previousQuote.status === "expired" &&
              b.memo === null &&
              b.lines.length === 1 &&
              b.lines[0].quantity === 20,
            JSON.stringify([b.previousQuote, b.memo, b.lines?.length])
          ),
      },
    ],
    [
      "다시 요청된 기한 지난 견적(qt-04)에 담당자 견적서 → 409(닫힌 견적 — 같은 품목의 견적 두 건이 살아 있지 않게)",
      () =>
        staff("staff/quotes/qt-04/offer", {
          lines: [{ productId: "lb-0601", quotedPackPrice: 22000 }],
          validUntil: new Date(Date.now() + 7 * DAY).toISOString(),
        }),
      { status: 409, code: "TRANSITION_NOT_ALLOWED" },
    ],
    [
      "(정리) 다시 요청한 새 견적 둘을 거둠 — 뒤 표(진행 중 견적 수)에 남기지 않는다",
      async () => {
        const a = await withdraw(H, ctx.rq6)
        if (a.status !== 200) return a
        return withdraw(H, ctx.rq4)
      },
      { status: 200 },
    ],
    // ── 1.12.0(UW-24): 견적함 줄 알림 notice(나 · 6차 고침 10) — 장바구니와 같은 차례 unavailable → qty_rule → stock_short · price_changed 없음 ──
    //   bx-0101(목 데이터 최소 2 · 단위 1 · 재고 400)을 견적함에 2묶음 담고 담당자 동작으로 상태를 바꿔 본 뒤 되돌린다
    [
      "견적함 줄 알림 — 담은 줄 none · 모든 줄에 notice(목 데이터 줄도)",
      async () => {
        const r = await api(
          H,
          "POST",
          "/api/quote-basket/lines",
          {
            lines: [{ productId: "bx-0101", quantity: 2 }],
          },
          "k-basket-notice-1"
        )
        if (r.status !== 200) return r
        return api(H, "GET", "/api/quote-basket")
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.lines.every((l) =>
              ["none", "unavailable", "qty_rule", "stock_short"].includes(
                l.notice
              )
            ) &&
              b.lines.find((l) => l.product.id === "bx-0101")?.notice ===
                "none",
            JSON.stringify(b.lines.map((l) => [l.product.id, l.notice]))
          ),
      },
    ],
    [
      "견적함 줄 알림 — 재고가 수량보다 적음 → stock_short(견적 요청은 막지 않음 — 알림만)",
      async () => {
        await staff("staff/products", { productId: "bx-0101", stock: 1 })
        const r = await api(H, "GET", "/api/quote-basket")
        await staff("staff/products", { productId: "bx-0101", stock: 400 })
        return r
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.lines.find((l) => l.product.id === "bx-0101")?.notice ===
              "stock_short",
            JSON.stringify(b.lines.map((l) => [l.product.id, l.notice]))
          ),
      },
    ],
    [
      "견적함 줄 알림 — 최소 주문 수량을 올림 → qty_rule · 재고도 모자라면 앞의 것(qty_rule)",
      async () => {
        await staff("staff/products", {
          productId: "bx-0101",
          moq: 50,
          step: 1,
          stock: 1,
        })
        const r = await api(H, "GET", "/api/quote-basket")
        await staff("staff/products", {
          productId: "bx-0101",
          moq: 2,
          step: 1,
          stock: 400,
        })
        return r
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.lines.find((l) => l.product.id === "bx-0101")?.notice ===
              "qty_rule",
            JSON.stringify(b.lines.map((l) => [l.product.id, l.notice]))
          ),
      },
    ],
    [
      "견적함 줄 알림 — 판매 중지 · 수량 규칙이 겹치면 unavailable",
      async () => {
        await staff("staff/products", {
          productId: "bx-0101",
          discontinued: true,
          moq: 50,
          step: 1,
        })
        const r = await api(H, "GET", "/api/quote-basket")
        await staff("staff/products", {
          productId: "bx-0101",
          discontinued: false,
          moq: 2,
          step: 1,
        })
        return r
      },
      {
        status: 200,
        see: (b) =>
          check(
            b.lines.find((l) => l.product.id === "bx-0101")?.notice ===
              "unavailable",
            JSON.stringify(b.lines.map((l) => [l.product.id, l.notice]))
          ),
      },
    ],
    [
      "(정리) 견적함에서 bx-0101 빼기 — 뒤 표에 남기지 않는다",
      () => api(H, "POST", "/api/quote-basket/lines/bx-0101/remove"),
      { status: 200 },
    ],
  ]
}
