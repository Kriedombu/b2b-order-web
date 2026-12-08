// 자리표시 그림의 색 번호 — 부품(placeholder.tsx)과 토큰 검사(scripts/check-tokens.mjs 「자리표시 색 고르게」)가 같이 쓴다
// 검사가 node로 바로 불러오므로 이 파일은 아무것도 부르지 않는다(타입만 지우면 도는 TS)

/** 문자열 → 색 번호 1~6. FNV-1a + 마지막 섞기(murmur3 fmix32) — 「항목 1 … 24」 같은 비슷한 이름도 고르게 나뉜다
 *  (단순 곱셈 해시는 2~3색에 몰렸다 — 4LIB). FNV-1a만으로는 마지막 비트가 씨앗 글자 코드 짝홀의 합이라 % 6이 그 짝홀을
 *  그대로 물려받는다 — 숫자 합이 늘 짝수인 13자리 체크 숫자 꼴 씨앗 15개가 2 · 4 · 6 세 색에만 몰렸다(실측 · backlog 59) */
export function placeholderTone(seed: string) {
  let h = 0x811c9dc5
  for (const ch of seed) {
    h ^= ch.codePointAt(0) ?? 0
    h = Math.imul(h, 0x01000193) >>> 0
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35) >>> 0
  h ^= h >>> 16
  return ((h >>> 0) % 6) + 1
}
