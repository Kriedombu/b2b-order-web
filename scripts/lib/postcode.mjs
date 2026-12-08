// 흐름 공용 — 우편번호 찾기로 주소 넣기(6차 고침 17 — 우편번호 · 기본 주소 칸은 읽기 전용이라 fill 대신 사람처럼 칸을 눌러 팝업에서 고른다)
// 카카오 스크립트(t1.kakaocdn.net)는 page.route로 가짜를 준다(외부 네트워크에 기대지 않음 — 진짜 팝업은 scripts/check-postcode-popup.mjs).
// 가짜는 open()이 곧바로 window.__postcodePick을 고른 값으로 돌려준다 — 한 쪽에서 여러 번 고를 수 있게 값은 부를 때마다 넣는다
import { press } from "./flow-ui.mjs"

export const KAKAO = "https://t1.kakaocdn.net/**"
export const FAKE = `window.daum = { Postcode: function (o) { this.open = function () { o.oncomplete(window.__postcodePick || { zonecode: "06236", roadAddress: "서울 강남구 테헤란로 1", jibunAddress: "서울 강남구 역삼동 1", userSelectedType: "R", buildingName: "" }) } } }`

const routed = new WeakSet()

/** 이 쪽의 카카오 스크립트를 가짜로(한 번만) */
export async function fakePostcode(page) {
  if (routed.has(page)) return
  routed.add(page)
  await page.route(KAKAO, (r) =>
    r.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: FAKE,
    })
  )
}

/** scope(폼) 안 우편번호 칸을 눌러 가짜 팝업에서 { zip, address }를 고른다 — 두 칸이 채워질 때까지 */
export async function pickAddress(page, scope, { zip, address }) {
  await fakePostcode(page)
  await page.evaluate(
    ([z, a]) => {
      window.__postcodePick = {
        zonecode: z,
        roadAddress: a,
        jibunAddress: a,
        userSelectedType: "R",
        buildingName: "",
      }
    },
    [zip, address]
  )
  const field = scope.locator("input[name=zip]")
  await press(field)
  await page.waitForFunction(
    ([el, z]) => el.value === z,
    [await field.elementHandle(), zip],
    { timeout: 8000 }
  )
}

/** 읽기 전용 칸을 비운다(빈 우편번호 거절을 볼 때 — 사람은 못 하지만 1.10.0 전 계정처럼 비어 있는 경우를 만든다) */
export const clearField = (locator) =>
  locator.evaluate((el) => {
    el.value = ""
  })
