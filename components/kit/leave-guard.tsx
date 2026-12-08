"use client"

// 떠날 때 안내(6차 결과 「초안」 · 2026-11-15 결정 — 입력을 남기지 않고, 떠나면 입력이 사라진다고 모달로 안내하는 것이 일반적인 꼴)
// — 그 전의 초안 저장 · 되살리기(draft-store.ts — W8 개선 D22)를 없애고 이것으로 바꿨다. 남은 저장값(localStorage b2b-draft:*)은 한 번 지운다(LeaveGuard가 붙을 때).
// - 입력한 칸: 폼마다 고른 칸(fields)의 값이 처음 값(defaultValue)과 다르면 — 제출이 성공하면 clear()로 끈다(다음 입력에 다시 켜짐)
// - 앱 안 이동은 우리 모달(HeroUI AlertDialog — components/kit/confirm.tsx · 글은 lib/copy/ko.ts):
//   · 링크 누름 — 창(window)의 잡기 단계(capture)에서 같은 사이트 링크를 먼저 본다(Next Link · react-aria 링크 · NavProgress보다 앞) — 입력한 칸이 있으면 막고 묻는다
//   · react-aria 링크 이동(메뉴 항목 등 누름이 클릭보다 먼저인 것) — AriaRouter가 requestLeave로 감싼다
//   · 뒤로 · 앞으로 — 처음 입력하면 같은 주소로 기록 한 칸(표시 state.__leaveGuard)을 더해 둔다. 뒤로 가면 그 칸이 빠지며(같은 주소 — 화면 그대로) 묻는다:
//     「떠나기」 → 한 번 더 뒤로 · 「계속 입력」 → 그 칸을 다시 더한다. 그 칸이 남은 채 링크로 떠나면 replace로 그 칸을 바꿔 기록이 늘지 않게
//   7차 물음 4(「앞으로」가 한 번 머묾 — 6차 보고 재현: 제출 뒤 뒤로 → 앞으로가 같은 화면에 머묾): 어드민 레포와 같은 꼴로 —
//     안내가 꺼지면(입력이 처음 값으로 돌아옴 · 저장 뒤 그 화면에 머묾 — clear) 더해 둔 칸을 한 칸 뒤로 걷고(같은 주소) 그 popstate는 Next에 넘기지 않는다(창 잡기 단계에서 멈춤) ·
//     제출 성공 뒤 옮길 때는 done(주소) — 그 칸을 먼저 걷은 뒤 옮긴다(기록이 그 칸 없이 처음과 같다). 그 전 「돌아와 그 칸에 닿으면 한 번 더 뒤로」 규칙은 앞으로를 막아 뺐다
// - 새로고침 · 창 닫기 · 주소 직접 입력은 브라우저 기본 경고(beforeunload — 글은 브라우저가 정해 바꿀 수 없다)
// Next 16 문서 link.md 「Blocking navigation」(onNavigate)은 링크마다 달아야 해 앱 전체(약 70곳 · react-aria 링크)를 한 번에 덮지 못한다 — 그래서 잡기 단계 한 곳
import { useEffect, useRef, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"

import { ConfirmDialog } from "@/components/kit/confirm"
import { componentsKitLeaveGuard as tx } from "@/lib/copy/ko"

const OLD_DRAFT_PREFIX = "b2b-draft:"
const MARK = "__leaveGuard"

type Guard = { dirty: () => boolean; reset: () => void }
const guards = new Set<Guard>()
/** 지금 기록 칸이 우리가 더한 칸인가 */
let armed = false
/** 묻는 중 — 떠나기 · 계속 입력 */
let asking: { go: () => void; stay?: () => void } | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** 입력한 칸이 있는 폼이 하나라도 있나 */
export const anyDirty = () => [...guards].some((g) => g.dirty())
const resetAll = () => guards.forEach((g) => g.reset())

/** 더해 둔 칸을 한 칸 뒤로 걷는다(같은 주소 — Next에 넘기지 않음) · 걷은 뒤 then(1초 안에 popstate가 오지 않아도) */
function walkBack(then?: () => void) {
  if (!armed) return then?.()
  armed = false
  let done = false
  const swallow = (e: PopStateEvent) => {
    e.stopImmediatePropagation()
    finish()
  }
  const finish = () => {
    if (done) return
    done = true
    window.removeEventListener("popstate", swallow, true)
    then?.()
  }
  window.addEventListener("popstate", swallow, true)
  history.back()
  setTimeout(finish, 1000)
}

function arm() {
  if (armed) return
  try {
    history.pushState({ ...history.state, [MARK]: true }, "", location.href)
    armed = true
  } catch {
    // 기록을 못 더함 — 뒤로 가기는 묻지 않는다(링크 · 새로고침은 그대로)
  }
}

/** 떠나기 — 입력한 칸이 있으면 모달로 묻고(떠나기 → go), 없으면 바로 go */
export function requestLeave(go: () => void) {
  if (!anyDirty()) return go()
  asking = {
    go: () => {
      resetAll()
      go()
    },
  }
  emit()
}

type Router = ReturnType<typeof useRouter>
/** 앱 안 이동 — 우리가 더한 기록 칸 위면 replace(기록이 늘지 않게) */
export function leaveTo(router: Router, href: string) {
  if (armed) {
    armed = false
    router.replace(href)
  } else router.push(href)
}

type TextField = HTMLInputElement | HTMLTextAreaElement
const isText = (el: unknown): el is TextField =>
  el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement

/**
 * 폼 하나 — ref의 폼에서 fields 칸이 처음 값과 다르면 떠날 때 묻는다. fields는 바뀌지 않는 배열(모듈 상수)로.
 * 돌려준 clear()는 제출 성공 때 — 안내를 끈다(다음 입력에 다시 켜짐)
 */
export function useLeaveGuard(
  ref: React.RefObject<HTMLFormElement | null>,
  fields: readonly string[]
) {
  const router = useRouter()
  const guard = useRef<Guard | null>(null)
  useEffect(() => {
    const form = ref.current
    if (!form) return
    let cleared = false
    const els = () =>
      fields.map((n) => form.elements.namedItem(n)).filter(isText)
    const g: Guard = {
      dirty: () =>
        !cleared &&
        form.isConnected &&
        els().some((el) => el.value !== el.defaultValue),
      reset: () => {
        cleared = true
      },
    }
    guard.current = g
    guards.add(g)
    const onInput = (e: Event) => {
      const t = e.target as Partial<TextField> | null
      if (!t?.name || !fields.includes(t.name)) return
      cleared = false
      if (g.dirty()) arm()
      // 처음 값으로 돌아옴 — 더해 둔 칸을 걷는다(뒤로가 한 번 헛돌지 않게)
      else if (!anyDirty()) walkBack()
    }
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!g.dirty()) return
      e.preventDefault()
      // 옛 브라우저는 returnValue가 있어야 묻는다
      e.returnValue = ""
    }
    form.addEventListener("input", onInput)
    window.addEventListener("beforeunload", onUnload)
    return () => {
      guards.delete(g)
      if (guard.current === g) guard.current = null
      form.removeEventListener("input", onInput)
      window.removeEventListener("beforeunload", onUnload)
    }
  }, [ref, fields])
  return {
    /** 제출 성공 뒤 그 화면에 머묾 — 안내를 끄고 더해 둔 칸을 걷는다 */
    clear: () => {
      guard.current?.reset()
      if (!anyDirty()) walkBack()
    },
    /** 안내만 끈다(문서를 새로 여는 길 — 결제창 등) */
    release: () => guard.current?.reset(),
    /** 제출 성공 뒤 옮김 — 안내를 끄고 더해 둔 칸을 먼저 걷은 뒤 옮긴다(push · replace) · after는 옮긴 뒤(router.refresh 등) */
    done: (
      href: string,
      mode: "push" | "replace" = "push",
      after?: () => void
    ) => {
      guard.current?.reset()
      walkBack(() => {
        router[mode](href)
        after?.()
      })
    },
  }
}

/** (site) 레이아웃이 한 번 — 링크 · 뒤로 가기를 보고 모달을 둔다 · 옛 초안 저장값을 지운다 */
export function LeaveGuard() {
  const router = useRouter()
  const open = useSyncExternalStore(
    subscribe,
    () => asking !== null,
    () => false
  )
  useEffect(() => {
    // 옛 초안 저장값(b2b-draft:*) — 한 번 지운다(저장이 막힌 브라우저는 지울 것도 없다)
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i)
        if (k?.startsWith(OLD_DRAFT_PREFIX)) localStorage.removeItem(k)
      }
    } catch {
      // 저장이 막힘
    }
    const onClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return
      const a = (e.target as Element | null)?.closest?.("a[href]")
      if (!(a instanceof HTMLAnchorElement)) return
      if ((a.target && a.target !== "_self") || a.hasAttribute("download"))
        return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin) return
      // 같은 쪽(해시만) — 떠나지 않는다
      if (url.pathname === location.pathname && url.search === location.search)
        return
      const href = url.pathname + url.search + url.hash
      if (!anyDirty()) {
        if (!armed) return
        e.preventDefault()
        e.stopPropagation()
        leaveTo(router, href)
        return
      }
      e.preventDefault()
      e.stopPropagation()
      requestLeave(() => leaveTo(router, href))
    }
    const onPop = () => {
      const here = (history.state as Record<string, unknown> | null)?.[MARK]
      if (armed && !here) {
        // 우리가 더한 칸에서 뒤로 — 화면은 그대로(같은 주소)
        armed = false
        if (!anyDirty()) return history.back()
        asking = {
          go: () => {
            resetAll()
            history.back()
          },
          stay: arm,
        }
        emit()
        return
      }
    }
    window.addEventListener("click", onClick, true)
    window.addEventListener("popstate", onPop)
    return () => {
      window.removeEventListener("click", onClick, true)
      window.removeEventListener("popstate", onPop)
    }
  }, [router])

  return (
    <ConfirmDialog
      isOpen={open}
      onOpenChange={(v) => {
        if (v || !asking) return
        const stay = asking.stay
        asking = null
        emit()
        stay?.()
      }}
      icon="warning"
      tone="primary"
      title={tx.iHwamyeoneulTteonasigetseupnikka}
      body={<p className="text-sm break-keep">{tx.ipryeokhanNaeyongi}</p>}
      action={tx.tteonagi}
      cancel={tx.gyesokIpryeok}
      confirmData={{ "data-slot": "leave-confirm" }}
      onConfirm={() => {
        const go = asking?.go
        asking = null
        emit()
        go?.()
      }}
    />
  )
}
