"use client"

// 우편번호 찾기(⑪ — 주문서 배송지 · 가입 · 다시 신청 · 계정 정보 회사 주소(계약 1.10.0) — 그래서 kit에 둔다) — 카카오 우편번호 서비스(공식 안내 https://postcode.map.kakao.com/guide — 「Key를 발급 받을 필요가 없습니다」 ·
// 상업적 용도도 무료 · 하단 로고를 가리지 않는다 · 스크립트를 고치지 않는다). 팝업 방식: new kakao.Postcode({ oncomplete }).open()
// - 팝업 창은 하나(open({ popupKey }) — 이미 열린 창이면 그 창에 다시 띄운다 · 6차 고침 20)
// - 회사 주소(AddressFields)의 「사업장 주소」 칸은 눌러도 팝업 없이 잠긴 칸(6차 고침 20) — 우편번호 칸 · 「우편번호 찾기」 단추만 연다. 주문서 배송지는 그대로(두 칸)
// - 우편번호 · 기본 주소 칸은 읽기 전용 — 칸을 누르거나 Enter · Space로 팝업(6차 고침 17 · 2026-11-14 「직접 입력은 막혀있어야하고. 텍스트 필드 클릭해도
//   팝업창 열리는게 맞는거 같아」). 상세 주소만 손으로 적는다. 쓰는 쪽: const pc = usePostcode(…) → 두 칸에 readOnly={pc.locked} {...pc.trigger} · 옆에 <PostcodeButton pc={pc} />
// - 스크립트는 칸에 초점이 오거나 누를 때 처음 불러온다(쪽을 열 때 외부 스크립트를 받지 않는다 · 안 쓰는 사람에게 짐이 없다)
// - 못 불러오면(오류 · 8초 넘음) 그때만 두 칸을 풀고(읽기 전용 해제) 단추 자리에 안내 한 줄 — 손으로 적어 접수할 수 있다
//   (전 규칙 「칸을 읽기 전용으로 만들지 않는다」를 바꿈 — 막힌 길은 불러오기 실패 하나라 그때만 연다)
// - 고르면 같은 폼의 우편번호 · 주소 칸에 넣고 input 이벤트를 보낸다(칸은 처음 값만 받는 칸 — 사유 지우기 · 입력 보존이 같은 이벤트를 듣는다) → 상세 주소 칸에 초점
// - 이름: 안내 글은 window.kakao.Postcode, 옛 글 · 다른 판은 window.daum.Postcode — 둘 다 받는다
// CSP(lib/csp.ts): script-src · img-src https://t1.kakaocdn.net + frame-src https://postcode.map.kakao.com — 팝업도 새 창(about:blank)에 검색 화면을 iframe으로 끼우고
//   그 창은 이 문서의 CSP를 물려받는다(6차 검토 3 · 2026-11-13 실측 — frame-src가 없어 스테이징 팝업이 빈 창으로 멈췄다. 전에 적은 「frame-src는 필요 없다」는 추정이었고 틀렸다)
import { useState } from "react"
import { Button } from "@heroui/react"
import { SearchIcon } from "lucide-react"
import { componentsKitPostcodeButton as tx } from "@/lib/copy/ko"

const SRC =
  "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js"
const TIMEOUT = 8000
/** 팝업 창 이름(open의 popupKey) — 공식 안내 https://postcode.map.kakao.com/guide 「여러개의 팝업창이 뜨는 것을 방지하기 위해 팝업창의 Key값을 지정」 ·
 *  「지정하지 않을시 기본값은 '_blank'로 설정되어 계속 새창으로 열리게 됩니다」(6차 고침 20 — 두 번 누르면 창이 둘이었다) */
const POPUP_KEY = "b2b-postcode"

type PostcodeData = {
  zonecode: string
  roadAddress: string
  jibunAddress: string
  userSelectedType?: "R" | "J"
  buildingName?: string
}
type PostcodeCtor = new (opts: {
  oncomplete: (data: PostcodeData) => void
}) => { open(opts?: { popupKey?: string }): void }

declare global {
  interface Window {
    kakao?: { Postcode?: PostcodeCtor }
    daum?: { Postcode?: PostcodeCtor }
  }
}

const ctor = () => window.kakao?.Postcode ?? window.daum?.Postcode

let loading: Promise<PostcodeCtor> | null = null
function load(): Promise<PostcodeCtor> {
  const ready = ctor()
  if (ready) return Promise.resolve(ready)
  loading ??= new Promise<PostcodeCtor>((resolve, reject) => {
    const s = document.createElement("script")
    s.src = SRC
    s.async = true
    const timer = window.setTimeout(() => done(new Error("timeout")), TIMEOUT)
    function done(err?: Error) {
      window.clearTimeout(timer)
      const c = ctor()
      if (!err && c) resolve(c)
      else {
        s.remove()
        reject(err ?? new Error("no Postcode"))
      }
    }
    s.onload = () => done()
    s.onerror = () => done(new Error("load"))
    document.head.appendChild(s)
  }).catch((e) => {
    loading = null // 다음 누름에 다시 시도할 수 있게
    throw e
  })
  return loading
}

/** 같은 폼 안의 칸에 값을 넣고 input 이벤트 — React의 onInput · 입력 보존이 사람이 친 것처럼 받는다 */
function put(form: HTMLFormElement, name: string, value: string) {
  const el = form.elements.namedItem(name)
  if (!(el instanceof HTMLInputElement)) return
  const set = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set
  set?.call(el, value)
  el.dispatchEvent(new Event("input", { bubbles: true }))
}

// 여는 중(스크립트를 기다리는 동안) 두 번 눌러도 팝업 하나 — 화면에 우편번호 찾기는 한 번에 하나뿐이라 모듈 값으로 둔다(React ref를 훅 밖으로 넘기면 린트가 막는다)
let opening = false

/** 읽기 전용 칸 밑 안내(접근 이름과 함께 읽힘 — aria-describedby) */
export const POSTCODE_HINT = tx.nulreoseoUpyeonbeonho
export const POSTCODE_FAILED = tx.upyeonbeonhoChatgireul

export type Postcode = ReturnType<typeof usePostcode>

/** 우편번호 찾기 — 칸 두 개(우편번호 · 기본 주소)를 읽기 전용 + 누르면 팝업으로. 못 불러오면 locked=false(손으로 적기) */
export function usePostcode({
  zip = "zip",
  address = "address",
  detail = "detail",
}: {
  zip?: string
  address?: string
  detail?: string
} = {}) {
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle")

  /** from — 누른 칸 · 단추(그 폼에 값을 넣는다) */
  const find = async (from: Element) => {
    const form = from.closest("form")
    if (opening || state === "failed") return
    opening = true
    setState("loading")
    let Postcode: PostcodeCtor
    try {
      Postcode = await load()
    } catch {
      opening = false
      setState("failed")
      return
    }
    opening = false
    setState("idle")
    new Postcode({
      oncomplete: (d) => {
        if (!form) return
        const base =
          d.userSelectedType === "J"
            ? d.jibunAddress || d.roadAddress
            : d.roadAddress || d.jibunAddress
        put(form, zip, d.zonecode)
        put(
          form,
          address,
          d.buildingName ? `${base} (${d.buildingName})` : base
        )
        const next = form.elements.namedItem(detail)
        if (next instanceof HTMLInputElement) next.focus()
      },
    }).open({ popupKey: POPUP_KEY })
  }

  const locked = state !== "failed"
  return {
    state,
    find,
    locked,
    /** 읽기 전용 두 칸에 — 누름 · Enter · Space로 팝업, 초점이 오면 스크립트를 미리 불러 둔다 */
    trigger: locked
      ? {
          onClick: (e: React.MouseEvent) => void find(e.currentTarget),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key !== "Enter" && e.key !== " ") return
            e.preventDefault() // Enter가 폼을 보내지 않게 · Space가 쪽을 내리지 않게
            void find(e.currentTarget)
          },
          onFocus: () => void load().catch(() => {}),
        }
      : {},
  }
}

export function PostcodeButton({ pc }: { pc: Postcode }) {
  return (
    <>
      {pc.state === "failed" ? (
        <p
          role="status"
          data-slot="postcode-failed"
          className="text-sm break-keep text-warning-soft-foreground"
        >
          {POSTCODE_FAILED}
        </p>
      ) : (
        <Button
          variant="outline"
          isPending={pc.state === "loading"}
          onPress={(e) => void pc.find(e.target)}
          data-slot="postcode-find"
          className="shrink-0"
        >
          <SearchIcon aria-hidden className="size-4" />
          {tx.upyeonbeonhoChatgi}
        </Button>
      )}
    </>
  )
}
