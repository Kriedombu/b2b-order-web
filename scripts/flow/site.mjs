// 동작 시험 — 사이트 마무리(W1 단위 15): U27 약관 · U28 404 · 500 · 공유 미리보기(OG) · 바닥글 사업자 정보(A36)
// 1. 404: 없는 주소 → 404 · 한국어 · 처음으로 / 500: 검토 상태 ?state=crash → 500 · 한국어 · 다시 시도 · 오류 내용(스택)이 화면에 없다
// 2. 공유 미리보기: 첫 화면 머리에 og:image · og:locale ko_KR · 그 그림이 PNG 1200 × 630
// 3. 바닥글: 사업자 정보 여섯 칸(상호 · 대표자 · 사업자등록번호 · 통신판매업 신고 · 주소 · 고객센터) · 바닥글 링크마다 응답 200(없는 화면을 가리키지 않는다)
// 4. 약관 · 개인정보 처리방침: 지금 판 = 운영 설정(Settings.documents — 가입 · 주문 동의가 이 판)
import { openPage } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"
export const name = "사이트 마무리(약관 · 404 · 500 · 공유 미리보기 · 바닥글)"

export async function run({ browser, base }) {
  const failures = []
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  const page = await ctx.newPage()

  await section("1. 404 · 500", async () => {
    const r404 = await openPage(page, `${base}/nope`, { waitUntil: "load" })
    const t404 = await page.locator("main").innerText()
    const home = await page.locator('main a[href="/"]').count()
    const r500 = await openPage(page, `${base}/?state=crash`, {
      waitUntil: "load",
    })
    await page.locator("[data-slot=error-title]").waitFor({ timeout: 8000 })
    const t500 = await page.locator("main").innerText()
    const retry = await page.locator("[data-slot=error-retry]").count()
    if (
      r404?.status() !== 404 ||
      !t404.includes(ko.appNotFound.peijireulChateulSu) ||
      !home ||
      r500?.status() !== 500 ||
      !t500.includes(ko.appError.peijireulPyosihaji) ||
      !retry ||
      /검토용 화면 오류|at \w+ \(|Error:/.test(t500)
    )
      failures.push(
        `404 ${r404?.status()} · 「${t404.slice(0, 20)}」 · 처음으로 ${home} / 500 ${r500?.status()} · 「${t500.slice(0, 30)}」 · 다시 시도 ${retry} · 오류 내용 노출 ${/검토용 화면 오류|Error:/.test(t500)}`
      )
  })

  await section("2. 공유 미리보기", async () => {
    const html = await (await ctx.request.get(`${base}/`)).text()
    const meta = (p) =>
      html.match(new RegExp(`<meta property="${p}" content="([^"]+)"`))?.[1]
    const image = meta("og:image")
    const r = image
      ? await ctx.request.get(
          base + new URL(image).pathname + new URL(image).search
        )
      : null
    const buf = r ? await r.body() : Buffer.alloc(0)
    // PNG 머리(8바이트) 뒤 IHDR — 너비 · 높이(빅 엔디언 4바이트씩)
    const png = buf.subarray(1, 4).toString() === "PNG"
    const [w, h] = png ? [buf.readUInt32BE(16), buf.readUInt32BE(20)] : [0, 0]
    if (
      meta("og:locale") !== "ko_KR" ||
      !image ||
      r?.status() !== 200 ||
      !png ||
      w !== 1200 ||
      h !== 630
    )
      failures.push(
        `공유 미리보기: locale ${meta("og:locale")} · image ${image} · 응답 ${r?.status()} · PNG ${png} ${w}×${h}`
      )
  })

  await section("3. 바닥글", async () => {
    await openPage(page, `${base}/cart`, { waitUntil: "load" })
    const labels = await page
      .locator("footer [data-slot=business] dt")
      .evaluateAll((ds) => ds.map((d) => d.textContent.trim()))
    const links = await page
      .locator('footer nav[aria-label="하단 메뉴"] a')
      .evaluateAll((as) => as.map((a) => a.getAttribute("href")))
    const bad = []
    for (const href of links) {
      const r = await ctx.request.get(base + href)
      if (r.status() !== 200) bad.push(`${href} ${r.status()}`)
    }
    const need = [
      ko.common.sangho,
      ko.common.daepyoja,
      ko.common.saeopjadeungrokbeonho,
      "통신판매업 신고",
      ko.common.juso,
      ko.common.gogaeksenteo,
    ]
    if (need.some((n) => !labels.includes(n)) || !links.length || bad.length)
      failures.push(
        `바닥글: 사업자 정보 ${labels.join(",")} · 링크 ${links.length} · 200이 아닌 것 ${bad.join(" · ")}`
      )
  })

  await section("4. 약관 판", async () => {
    const settings = await (
      await ctx.request.get(`${base}/api/settings`)
    ).json()
    const seen = []
    for (const [path, doc] of [
      ["/terms", "terms"],
      ["/privacy", "privacy"],
    ]) {
      await openPage(page, base + path, { waitUntil: "load" })
      const v = await page.locator("[data-slot=doc-version]").innerText()
      const want = settings.documents.find((d) => d.doc === doc).version
      if (!v.includes(want)) seen.push(`${path} 「${v}」(기대 ${want})`)
    }
    if (seen.length) failures.push(`약관 판: ${seen.join(" · ")}`)
  })
  await ctx.close()

  if (failures.length) throw new Error(failures.join(" / "))
  return "404 · 500(한국어 · 오류 내용 숨김) · 공유 미리보기(PNG 1200×630) · 바닥글 사업자 정보 · 링크 200 · 약관 판"
}
