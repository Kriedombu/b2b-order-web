// 조사 고르기 — 앞 낱말의 받침에 따라 을/를 · 이/가 · 은/는 · 으로/로(D15 · 마-22 — 「반품를」 · 「원로」 · 「(으)로」를 고침)
// 꼴은 어드민 레포 lib/b2b.ts의 josa · batchim과 같다(읽기만 하고 옮겼다 — 같은 규칙을 두 레포이 따로 둔다)
// - 끝 글자는 닫는 따옴표 · 괄호 · 공백 앞 글자로 본다(「『골판지 박스』를」 · 「주문 261108-0001을」)
// - 숫자는 읽는 소리로: 0(영 · 십 · 백 · 천 · 만) · 1(일) · 3(삼) · 6(육) · 7(칠) · 8(팔)은 받침, 2 · 4 · 5 · 9는 없음 — 끝자리만 본다(10 「십」도 0이라 받침)
// - 한글 · 숫자가 아니면(영문 · 기호) 받침 없음으로 본다(추정 — 「…com」은 「컴」이라 틀릴 수 있다. 이 레포의 쓰는 곳(주문 번호 · 회사 이름 · 금액)에는 없다)
// - 「으로/로」는 ㄹ 받침이면 「로」(「서울로」 · 「1로」)

type Pair = "을/를" | "이/가" | "은/는" | "으로/로" | "이면/면"

function batchim(word: string): { has: boolean; rieul: boolean } {
  const last = word.replace(/[』」)\]\s]+$/, "").slice(-1)
  if (/\d/.test(last))
    return { has: "013678".includes(last), rieul: "178".includes(last) }
  const c = last.charCodeAt(0) - 0xac00
  if (c < 0 || c > 11171) return { has: false, rieul: false }
  return { has: c % 28 !== 0, rieul: c % 28 === 8 }
}

/** 조사만 — josaOf("반품", "을/를") → 「을」 */
export function josaOf(word: string, pair: Pair): string {
  const [withB, withoutB] = pair.split("/")
  const b = batchim(word)
  const use = pair === "으로/로" ? b.has && !b.rieul : b.has
  return use ? withB : withoutB
}

/** 낱말 + 조사 — josa("반품", "을/를") → 「반품을」 · josa("12,000원", "으로/로") → 「12,000원으로」 */
export const josa = (word: string, pair: Pair): string =>
  `${word}${josaOf(word, pair)}`
