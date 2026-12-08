"use client"

// 「담을 목록」 — 상품 목록의 수량 칸 · 상세의 수량 칸 · 담기 막대가 같이 보는 한 곳(2차 검토 7 · 결정 ① 2026-11-09)
// - 계정마다 브라우저에 저장(localStorage 키 b2b-picks:<계정 id>) — 계정이 바뀌면 그 계정의 목록을 읽는다(섞이지 않음) · 로그아웃하면 지운다(forgetPicks)
// - 저장이 막힌 브라우저(사생활 모드 · 꽉 참)는 이 탭의 메모리로만 — 화면은 깨지지 않는다(읽기 · 쓰기 모두 try/catch)
// - 같은 계정의 다른 탭에서 바꾸면 storage 이벤트로 따라온다
// - 서버 그림은 늘 빈 목록(useSyncExternalStore getServerSnapshot) — 하이드레이션 뒤 저장값을 읽는다(그림이 어긋나지 않게)
// 가격 · 판매 가능 여부는 담을 때 서버가 다시 판정한다(그새 판매 중지 · 공개 해제면 거절 사유를 보인다)
import { useSyncExternalStore } from "react"

/** packPrice — 담을 때 본 묶음 공급가(1.11.0 바 ③ — 담기 막대 금액 · 부가세 별도). 장바구니가 현재 가격으로 다시 센다 · 그 전에 저장한 목록에는 없다 */
export type Pick = {
  qty: number
  name: string
  moq: number
  step: number
  packPrice?: number | null
}

const PREFIX = "b2b-picks:"
const EMPTY: ReadonlyMap<string, Pick> = new Map()

let owner: string | null = null
let picks: ReadonlyMap<string, Pick> = EMPTY
/** 「장바구니에 담기」 때 서버가 거절한 품목 → 사유(3차 검토 3) — 이 탭에만(저장하지 않음 · 계정이 바뀌거나 로그아웃하면 지움) */
const NO_REJECTED: ReadonlyMap<string, string> = new Map()
let rejected: ReadonlyMap<string, string> = NO_REJECTED
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

const isPick = (v: unknown): v is Pick => {
  const p = v as Partial<Pick> | null
  return (
    !!p &&
    typeof p.name === "string" &&
    (p.packPrice == null ||
      (typeof p.packPrice === "number" && Number.isFinite(p.packPrice))) &&
    [p.qty, p.moq, p.step].every(
      (n) => typeof n === "number" && Number.isInteger(n) && n > 0
    )
  )
}

function read(id: string): ReadonlyMap<string, Pick> {
  try {
    const raw = localStorage.getItem(PREFIX + id)
    if (!raw) return EMPTY
    const rows = JSON.parse(raw) as unknown
    if (!Array.isArray(rows)) return EMPTY
    return new Map(
      rows.filter(
        (r): r is [string, Pick] =>
          Array.isArray(r) && typeof r[0] === "string" && isPick(r[1])
      )
    )
  } catch {
    return EMPTY
  }
}

function write() {
  if (!owner) return
  try {
    if (picks.size)
      localStorage.setItem(PREFIX + owner, JSON.stringify([...picks]))
    else localStorage.removeItem(PREFIX + owner)
  } catch {
    // 저장이 막힘 — 메모리로만(화면은 그대로)
  }
}

const onStorage = (e: StorageEvent) => {
  if (owner && e.key === PREFIX + owner) {
    picks = read(owner)
    emit()
  }
}

/** 지금 계정(승인된 거래처만 — 손님 · 승인 전은 null). 바뀌면 그 계정의 목록을 읽는다 */
export function bindOwner(id: string | null) {
  if (owner === id) return
  owner = id
  picks = id ? read(id) : EMPTY
  rejected = NO_REJECTED
  emit()
}

/** 한 품목 넣기 · 바꾸기(null이면 빼기) */
export function setPick(id: string, pick: Pick | null) {
  updatePicks((prev) => {
    const next = new Map(prev)
    if (pick) next.set(id, pick)
    else next.delete(id)
    return next
  })
}

export function updatePicks(
  fn: (prev: ReadonlyMap<string, Pick>) => ReadonlyMap<string, Pick>
) {
  picks = fn(picks)
  write()
  emit()
}

/** 로그아웃 — 이 브라우저의 담을 목록을 모두 지운다(계정 여럿이 쓴 브라우저도) */
export function forgetPicks() {
  picks = EMPTY
  rejected = NO_REJECTED
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k?.startsWith(PREFIX)) localStorage.removeItem(k)
    }
  } catch {
    // 저장이 막힘 — 지울 것도 없다
  }
  emit()
}

function subscribe(l: () => void) {
  listeners.add(l)
  if (listeners.size === 1) window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(l)
    if (!listeners.size) window.removeEventListener("storage", onStorage)
  }
}

/** 담을 목록 읽기 — 바뀌면 다시 그린다 */
export function usePicks(): ReadonlyMap<string, Pick> {
  return useSyncExternalStore(
    subscribe,
    () => picks,
    () => EMPTY
  )
}

/** 거절 품목 바꾸기(담기 결과 · 검토 상태) */
export function setRejected(next: ReadonlyMap<string, string>) {
  rejected = next.size ? next : NO_REJECTED
  emit()
}

/** 거절 품목 가운데 아직 담을 목록에 있는 것 → 사유 */
export function useRejected(): ReadonlyMap<string, string> {
  return useSyncExternalStore(
    subscribe,
    () => rejected,
    () => NO_REJECTED
  )
}
