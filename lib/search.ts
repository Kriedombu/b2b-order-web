// 찾기 비교 — 목 API와 화면이 같이 쓴다(백엔드 src/search.ts와 같은 규칙 · 1.11.0 라 — 첫 쪽에 다 들어온 목록은 화면이 브라우저에서 같은 비교로 거른다).
// 소문자로 · 빈칸 · 하이픈 · 가운뎃점 · 밑줄을 빼고 맞춘다(하이픈 없는 품번 bx0101 · 하이픈 없는 주문번호 · 붙여 쓴 상호).
// 원래 글 그대로도 맞춰 본다(빼고 나면 빈 검색어 — 「-」만 넣은 경우 — 는 원래 글로만). 서버 전용 코드를 두지 않는다(브라우저 묶음에 실린다)
// 한글은 자모로 풀어 부분 비교(6차 고침 16-18 · 계약 1.12.0 마 — 백엔드 src/search.ts와 같은 식): 「박ㅅ」 · 「밗」 · 「ㅂ」 · 「바」가 「박스」를 찾는다
//   (조합 중인 글자 — 안드로이드 Gboard는 조합이 단어 끝까지 이어진다). es-hangul 2.4.0 disassemble(실측: 박스 = ㅂㅏㄱㅅㅡ · 밗 = ㅂㅏㄱㅅ · 박ㅅ = ㅂㅏㄱㅅ)은
//   글자마다 따로 풀고 한글이 아닌 글자는 그대로 둔다 → 영문 · 숫자 · 기호 결과는 전과 같고 한글은 전 결과를 포함해 넓어진다(알고 받는 넓어짐: 「각」이 「가구」도 찾는다)
import { disassemble } from "es-hangul"

import type { ProductSearchField } from "@/lib/api/types"

/** 자모로 푼 글 — 조합형(NFD)으로 온 한글도 같게 */
export const jamo = (s: string): string => disassemble(s.normalize("NFC"))

/** 비교용으로 누른 글 */
export const squash = (s: string) => s.toLowerCase().replace(/[\s\-·_]/g, "")

/** 검색어가 글 가운데 하나에 들어 있나(원래 글 그대로 · 누른 글의 자모) */
export function matches(query: string, ...texts: string[]): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const n = squash(q)
  const nj = n === "" ? "" : jamo(n)
  return texts.some(
    (t) =>
      t.toLowerCase().includes(q) || (nj !== "" && jamo(squash(t)).includes(nj))
  )
}

/** 상품 검색 칸(계약 1.11.0 ProductSearchField — 기본 all) */
export const PRODUCT_SEARCH_FIELDS: readonly ProductSearchField[] = [
  "all",
  "name",
  "sku",
  "spec",
]

/** 상품 찾기 — 고른 칸(all = 품명 · 품번 · 규격)의 글에 그 글자가 든 것 + 누른 글을 빈칸으로 이어 누른 글의 자모에 든 것
 *  (백엔드 src/search.ts productMatches — 인자 차례만 다르다: 백엔드 (field, query, p)) */
export function productMatches(
  query: string,
  field: ProductSearchField,
  p: { name: string; sku: string; spec: string }
): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const texts =
    field === "name"
      ? [p.name]
      : field === "sku"
        ? [p.sku]
        : field === "spec"
          ? [p.spec]
          : [p.name, p.sku, p.spec]
  const n = squash(q)
  const nj = n === "" ? "" : jamo(n)
  return (
    texts.some((t) => t.toLowerCase().includes(q)) ||
    (nj !== "" && jamo(squash(texts.join(" "))).includes(nj))
  )
}
