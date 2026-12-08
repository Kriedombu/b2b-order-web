// 주문 약관 동의(계약 1.10.0 R07 — PlaceOrderRequest.agreements 필수: terms · privacy의 지금 판 모두 · 빠지거나 옛 판이면 409 AGREEMENT_REQUIRED)
// 판정 표 · 흐름 모듈이 API로 바로 주문할 때 붙인다. 판은 목 데이터의 설정(lib/mock/fixtures/data.json settings.documents — 백엔드 시드가 같은 값을 받는다)
import { readFileSync } from "node:fs"

export const AGREED = JSON.parse(
  readFileSync("lib/mock/fixtures/data.json", "utf8")
).settings.documents.map((d) => ({ doc: d.doc, version: d.version }))
