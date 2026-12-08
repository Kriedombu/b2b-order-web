// 목 데이터 점검 — 목 데이터가 계약의 값 · 화면 상태를 모두 내는지, 가격 · 보이는 상품을 따로 계산해 센다 (backlog 13 · B40)
//   1. 생성기와 같은가 — lib/mock/fixtures/build.mjs의 build() 결과 = data.json(손으로 고치면 실패)
//   2. 무결성 — id · 이메일 · 사업자번호 겹침 · 참조(분류 · 판매 가능 상품 · 상품별 공급가 · 등급) · 사업자번호 검증 숫자 ·
//      MOQ는 주문 단위의 배수(A6 — 아니면 MOQ 그대로 담을 수 없다) · 할인율 0 이상 1 미만 · 배너 주소는 사이트 안
//   3. 계약 값 — 계정 상태 · 재고 수준 · 가격 근거 · 상품 거절 코드가 목 데이터에서 모두 나오는가(가격은 목(lib/mock/service.ts)과 같은
//      규칙(A5 · A38)을 여기서 따로 계산한다). 계약에 값을 더하면 데이터도 더해야 한다
//   3-1. 주문 · 견적(W1 단위 2) — 주문 상태 · 결제 상태 · 견적 상태 · 장바구니 알림이 모두 나오는가 · 이력이 상태 전이(A41)대로인가 ·
//      결제 상태가 주문 상태와 맞는가(A12 · A31 · A39) · 금액 끝수(A38) · 얼린 줄이 상품과 맞는가(A37) · 견적 ↔ 전환 주문 서로 가리킴
//   4. 이야기 — 끝수 버림 · 판매 중지 · 반품 불가 · 신상품 · 추천 · 두 쪽 넘는 목록 · 긴 이름 · 권한이 다른 거래처 ·
//      입금 기한 안 · 지남 · 반품 기한 안 · 지남 · 반품 불가 주문 · 지금과 다른 고정 단가 · 견적 품목 판매 중지 · 공지 두 쪽
// 사용: pnpm check:fixtures (서버 없이 돈다 — gate에 들어 있다). 데이터를 바꾸려면 build.mjs를 고치고 pnpm fixtures:build
// 시각은 「목 서버가 처음 뜬 때부터 며칠」(음수 = 과거) — 기한은 lib/mock/store.ts의 endOfKstDay(그 한국 날짜 + N일 24:00)와 같은 셈으로 넉넉하게 본다
import { existsSync, readFileSync, readdirSync } from "node:fs"

import {
  IMAGE_SPECS,
  bizNo,
  build,
  serialize,
} from "../lib/mock/fixtures/build.mjs"

const FIXTURE = new URL("../lib/mock/fixtures/data.json", import.meta.url)
const CONTRACT = new URL("../contract/openapi.yaml", import.meta.url)
const PAGE_SIZE = 12 // 계약 listProducts size 기본값
const failures = []
const fail = (m) => failures.push(m)

// ── 1. 생성기와 같은가 ──────────────────────────────────────
const text = readFileSync(FIXTURE, "utf8")
if (text !== serialize(build()))
  fail(
    "data.json이 생성기(build.mjs) 결과와 다르다 — 손으로 고치지 말고 build.mjs를 고친 뒤 pnpm fixtures:build"
  )
const D = JSON.parse(text)

// ── 계약의 enum — components.schemas.<이름>의 `enum: [a, b]` 한 줄 ──
const contract = readFileSync(CONTRACT, "utf8").split("\n")
function enumOf(name) {
  const start = contract.indexOf(`    ${name}:`)
  if (start < 0) {
    fail(`계약에 스키마 ${name}이 없다`)
    return []
  }
  for (const line of contract.slice(start + 1)) {
    if (/^ {0,4}\S/.test(line)) break // 다음 스키마
    const m = line.match(/^\s+enum:\s*\[(.*)\]\s*$/)
    if (m) return m[1].split(",").map((v) => v.trim())
  }
  fail(`계약 ${name}에서 한 줄 enum을 찾지 못했다`)
  return []
}
// 목 데이터에 두지 않는 값과 이유 — 그 값은 흐름이 만든다.
// 탈퇴(withdrawn)는 계약 1.10.0부터 목 데이터에 둔다 — 로그인 403 ACCOUNT_WITHDRAWN · 같은 이메일 다시 가입(정책 ⑫ · 결정 ⑨)을 보려고
const NOT_IN_DATA = {}
const NEED = {
  계정: enumOf("AccountStatus").filter((v) => !NOT_IN_DATA[v]),
  재고: enumOf("StockLevel"),
  // 가격 근거 셋 — 계약에는 없다(응답에 싣지 않음 · 사용자 결정 2026-10-23). 목 규칙(lib/mock/service.ts priceFor)의 세 갈래가 모두 나오는지
  가격: ["contract", "discount", "list"],
  상품거절: enumOf("ProductRejectionCode"),
  주문: enumOf("OrderStatus"),
  결제: enumOf("PaymentStatus"),
  견적: enumOf("QuoteStatus"),
  // qty_rule(1.10.0 D21)은 흐름이 만든다 — 담은 뒤 MOQ · 주문 단위가 바뀐 줄이라 시험 약속(testStaffUpdateProduct)으로:
  //   판정 표(flow-commerce 「장바구니 줄 알림 qty_rule」) · 화면 시험(w8-110-cart) · 검토 도구(장바구니 「상품 주문 단위」 — components/review/staff-plans.ts cartStaff).
  //   한빛 장바구니에 두면 판정 표의 합계 · 주문 가능 · 주문 성공 줄 14개가 그 장바구니에 기대어 흔들린다(실측 2026-11-13)
  장바구니: enumOf("CartLineNotice").filter((v) => v !== "qty_rule"),
}
const seen = Object.fromEntries(Object.keys(NEED).map((k) => [k, new Set()]))

// ── 2. 무결성 ───────────────────────────────────────────────
const byId = (list) => new Map(list.map((x) => [x.id, x]))
for (const key of ["grades", "accounts", "categories", "products", "banners"]) {
  const ids = D[key].map((x) => x.id)
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i)
  if (dup.length) fail(`${key} id 겹침: ${[...new Set(dup)].join(", ")}`)
}
const G = byId(D.grades)
const C = byId(D.categories)
const P = byId(D.products)
for (const field of ["email"]) {
  const v = D.accounts.map((a) => a[field])
  const dup = v.filter((x, i) => v.indexOf(x) !== i)
  if (dup.length) fail(`계정 ${field} 겹침: ${dup.join(", ")}`)
}
const bizNos = D.accounts.map((a) => a.company.bizNo)
if (new Set(bizNos).size !== bizNos.length) fail("사업자등록번호 겹침")
for (const a of D.accounts) {
  const at = `계정 ${a.id}`
  if (!/^[0-9]{10}$/.test(a.company.bizNo))
    fail(`${at}: 사업자등록번호가 숫자 10자리가 아니다`)
  else if (bizNo(a.company.bizNo.slice(0, 9)) !== a.company.bizNo)
    fail(`${at}: 사업자등록번호 검증 숫자가 틀렸다(계약 BIZNO_INVALID 규칙)`)
  // 정지(1.10.0)는 승인됐던 거래처 — 등급이 남는다
  const graded = a.status === "approved" || a.status === "suspended"
  if (graded && !G.has(a.grade))
    fail(`${at}: 승인 계정의 등급 ${a.grade}이 없다`)
  if (!graded && a.grade !== null)
    fail(`${at}: 승인 전 계정에 등급이 있다(등급은 승인 때 정한다)`)
  // 우편번호(계약 1.10.0 Company.zip) — 숫자 5자리 또는 없음(옛 계정 null)
  if (a.company.zip !== undefined && !/^[0-9]{5}$/.test(a.company.zip))
    fail(`${at}: 우편번호 ${a.company.zip}이 숫자 5자리가 아니다`)
  if ((a.status === "rejected") !== Boolean(a.rejectReason))
    fail(`${at}: 반려 사유는 반려 계정에만 있어야 한다`)
  if (!(a.discountRate >= 0 && a.discountRate < 1))
    fail(`${at}: 할인율 ${a.discountRate}(0 이상 1 미만)`)
  const refs =
    "all" in a.offer
      ? a.offer.except.map((id) => [P, id, "판매 가능 제외 상품"])
      : a.offer.categories.map((id) => [C, id, "판매 가능 분류"])
  for (const id of Object.keys(a.contractPrices))
    refs.push([P, id, "상품별 공급가 상품"])
  for (const [map, id, what] of refs)
    if (!map.has(id)) fail(`${at}: ${what} ${id}이 없다`)
}
for (const p of D.products) {
  const at = `상품 ${p.sku}`
  if (!C.has(p.categoryId)) fail(`${at}: 분류 ${p.categoryId}이 없다`)
  // 공개 대상(계약 1.10.0) — 「고른 거래처만」이면 승인 · 정지 거래처 1-200(백엔드 adminCreateProduct 규칙)
  if (p.audience !== undefined && !["all", "selected"].includes(p.audience))
    fail(`${at}: 공개 대상 ${p.audience}`)
  if (p.audience === "selected") {
    const ids = p.audienceAccountIds ?? []
    if (!ids.length || ids.length > 200)
      fail(`${at}: 고른 거래처가 1-200이 아니다(${ids.length})`)
    for (const id of ids)
      if (
        !["approved", "suspended"].includes(
          D.accounts.find((a) => a.id === id)?.status
        )
      )
        fail(`${at}: 고른 거래처 ${id}이 승인 · 정지 거래처가 아니다`)
  }
  if (p.id !== p.sku.toLowerCase()) fail(`${at}: id가 품번 소문자가 아니다`)
  if (p.moq < 1 || p.step < 1 || p.moq % p.step)
    fail(`${at}: MOQ ${p.moq}이 주문 단위 ${p.step}의 배수가 아니다(A6)`)
  if (p.stockQty < 0 || p.lowStock < 0) fail(`${at}: 재고 수가 음수`)
  if (!Number.isInteger(p.listPrice) || p.listPrice <= 0)
    fail(`${at}: 기본가가 양의 정수(원)가 아니다`)
}
for (const b of D.banners) {
  if (!b.href.startsWith("/") || b.href.startsWith("//"))
    fail(`배너 ${b.id}: 주소가 사이트 안이 아니다(${b.href})`)
  if (typeof b.visible !== "boolean")
    fail(`배너 ${b.id}: 노출(visible)이 true · false가 아니다(CC-31)`)
}
for (const p of D.products)
  if (p.name.length > 100)
    fail(`상품 ${p.id}: 품명이 100자를 넘는다(계약 v0.7 · CC-36)`)

// 2-1. 상품 사진(계약 1.4.0) — 키 꼴 · 상품당 5장 · 키 겹침 · 견본 파일(public/mock-images/p/<키>/{small,large}.jpg — JPEG · 긴 변 400 · 1200) ·
//      파일 없는 키는 명세의 missing만 · 남은 폴더 없음 · 합계 1MB 이하(어드민 · 백엔드 시드가 사본으로 쓴다)
const IMAGES_DIR = new URL("../public/mock-images/p/", import.meta.url)
const KEY_RE = /^i_[a-z2-7]{26}$/
const MAX_IMAGES = 5
const MAX_IMAGE_BYTES = 1_000_000
/** JPEG 크기 — SOF 마커(0xC0 ~ 0xCF 중 DHT · JPG · DAC 빼고)의 높이 · 너비. JPEG가 아니면 null */
function jpegSize(buf) {
  if (buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null
  let i = 2
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) return null
    const m = buf[i + 1]
    const len = buf.readUInt16BE(i + 2)
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m))
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) }
    i += 2 + len
  }
  return null
}
const allKeys = D.products.flatMap((p) => p.images ?? [])
for (const p of D.products) {
  if (!Array.isArray(p.images)) {
    fail(`상품 ${p.id}: images(키 목록)가 없다`)
    continue
  }
  if (p.images.length > MAX_IMAGES)
    fail(`상품 ${p.id}: 사진 ${p.images.length}장 — 상품당 ${MAX_IMAGES}장까지`)
  for (const k of p.images)
    if (!KEY_RE.test(k))
      fail(`상품 ${p.id}: 사진 키 ${k}가 계약 꼴(i_ + base32 26자)이 아니다`)
  // 대표(계약 1.5.0 — 순서와 따로): 사진이 있으면 images 안의 키 하나 · 없으면 null
  if (p.images.length ? !p.images.includes(p.cover) : p.cover !== null)
    fail(
      `상품 ${p.id}: 대표 ${JSON.stringify(p.cover)} — 사진이 있으면 images 안의 키 · 없으면 null`
    )
}
for (const k of allKeys.filter((k, i) => allKeys.indexOf(k) !== i))
  fail(`사진 키 ${k}가 두 번 붙었다`)
for (const x of IMAGE_SPECS)
  if (!P.has(x.productId)) fail(`사진 명세의 상품 ${x.productId}이 없다`)
let imageBytes = 0
const missing = new Set(IMAGE_SPECS.filter((x) => x.missing).map((x) => x.key))
for (const k of allKeys) {
  const dir = new URL(`${k}/`, IMAGES_DIR)
  if (missing.has(k)) {
    if (existsSync(dir))
      fail(`사진 ${k}: 파일 없는 키(불러오기 실패 상태)인데 폴더가 있다`)
    continue
  }
  for (const [name, long] of [
    ["small", 400],
    ["large", 1200],
  ]) {
    const f = new URL(`${name}.jpg`, dir)
    if (!existsSync(f)) {
      fail(`사진 ${k}: ${name}.jpg가 없다 — pnpm fixtures:images`)
      continue
    }
    const buf = readFileSync(f)
    imageBytes += buf.length
    const size = jpegSize(buf)
    if (!size) fail(`사진 ${k}/${name}.jpg가 JPEG가 아니다`)
    else if (Math.max(size.width, size.height) !== long)
      fail(
        `사진 ${k}/${name}.jpg 긴 변 ${Math.max(size.width, size.height)} ≠ ${long}`
      )
  }
}
if (existsSync(IMAGES_DIR))
  for (const d of readdirSync(IMAGES_DIR))
    if (!allKeys.includes(d) || missing.has(d))
      fail(
        `public/mock-images/p/${d}: 어느 상품에도 붙지 않은 폴더 — pnpm fixtures:images`
      )
if (imageBytes > MAX_IMAGE_BYTES)
  fail(
    `견본 사진 합계 ${imageBytes}바이트 — ${MAX_IMAGE_BYTES} 이하로(어드민 · 백엔드 사본)`
  )

// ── 3. 계약 값 — 목과 같은 규칙을 따로 계산 ──────────────────
const permsOf = (a) => G.get(a.grade)?.permissions ?? {}
const stock = (p) =>
  p.stockQty <= 0 ? "out" : p.stockQty <= p.lowStock ? "low" : "in"
// 공개 대상(계약 1.10.0) — 「고른 거래처만」은 목록의 거래처에만 열린다(목 lib/mock/service.ts offered와 같은 규칙)
const offered = (a, p) =>
  (p.audience !== "selected" || p.audienceAccountIds.includes(a.id)) &&
  ("all" in a.offer
    ? !a.offer.except.includes(p.id)
    : a.offer.categories.includes(p.categoryId))
// A5 순서 · A38 끝수(원 미만 버림)
function price(a, p) {
  const contract = a.contractPrices[p.id]
  if (contract != null) return { pack: contract, source: "contract" }
  if (a.discountRate > 0) {
    const exact = p.listPrice * (1 - a.discountRate)
    return { pack: Math.floor(exact + 1e-9), source: "discount", exact }
  }
  return { pack: p.listPrice, source: "list" }
}
const dealers = D.accounts.filter((a) => a.status === "approved")
const onSale = D.products.filter((p) => !p.discontinued)
for (const a of D.accounts) seen.계정.add(a.status)
for (const p of onSale) seen.재고.add(stock(p))
seen.상품거절.add("PRODUCT_NOT_FOUND") // 없는 id는 언제나
const priced = []
for (const a of dealers)
  for (const p of D.products) {
    if (!offered(a, p)) {
      seen.상품거절.add("PRODUCT_NOT_OFFERED")
      continue
    }
    const r = price(a, p)
    seen.가격.add(r.source)
    priced.push({ a, p, ...r })
  }

// ── 3-1. 주문 · 견적 ────────────────────────────────────────
const A = byId(D.accounts)
const O = byId(D.orders)
const Q = byId(D.quotes)
// 상태 전이(A41) — 앞 상태 → 갈 수 있는 상태
const NEXT = {
  awaiting_payment: ["paid", "canceled", "auto_canceled"],
  paid: ["preparing", "cancel_requested"],
  preparing: ["shipped", "cancel_requested"],
  shipped: ["return_requested"],
  cancel_requested: ["canceled"],
  return_requested: ["returned"],
}
// 주문 상태 → 맞는 결제 상태(A12 · A31 · A39). 취소 완료는 입금 전이면 canceled, 요청 뒤면 카드 canceled · 무통장 환불 대기 · 완료
const PAYMENT_OF = {
  awaiting_payment: ["pending", "failed"],
  paid: ["paid"],
  preparing: ["paid"],
  shipped: ["paid"],
  cancel_requested: ["paid"],
  return_requested: ["paid"],
  canceled: ["canceled", "refund_pending", "refunded"],
  auto_canceled: ["canceled"],
  returned: ["refund_pending", "refunded"],
}
for (const o of D.orders) {
  const at = `주문 ${o.id}`
  seen.주문.add(o.status)
  seen.결제.add(o.payment.status)
  if (!A.has(o.accountId)) fail(`${at}: 계정 ${o.accountId}이 없다`)
  const path = o.history.map(([st]) => st)
  if (path[0] !== "awaiting_payment")
    fail(`${at}: 이력이 입금 대기로 시작하지 않는다`)
  if (path.at(-1) !== o.status)
    fail(`${at}: 이력 끝(${path.at(-1)})과 상태(${o.status})가 다르다`)
  path.slice(1).forEach((st, i) => {
    if (!(NEXT[path[i]] ?? []).includes(st))
      fail(`${at}: 이력 ${path[i]} → ${st}는 상태 전이(A41)에 없다`)
  })
  const times = o.history.map(([, d]) => d)
  if (times.some((t, i) => i && t < times[i - 1]) || times[0] !== o.at)
    fail(`${at}: 이력 시각이 주문 시각에서 시작해 늘지 않는다`)
  if (!PAYMENT_OF[o.status].includes(o.payment.status))
    fail(
      `${at}: 결제 상태 ${o.payment.status}가 주문 상태 ${o.status}와 맞지 않다`
    )
  if (o.status === "canceled") {
    // 입금 전 바로 취소 → canceled · 요청 뒤 취소 완료 → 카드 canceled(PG 취소) · 무통장 환불 대기 · 완료(A12)
    const want = !path.includes("cancel_requested")
      ? ["canceled"]
      : o.payment.method === "card"
        ? ["canceled"]
        : ["refund_pending", "refunded"]
    if (!want.includes(o.payment.status))
      fail(
        `${at}: 취소 완료의 결제 상태 ${o.payment.status}(기대 ${want.join(" · ")})`
      )
  }
  if (Boolean(o.shipment) !== path.includes("shipped"))
    fail(`${at}: 송장은 출고한 주문에만`)
  if (Boolean(o.claim) !== path.some((st) => st.endsWith("_requested")))
    fail(`${at}: 취소 · 반품 요청 내용은 요청한 주문에만`)
  if (o.claim && o.payment.method === "transfer" && !o.claim.refundAccount)
    fail(`${at}: 무통장 주문의 요청에 환불 계좌가 없다(A12)`)
  for (const l of o.lines) {
    const p = P.get(l.productId)
    if (!p) fail(`${at}: 줄 상품 ${l.productId}이 없다`)
    else if (
      l.sku !== p.sku ||
      l.name !== p.name ||
      l.returnable !== p.returnable
    )
      fail(
        `${at}: 얼린 줄 ${l.sku}이 상품과 다르다(A37 — 목 데이터는 지금 상품에서 얼린다)`
      )
    if (l.lineTotal !== l.packPrice * l.quantity)
      fail(`${at}: 줄 합계가 단가 × 수량이 아니다`)
  }
  const t = o.lines.reduce((x, l) => x + l.lineTotal, 0)
  const want = {
    subtotal: t,
    vat: Math.floor(t / 10),
    shipping: 0,
    total: t + Math.floor(t / 10),
  }
  if (JSON.stringify(o.totals) !== JSON.stringify(want))
    fail(`${at}: 금액이 A38 셈과 다르다`)
  if (o.quoteId) {
    const q = Q.get(o.quoteId)
    if (!q || q.orderId !== o.id || q.status !== "converted")
      fail(`${at}: 전환한 견적 ${o.quoteId}이 이 주문을 가리키지 않는다`)
    else if (
      JSON.stringify(
        q.lines.map((l) => [l.productId, l.quantity, l.quotedPackPrice])
      ) !==
      JSON.stringify(o.lines.map((l) => [l.productId, l.quantity, l.packPrice]))
    )
      fail(`${at}: 견적 단가 · 수량 그대로가 아니다(A8 · A9)`)
  }
}
const quoteStatus = (q) =>
  q.status === "offered" && q.validUntil < 0 ? "expired" : q.status
for (const q of D.quotes) {
  const at = `견적 ${q.id}`
  seen.견적.add(quoteStatus(q))
  if (!permsOf(A.get(q.accountId) ?? {}).quote)
    fail(`${at}: 견적 권한이 없는 거래처의 견적`)
  const priced = q.lines.every((l) => l.quotedPackPrice != null)
  // 거절 · 거둠(계약 1.10.0)은 견적서 없이 끝난 견적(목 데이터 — 거절은 요청됨에서)
  const unpriced = ["requested", "rejected", "withdrawn"].includes(q.status)
  if (unpriced === priced || unpriced !== (q.validUntil == null))
    fail(
      `${at}: 요청됨 · 거절 · 거둠은 단가 · 유효기한이 없고, 도착 · 전환은 둘 다 있다`
    )
  // 차수 · 보낸 때 · 앞 판 합계(계약 1.10.0 왕복-16) · 답 · 거절 사유(9-① · 9-②)
  if (
    priced !== q.revision >= 1 ||
    priced !== (q.offered != null) ||
    (q.offered != null && q.offered < q.at) ||
    (q.previousTotal != null) !== q.revision >= 2
  )
    fail(
      `${at}: 견적서가 있으면 차수 1 이상 · 보낸 날(요청 뒤), 앞 판 합계는 차수 2 이상일 때만`
    )
  if ((q.status === "rejected") !== Boolean(q.rejectReason))
    fail(`${at}: 거절 사유는 거절 견적에만 있다`)
  if (q.reply != null && !priced) fail(`${at}: 담당자 답은 견적서와 함께 온다`)
  if (
    (q.status === "converted") !== Boolean(q.orderId) ||
    (q.orderId && O.get(q.orderId)?.quoteId !== q.id)
  )
    fail(`${at}: 전환 견적과 주문이 서로 가리키지 않는다`)
  for (const l of q.lines)
    if (!P.has(l.productId)) fail(`${at}: 줄 상품 ${l.productId}이 없다`)
}
// 장바구니 알림 — 목(lib/mock/commerce.ts noticeOf)과 같은 셈
for (const [accountId, items] of Object.entries(D.carts)) {
  const a = A.get(accountId)
  for (const it of items) {
    const p = P.get(it.productId)
    if (!a || !p) {
      fail(`장바구니 ${accountId}: 계정 · 상품 ${it.productId}이 없다`)
      continue
    }
    seen.장바구니.add(
      p.discontinued || !offered(a, p)
        ? "unavailable"
        : it.quantity < p.moq || it.quantity % p.step
          ? "qty_rule"
          : it.quantity > p.stockQty
            ? "stock_short"
            : it.pricedAt != null && it.pricedAt !== price(a, p).pack
              ? "price_changed"
              : "none"
    )
  }
}
for (const q of D.inquiries) {
  if (q.orderId && O.get(q.orderId)?.accountId !== q.accountId)
    fail(`문의 ${q.id}: 남의 주문을 붙였다`)
  if (Boolean(q.answer) !== (q.answeredAt != null))
    fail(`문의 ${q.id}: 답변과 답변 시각은 함께`)
}

// ── 4. 이야기 ───────────────────────────────────────────────
const stories = {
  "할인가 끝수 버림 — 기본가 × (1 − 할인율)에 원 미만이 있는 줄(A38)":
    priced.some((x) => x.source === "discount" && x.exact !== x.pack),
  "낱개 단가 버림 — 묶음 가격 ÷ 낱개 수에 원 미만이 있는 줄": priced.some(
    (x) => x.pack % x.p.pack.per !== 0
  ),
  "판매 중지 상품 — 목록 · 검색에 나오지 않는다": D.products.some(
    (p) => p.discontinued
  ),
  "반품 불가 상품(A42)": D.products.some((p) => !p.returnable),
  "신상품 · 추천 · 둘 다인 상품":
    ["isNew", "isPick"].every((k) => onSale.some((p) => p[k])) &&
    onSale.some((p) => p.isNew && p.isPick),
  [`손님 전체 목록이 두 쪽 이상(쪽 크기 ${PAGE_SIZE})`]:
    onSale.length > PAGE_SIZE,
  "긴 이름 상품(40자 이상 — 좁은 폭 줄바꿈)": D.products.some(
    (p) => p.name.length >= 40
  ),
  "MOQ · 주문 단위가 1보다 큰 상품": onSale.some(
    (p) => p.moq > 1 && p.step > 1
  ),
  "견적 권한이 없는 거래처(QUOTE_NOT_ALLOWED)": dealers.some(
    (a) => !permsOf(a).quote
  ),
  "카드 결제 권한이 없는 거래처(PAY_METHOD_NOT_ALLOWED)": dealers.some(
    (a) => !permsOf(a).card
  ),
  // 시각(날): 결제 기한 = 주문한 한국 날짜 + 입금 기한 24:00 → 주문 + 기한 + 1일 안. 반품 기한 = 출고 날짜 + 7일 24:00
  "입금 기한 안의 입금 대기(무통장)": D.orders.some(
    (o) =>
      o.status === "awaiting_payment" &&
      o.payment.method === "transfer" &&
      o.at > -1
  ),
  "입금 기한 지남 — 기한 작업이 자동 취소할 주문": D.orders.some(
    (o) =>
      o.status === "awaiting_payment" &&
      o.at + D.settings.transferDeadlineDays + 1 < 0
  ),
  "카드 결제 실패 — 다시 결제(A39)": D.orders.some(
    (o) => o.status === "awaiting_payment" && o.payment.status === "failed"
  ),
  "반품 기한 안의 출고 완료(반품 가능)": D.orders.some(
    (o) =>
      o.status === "shipped" &&
      o.shipment?.at > -D.settings.returnPeriodDays &&
      o.lines.every((l) => l.returnable)
  ),
  "반품 기한 지난 출고 완료": D.orders.some(
    (o) =>
      o.status === "shipped" &&
      o.shipment?.at + D.settings.returnPeriodDays + 1 < 0
  ),
  "반품 불가 품목이 든 출고 완료(A42)": D.orders.some(
    (o) => o.status === "shipped" && o.lines.some((l) => !l.returnable)
  ),
  "고정 단가가 지금 공급가와 다른 줄(R22)": D.orders.some((o) =>
    o.lines.some(
      (l) =>
        P.get(l.productId) &&
        price(A.get(o.accountId), P.get(l.productId)).pack !== l.packPrice
    )
  ),
  "견적에서 전환한 주문(A9)": D.orders.some((o) => o.quoteId),
  "다시 보낸 견적서 · 담당자 답(계약 1.10.0 왕복-16 · 9-②)": D.quotes.some(
    (q) => quoteStatus(q) === "offered" && q.revision >= 2 && q.reply
  ),
  "견적 품목이 그 뒤 판매 중지(전환 거절)": D.quotes.some(
    (q) =>
      quoteStatus(q) === "offered" &&
      q.lines.some((l) => P.get(l.productId)?.discontinued)
  ),
  [`주문이 두 쪽 이상인 거래처(쪽 크기 ${PAGE_SIZE})`]: dealers.some(
    (a) => D.orders.filter((o) => o.accountId === a.id).length > PAGE_SIZE
  ),
  [`공지 두 쪽 이상 · 고정 공지`]:
    D.notices.length > PAGE_SIZE && D.notices.some((n) => n.pinned),
  "답변 대기 · 답변 완료 문의":
    D.inquiries.some((q) => q.answer) && D.inquiries.some((q) => !q.answer),
  "빈 장바구니 거래처(CART_EMPTY)": dealers.some(
    (a) => !(D.carts[a.id] ?? []).length
  ),
  "주문 금액 부가세 끝수 버림(합계 × 10%에 원 미만)": D.orders.some(
    (o) => o.totals.subtotal % 10 !== 0
  ),
  "사진 0장 · 1장 · 여러 장 · 5장(상한) 상품":
    [0, 1].every((n) => D.products.some((p) => p.images.length === n)) &&
    D.products.some((p) => p.images.length > 1 && p.images.length < 5) &&
    D.products.some((p) => p.images.length === 5),
  "대표가 첫째가 아닌 상품(계약 1.5.0 — 상세 캐러셀이 대표에서 열림)":
    D.products.some((p) => p.images.length > 2 && p.cover !== p.images[0]),
  "판매 중지 상품에 사진": D.products.some(
    (p) => p.discontinued && p.images.length
  ),
  "파일이 없는 사진 키(불러오기 실패 → 자리표시)": missing.size > 0,
  "장바구니 · 견적함에 사진 있는 줄 · 없는 줄": [
    ...Object.values(D.carts),
    ...Object.values(D.quoteBaskets),
  ].some((items) =>
    [true, false].every((has) =>
      items.some((l) => Boolean(P.get(l.productId)?.images.length) === has)
    )
  ),
  "고른 거래처만 상품(계약 1.10.0 — 그 거래처에만 보이고 손님 · 승인 전 · 다른 거래처에게 숨김)":
    D.products.some(
      (p) =>
        p.audience === "selected" &&
        !p.discontinued &&
        dealers.some((a) => offered(a, p)) &&
        dealers.some((a) => !offered(a, p))
    ),
  "정지 · 탈퇴 계정(로그인 403 두 글 — 계약 1.10.0)": [
    "suspended",
    "withdrawn",
  ].every((s) => D.accounts.some((a) => a.status === s)),
  "우편번호 있는 계정 · 없는 옛 계정(계약 1.10.0 Company.zip null)": [
    true,
    false,
  ].every((has) =>
    D.accounts.some((a) => (a.company.zip !== undefined) === has)
  ),
  "분류 하나가 비는 거래처(빈 분류 화면)": dealers.some((a) =>
    D.categories.some(
      (c) => !onSale.some((p) => p.categoryId === c.id && offered(a, p))
    )
  ),
}
for (const [name, ok] of Object.entries(stories))
  if (!ok) fail(`이야기가 없다: ${name}`)
for (const [k, need] of Object.entries(NEED))
  for (const v of need)
    if (!seen[k].has(v)) fail(`계약 ${k} 값 ${v}이 목 데이터에서 나오지 않는다`)

// ── 출력 ───────────────────────────────────────────────────
for (const a of dealers) {
  const mine = priced.filter((x) => x.a === a)
  const by = (s) => mine.filter((x) => x.source === s).length
  console.log(
    `${a.company.name}(${a.id}) ${a.grade} 등급 · 열린 상품 ${mine.length} · 공급가 ${by("contract")} · 할인가 ${by("discount")} · 기본가 ${by("list")}`
  )
}
if (failures.length) {
  console.error(
    `목 데이터 점검 실패 ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
const count = (k) => `${seen[k].size}/${NEED[k].length}`
console.log(
  `목 데이터 점검 통과 — 주문 상태 ${count("주문")} · 결제 상태 ${count("결제")} · 견적 상태 ${count("견적")} · 장바구니 알림 ${count("장바구니")} · 계정 상태 ${count("계정")}(${Object.keys(NOT_IN_DATA).join(" · ")}는 흐름이 만든다) · 재고 ${count("재고")} · 가격 근거 ${count("가격")} · 상품 거절 ${count("상품거절")} · 이야기 ${Object.keys(stories).length} · 계정 ${D.accounts.length} · 상품 ${D.products.length} · 사진 ${allKeys.length}(파일 없음 ${missing.size} · 견본 ${imageBytes}바이트)`
)
