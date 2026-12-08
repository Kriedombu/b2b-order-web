"use client"

// 회사 주소 칸 셋(6차 고침 17 — 가입 · 다시 신청 · 계정 정보 회사 연락처가 같이 쓴다): 우편번호(읽기 전용 + 우편번호 찾기) · 사업장 주소(읽기 전용 · 눌러도 팝업 없음 — 6차 고침 20) · 상세 주소(입력)
// 계약의 회사 주소는 한 칸(company.address — 계약 1.10.0)이라 보낼 때 「기본 주소 + 빈칸 + 상세 주소」로 잇는다(readAddress).
// 이미 저장된 주소는 나누지 않고 기본 주소 칸에 그대로 보인다 — 바꾸려면 우편번호 찾기로 다시 고른 뒤 상세 주소를 적는다
// 칸 이름: zip · address · addressDetail(주문서 배송지의 detail과 다른 이름 — 회사 칸에는 따로 보내는 상세 칸이 없다)
import { FormField } from "@/components/kit/form-field"
import { ZIP_HINT, isZip } from "@/components/kit/phone"
import {
  POSTCODE_HINT,
  type Postcode,
  PostcodeButton,
} from "@/components/kit/postcode-button"
import { componentsKitAddressFields as tx } from "@/lib/copy/ko"

/** 회사 주소 한 칸의 상한(계약 Company.address · 목 · 백엔드 120자) */
const ADDRESS_MAX = 120

export function AddressFields({
  pc,
  zip,
  address,
  errors,
}: {
  /** usePostcode({ detail: "addressDetail" }) */
  pc: Postcode
  zip?: string | null
  address?: string
  errors: Partial<Record<string, React.ReactNode>>
}) {
  return (
    <>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <FormField
          name="zip"
          label={tx.upyeonbeonho}
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          description={pc.locked ? POSTCODE_HINT : tx.sutja5jari}
          defaultValue={zip ?? undefined}
          error={errors.zip}
          readOnly={pc.locked}
          {...pc.trigger}
          className="w-40"
        />
        <div className="flex min-h-10 items-center sm:mt-6">
          <PostcodeButton pc={pc} />
        </div>
      </div>
      <FormField
        name="address"
        label={tx.saeopjangJuso}
        autoComplete="address-line1"
        maxLength={ADDRESS_MAX}
        // 6차 고침 20: 눌러도 팝업 없이 잠긴 칸 — 우편번호 칸 · 「우편번호 찾기」 단추만 연다
        description={pc.locked ? tx.upyeonbeonhoChatgiroChaewojim : undefined}
        defaultValue={address}
        error={errors.address}
        readOnly={pc.locked}
        // 7차 #6(잠긴 칸에 초점 · 입력 커서가 잡히지 않게): 잠긴 동안 Tab에서 빠지고(tabIndex -1) · 눌러도 초점이 가지 않고(누를 때 기본 동작 막음) ·
        //   커서 · 글 커서 모양 없음. disabled는 쓰지 않는다 — 보낼 때 FormData에서 빠져(fieldsOf) 「사업장 주소를 입력해 주십시오」로 막히고 글 대비가 반이 된다(7차 조사 실측)
        {...(pc.locked
          ? {
              tabIndex: -1,
              onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
              inputClassName: "caret-transparent cursor-default",
            }
          : {})}
      />
      <FormField
        name="addressDetail"
        label={tx.sangseJuso}
        optional
        autoComplete="address-line2"
        maxLength={60}
        description={tx.dongCheungHo}
        error={errors.addressDetail}
      />
    </>
  )
}

/** 세 칸 → 계약의 우편번호 · 주소 한 칸 + 칸 오류 */
export function readAddress(
  get: (name: string) => string,
  errs: Record<string, string>
) {
  const zip = get("zip")
  const address = [get("address"), get("addressDetail")]
    .filter(Boolean)
    .join(" ")
  if (!isZip(zip)) errs.zip = ZIP_HINT
  if (!get("address")) errs.address = tx.saeopjangJusoreul
  else if (address.length > ADDRESS_MAX)
    errs.addressDetail = tx.jusoneunModuJakkajiipnida(ADDRESS_MAX)
  return { zip, address }
}
