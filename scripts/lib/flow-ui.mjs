// 흐름 공용 도우미 — 쪽 열기 openPage · 누르기 press(W6 H-7 · K-59). scripts/flow/*.mjs는 page.goto · locator.click 대신 이것을 쓴다
// 까닭(W5 실측 「시간 초과」): `waitUntil: "load"`는 하이드레이션 끝을 뜻하지 않는다. 기계가 바쁘면 load 뒤 누른 클릭을
//   React가 하이드레이션 뒤로 미뤄 되살려(브라우저 CPU 20배 느림에서 누른 뒤 POST까지 5.7 ~ 7.3초 · 40배 9초 넘음) 「누른 뒤 8초 안에 결과」를
//   기다리는 시험이 하이드레이션 시간까지 셌다. 여기서 기다리면 시험의 기다림은 동작만 잰다
// 하이드레이션 표지: React가 처리기를 붙인 DOM 노드의 __reactProps$ 키(React 내부 — 판이 바뀌면 이 파일만 고친다)
// 자바스크립트를 끈 맥락(javaScriptEnabled: false — 자바스크립트 없이 도는지 보는 흐름)은 하이드레이션이 오지 않는다 — Next가 쪽에 심는
//   조각 자료(self.__next_f)가 없으면 기다리지 않는다. 기다림은 Node 쪽에서 돈다(그런 쪽은 setTimeout도 돌지 않는다)
const HYDRATE_TIMEOUT = 30_000

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** el(없으면 document.body)이 하이드레이션됐는가 — 자바스크립트가 꺼진 쪽이면 "no-js" */
function probe(el) {
  const target = el ?? document.body
  if (typeof self.__next_f === "undefined") return "no-js"
  return Object.keys(target).some((k) => k.startsWith("__reactProps$"))
    ? "yes"
    : "no"
}

async function waitFor(check, what, timeout = HYDRATE_TIMEOUT) {
  const start = Date.now()
  for (;;) {
    const state = await check()
    if (state !== "no") return state
    if (Date.now() - start > timeout)
      throw new Error(`${what} — ${timeout}ms 안에 하이드레이션되지 않았다`)
    await sleep(50)
  }
}

/** 그 요소가 하이드레이션될 때까지(자바스크립트가 꺼진 쪽이면 바로) */
export async function hydrated(locator, timeout = HYDRATE_TIMEOUT) {
  await locator.waitFor({ timeout })
  return waitFor(() => locator.evaluate(probe), String(locator), timeout)
}

/** 쪽 열기 — page.goto와 같은 인자 · 같은 반환(응답). 연 뒤 문서(body)의 하이드레이션까지 */
export async function openPage(page, url, options) {
  const res = await page.goto(url, options)
  if (res && res.status() < 400)
    await waitFor(
      () => page.evaluate(probe, null).catch(() => "no"),
      `${url} 쪽`
    )
  return res
}

/** 누르기 — locator.click과 같은 옵션. 누르기 전에 그 요소의 하이드레이션까지 */
export async function press(locator, options) {
  await hydrated(locator, options?.timeout ?? HYDRATE_TIMEOUT)
  return locator.click(options)
}

/** 계정 정보의 보기 → 수정 구역 열기(1.11.0 바 ② — components/kit/detail-section.tsx) — 그 구역이 보기면 「수정」을 눌러 폼(form[data-form=slot])을 연다. 이미 폼이면 그대로 */
export async function editSection(page, slot, timeout = 8000) {
  const form = page.locator(`form[data-form=${slot}]`)
  if (await form.count()) return form
  const edit = page.locator(`[data-section=${slot}] [data-slot=section-edit]`)
  await edit.waitFor({ timeout })
  await press(edit)
  await form.waitFor({ timeout })
  return form
}
