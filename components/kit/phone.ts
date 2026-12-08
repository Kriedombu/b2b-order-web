// 전화 · 우편번호 꼴 — 화면이 서버보다 먼저 본다(계약 1.10.0 PhoneInput · 결정 ⑮ — 0으로 시작 · 숫자 9-11자리 · 하이픈은 있어도 없어도 · 우편번호 숫자 5자리)
// 목(lib/mock/account.ts) · 백엔드(src/shop/rules.ts PHONE_RE)와 같은 식. 가입 · 다시 신청 · 담당자 정보 · 회사 연락처가 같이 쓴다
import { componentsKitPhone as tx } from "@/lib/copy/ko"

export const PHONE_RE = /^0[0-9]{1,2}-?[0-9]{3,4}-?[0-9]{4}$/
export const isPhone = (v: string) => PHONE_RE.test(v.trim())
// 안내 글(6차 고침 20 — 전 「…(숫자 9-11자리 · 하이픈은 넣어도 빼도 돼요)」)
export const PHONE_HINT = tx.n0euroSijakhaneun

export const isZip = (v: string) => /^[0-9]{5}$/.test(v)
export const ZIP_HINT = tx.upyeonbeonhoChatgiRo
