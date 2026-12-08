// 레이아웃 게이트 — "반응형 = 폭마다 레이아웃이 바뀐다"를 수치로 막는다.
// "가로 스크롤 없음"만 보면 폰 폭 한 줄 화면도 통과한다. 그래서 다섯 가지를 같이 본다.
//   1. 모든 폭에서 가로 넘침이 없다 (WCAG 2.2 SC 1.4.10 Reflow — 최소 요건)
//   2. 1280px에서 본문 컨테이너가 넓게 쓰인다 — 데스크톱에서 모바일 한 줄 레이아웃이면 실패
//   3. 내비게이션이 폭에 맞게 바뀐다 — 넓으면 가로 메뉴, 좁으면 메뉴 버튼. 가로 메뉴의 지금 있는 곳(aria-current)은 하나 이하
//   4. 좁은 폭의 서랍 메뉴 — 링크마다: 누르면 서랍이 닫히고, 도착 화면에서 다시 열면 그 링크만 aria-current="page"(가로 메뉴도 그 링크만)
//      (backlog 10 · B2 — 쿼리가 붙은 메뉴(「/목록?상태=열림」)에서 쿼리 없는 같은 경로 메뉴가 켜지던 결함을 잡으려고 첫 링크에서 넓혔다 · backlog 45)
//   5. 불러올 때 브라우저 오류(pageerror)가 없다 — 화면이 죽으면 Next 오류 화면을 재고 다른 검사가 통과해 버린다(실측: 넘김 줄)
//   7. 거르기 서랍 상태 스위치(?state=filters — 프리셋 견본 목록) — 360은 아래 서랍이 열리고, 1280은 아래 서랍이 열리지 않는다
//      (넓은 폭은 오른쪽 서랍이거나 서랍 없이 왼쪽 칸 — 폭마다 다른 서랍을 두고 감춘 쪽까지 열던 결함 · backlog 49)
//   8. 고정 머리글(data-slot=site-header · backlog 36 · D55-① · 납품 조건 4-7) —
//      ① 360 · 1280에서 스크롤 뒤 머리글이 화면 위(top 0)에 남고 높이가 줄어든다(경로마다 — 짧아 스크롤이 안 되는 화면은 건너뛰고, 폭마다 잰 곳이 하나는 있어야)
//         + 양옆 — 360(틀이 화면을 꽉 채움)은 얇아진 머리글의 양옆 여백이 8px, 1280(바깥 여백 있음)은 머리글 내용이 옆으로 움직이지 않는다
//      ② Tab으로 앞으로 · Shift+Tab으로 뒤로 돌며 초점 요소가 머리글 밑에 통째로 숨지 않는다(WCAG 2.2 SC 2.4.11 — scroll-padding-top)
//      ③ 200% 확대(1280 × 900 창 → 640 × 450 CSS px)에서 얇아진 머리글이 화면 높이의 20% 이하 — 표준에 수치가 없어 정한 값(추정 아님 · 정한 기준)
//      ④ 움직임 줄이기(prefers-reduced-motion)면 머리글 · 얇아지는 칸에 전환이 없다
//   9. 맨 위로 떠 있는 단추(data-slot=back-to-top · backlog 37 · D55-② · 납품 조건 4-8) —
//      ① 360 · 1280 경로마다 맨 위에서는 없고, 한 화면 넘게 내리면 보인다(짧은 화면은 건너뛰고, 폭마다 잰 곳이 하나는 있어야)
//      ② 24 × 24 CSS px 이상(SC 2.5.8) · 접근 이름이 한국어 ③ 맨 아래에서 다른 누르는 요소를 가리지 않고(겹친 곳의 맨 위가 단추면 가림),
//         중간에서 떠 있는 · 고정된 누르는 요소를 가리지 않는다 ④ Tab으로 닿고, Enter로 맨 위 + 초점이 본문 첫머리(<main>)
//      ⑤ 알림(토스트)이 떠도 상자가 겹치지 않는다(360 · 1280 — /kit/feedback의 알림 단추) ⑥ 서랍 · 확인 창이 열리면 상자가 겹치지 않는다(360 메뉴 서랍)
//      ⑦ 아래 고정 행동 막대([data-float-avoid])가 생겨도 상자가 겹치지 않는다(360 · 1280 — 시험이 막대를 넣는다)
//   10. 404 화면도 셸이 하나다(W6 재검토 WR-07) — 사이트 화면의 notFound()(없는 상품 · 주문)와 없는 주소 둘 다 응답 404 · 머리글 하나 · main 하나.
//       사이트 화면 404가 루트 not-found(셸을 스스로 그림)로 떨어져 사이트 레이아웃 셸 안에 셸이 또 그려지던 것(app/(site)/not-found.tsx가 막는다)
//   6. 응답이 200대다 — 경로가 없으면 404 화면(셸 + Container)을 재고 넘침 · 폭 검사가 통과해 버린다.
//      경로는 대장(lib/presets/registry.json)에서도 만들어지므로(backlog 30 · B39) 대장의 틀린 경로를 여기서 막는다
// 폭: 320 · 360 · 768 · 1280(크롬). 파이어폭스 · 웹킷의 320 넘침은 scripts/check-layout-engines.mjs(입력 · fieldset 고유 폭이 엔진마다 달라 크롬만으로는 못 잡는다)
// 사용: pnpm build 뒤 `pnpm check:layout` (next start를 빈 포트에 스스로 띄우고 끈다 — scripts/lib/server.mjs)
// 브라우저가 없으면: pnpm exec playwright install chromium

import { chromium } from "playwright"

import { gateUser, logIn, userFor } from "./lib/login.mjs"
import { layoutPaths, presetSamples, presetStatePaths } from "./lib/paths.mjs"
import { startServer } from "./lib/server.mjs"
import { ko } from "../lib/copy/ko.ts"

// 검사할 경로 — scripts/paths/*.json(파생 레포는 주요 페이지를 그 파일에 더한다) + 프리셋 대장의 견본 화면 넷 · LAYOUT_PATHS가 있으면 그것
// + 프리셋 견본 첫 화면의 보조 칸 오류 상태(?state=aux-error — 그 칸만 오류 글로 바뀐 배치도 폭마다 잰다 · backlog 43)
const PATHS = [
  ...new Set([
    ...layoutPaths(),
    ...(process.env.LAYOUT_PATHS
      ? []
      : presetSamples()
          .flatMap(presetStatePaths)
          .filter((p) => p.endsWith("?state=aux-error"))),
  ]),
]
const WIDTHS = [320, 360, 768, 1280]
// 10. 404 화면 — 사이트 화면의 notFound()(없는 상품 · 없는 주문 — 주문은 로그인해야 404라 계정은 userFor(게이트 계정)) · 없는 주소
const NOT_FOUND_PATHS = [
  "/products/no-such-id",
  "/my/orders/no-such",
  "/no-such-page",
]
let notFoundChecked = 0 // 320 — 가장 좁은 흔한 폭(W6 W-03 · 브라우저 점검 12)
const DESKTOP_MIN_CONTAINER = 960 // 1280px에서 본문 컨테이너 최소 폭
const HEADER = "[data-slot=site-header]"
const ZOOM_MAX_RATIO = 0.2 // 200% 확대에서 얇아진 머리글 높이 / 화면 높이 상한(8-③)

const failures = []
const seenMenus = new Set() // 잰 서랍 메뉴(링크 묶음)
const server = await startServer("LAYOUT_PORT")
const BASE = server.base
const USER = gateUser()

/** 새 페이지 — 견본 사용자로 시험 로그인한 맥락에서(목은 쿠키가 없으면 손님이다 · backlog 55). 닫으면 맥락째 닫는다.
 *  path를 주면 그 경로의 계정(손님 경로 — site.json flow.guest — 면 손님) */
async function newPage(browser, viewport, path) {
  const ctx = await browser.newContext({ viewport })
  await logIn(ctx, BASE, path ? userFor(path) : USER)
  const page = await ctx.newPage()
  const close = page.close.bind(page)
  page.close = async () => {
    await close()
    await ctx.close()
  }
  return page
}

// 4. 서랍 메뉴 — 같은 메뉴(링크 묶음)는 한 번만 잰다. 경로마다 머리글이 다를 수 있어(프리셋) 경로마다 열어 보고 새 묶음이면 잰다
//    이 사이트의 페이지 링크마다(바깥 주소 · #해시 링크는 건너뛴다) 차례로 누른다 — 지금 페이지가 아닌 첫 링크부터 한 바퀴 돌아
//    늘 다른 화면으로 옮겨 간다(도착 화면에서 aria-current가 옮겨 갔는지 보려고). 도착 화면에서는 서랍 메뉴와
//    가로 메뉴(좁은 폭에서는 감춰졌지만 문서에 있다) 모두 그 링크만 aria-current="page"여야 한다
//    페이지를 새로 불러오면(없는 페이지 404 · next/link가 아닌 링크) 서랍이 저절로 사라져 닫힘을 잴 수 없다 — 그것도 실패로 적는다
//    (실측: Next는 없는 경로로 옮길 때 페이지를 새로 불러온다 — 자리표시 메뉴가 없는 페이지를 가리키면 이 검사가 헛돈다)
async function checkMenuDrawer(browser, path, seen) {
  const at = `${path} @ 360px 서랍 메뉴`
  const page = await newPage(browser, { width: 360, height: 900 })
  try {
    await page.goto(BASE + path, { waitUntil: "load" })
    const trigger = page
      .locator("[data-slot=site-nav-mobile-trigger]")
      .filter({ visible: true })
      .first()
    if (!(await trigger.count())) return // 메뉴 단추가 없으면 3번 검사가 이미 적는다
    const menu = page.locator("[data-slot=site-nav-mobile]")
    await trigger.click()
    await menu.waitFor({ state: "visible", timeout: 5000 })
    const links = await menu.locator("a[href]").evaluateAll((as) =>
      as.map((a) => ({
        href: a.getAttribute("href"),
        same: a.origin === location.origin && !a.hash,
        here: a.pathname === location.pathname && a.search === location.search,
      }))
    )
    if (!links.length) {
      failures.push(`${at}: 서랍 안 메뉴에 링크가 없다`)
      return
    }
    const key = links.map((l) => l.href).join(" ")
    if (seen.has(key)) return
    seen.add(key)
    const pages = links.map((l, i) => i).filter((i) => links[i].same)
    if (!pages.length) {
      failures.push(`${at}: 서랍 안 메뉴에 이 사이트의 페이지 링크가 없다`)
      return
    }
    // 지금 페이지가 아닌 첫 링크부터 한 바퀴 — [다른 곳, …, 끝, 처음, …]
    const from = Math.max(
      0,
      pages.findIndex((i) => !links[i].here)
    )
    const order = [...pages.slice(from), ...pages.slice(0, from)]
    const currentOf = (sel) =>
      page
        .locator(`${sel} a[aria-current="page"]`)
        .evaluateAll((as) => as.map((a) => a.getAttribute("href")))
    // 서랍은 열린 채로 시작하고, 링크마다 도착 화면에서 다시 연 채로 다음 링크를 누른다
    for (const index of order) {
      const { href } = links[index]
      const target = new URL(href, BASE)
      const now = new URL(page.url())
      if (now.pathname === target.pathname && now.search === target.search)
        continue // 지금 화면 — 옮겨 가지 않는다
      await page.evaluate(() => (window.__layoutGateMark = true))
      await menu.locator("a[href]").nth(index).click()
      await page.waitForURL(
        (u) => u.pathname === target.pathname && u.search === target.search,
        { timeout: 10000, waitUntil: "commit" }
      )
      await page.waitForLoadState("load")
      const sameDocument = await page
        .evaluate(() => window.__layoutGateMark === true)
        .catch(() => false)
      if (!sameDocument) {
        failures.push(
          `${at}: 링크(${href})가 페이지를 새로 불러왔다 — 없는 페이지(404)를 가리키거나 next/link가 아니다. 서랍이 닫히는지 잴 수 없다`
        )
        return
      }
      const closed = await menu
        .waitFor({ state: "hidden", timeout: 3000 })
        .then(() => true)
        .catch(() => false)
      if (!closed) {
        failures.push(
          `${at}: 링크(${href})를 눌러 옮겼는데 서랍이 열린 채다 — 링크를 누르면 닫아야 한다`
        )
        return
      }
      await trigger.click()
      await menu.waitFor({ state: "visible", timeout: 5000 })
      for (const [name, sel] of [
        ["서랍 메뉴", "[data-slot=site-nav-mobile]"],
        ["가로 메뉴", "header [data-slot=site-nav-desktop]"],
      ]) {
        const current = await currentOf(sel)
        if (current.length !== 1 || current[0] !== href)
          failures.push(
            `${at}: 도착 화면(${href})의 ${name}에 aria-current="page" 링크가 ${current.length}개${current.length ? ` (${current.join(", ")})` : ""} — 그 링크 하나여야 한다`
          )
      }
    }
  } catch (error) {
    failures.push(`${at}: 실행 오류 ${error.message.split("\n")[0]}`)
  } finally {
    await page.close()
  }
}

// 8-① 고정 머리글 — 지금 페이지를 내려 머리글의 자리 · 높이를 잰다. 짧은 화면(더 내릴 곳이 200px 미만)은 null(건너뜀)
//      내린 채로 둔다 — 쓰는 쪽은 이 뒤에 페이지를 닫는다
async function measureStickyHeader(page) {
  return page.evaluate(async (sel) => {
    const header = document.querySelector(sel)
    if (!header) return { missing: true }
    const before = header.getBoundingClientRect().height
    // 양옆 — 머리글 틀(Container)의 여백 · 첫 링크(로고)의 왼쪽 끝
    const frame = header.querySelector(':scope > [data-slot="container"]')
    const side = () =>
      frame && {
        padLeft: parseFloat(getComputedStyle(frame).paddingLeft),
        padRight: parseFloat(getComputedStyle(frame).paddingRight),
        logo: frame.querySelector("a")?.getBoundingClientRect().left ?? null,
      }
    const sideBefore = side()
    // 머리글 위에 다른 칸(검토 막대 등)이 있으면 그만큼 더 내려야 머리글이 붙는다 — 머리글 원래 자리(offset)에서 200px 넘게 내릴 곳이 없는 짧은 화면은 재지 않는다
    const offset = header.getBoundingClientRect().top + window.scrollY
    const room = document.documentElement.scrollHeight - window.innerHeight
    if (room < offset + 200) return null
    window.scrollTo(0, Math.min(offset + 400, room))
    await new Promise((r) => setTimeout(r, 300)) // 얇아지는 전환(150ms)이 끝난 자리
    const box = header.getBoundingClientRect()
    return {
      before,
      after: box.height,
      top: box.top,
      sideBefore,
      sideAfter: side(),
    }
  }, HEADER)
}
const stickyMeasured = { 360: 0, 1280: 0 }

// 8-② 초점이 머리글 밑에 숨지 않는다 — Tab으로 앞으로 STEPS번, Shift+Tab으로 뒤로 STEPS번. 초점 요소마다 머리글 아래 · 화면 안에 보이는 부분이
//      없으면(통째로 가림 — SC 2.4.11) 실패. 머리글 안 · 떠 있는(fixed) 요소 · 대화 상자 안은 재지 않는다
//      뒤로 돌 때가 잡는 자리다 — 위에 있던 요소를 화면 위 끝으로 끌어와 머리글 밑에 둔다(scroll-padding-top이 없으면)
const FOCUS_STEPS = 40
let focusChecked = 0
async function checkFocusObscured(browser, path, width) {
  const at = `${path} @ ${width}px 초점 · 머리글`
  const page = await newPage(browser, {
    width,
    height: width < 768 ? 800 : 900,
  })
  try {
    await page.goto(BASE + path, { waitUntil: "load" })
    await page.waitForTimeout(300)
    const hidden = []
    let seen = 0
    for (const key of [
      ...Array(FOCUS_STEPS).fill("Tab"),
      ...Array(FOCUS_STEPS).fill("Shift+Tab"),
    ]) {
      await page.keyboard.press(key)
      const r = await page.evaluate((sel) => {
        const el = document.activeElement
        const header = document.querySelector(sel)
        if (!el || el === document.body || !header || header.contains(el))
          return null
        for (let n = el; n && n !== document.body; n = n.parentElement)
          if (
            getComputedStyle(n).position === "fixed" ||
            n.matches("[role=dialog],[role=alertdialog]")
          )
            return null
        const h = header.getBoundingClientRect()
        const b = el.getBoundingClientRect()
        if (!b.width && !b.height) return null
        const top = Math.max(b.top, h.bottom)
        const bottom = Math.min(b.bottom, window.innerHeight)
        const name = (
          el.getAttribute("aria-label") ||
          el.textContent ||
          el.tagName
        )
          .trim()
          .slice(0, 24)
        return { hidden: bottom <= top && b.bottom > h.top - 1, name }
      }, HEADER)
      if (!r) continue
      seen++
      if (r.hidden) hidden.push(`${key} → 「${r.name}」`)
    }
    if (!seen) failures.push(`${at}: Tab으로 닿은 본문 요소가 없다`)
    if (hidden.length)
      failures.push(
        `${at}: 초점 요소가 머리글 밑에 숨었다 ${hidden.length}번(SC 2.4.11) — ${hidden.slice(0, 3).join(" · ")}`
      )
    focusChecked++
  } catch (error) {
    failures.push(`${at}: 실행 오류 ${error.message.split("\n")[0]}`)
  } finally {
    await page.close()
  }
}

// 8-③ 200% 확대 — 1280 × 900 창을 200%로 키운 화면(640 × 450 CSS px). 내린 뒤 머리글이 위에 남고 화면 높이의 ZOOM_MAX_RATIO 이하
// 8-④ 움직임 줄이기 — 머리글과 그 안 Container에 걸린 전환 시간이 0
let zoomChecked = 0
async function checkZoomAndMotion(browser, path) {
  const at = `${path} @ 200%(640 × 450)`
  const ctx = await browser.newContext({
    viewport: { width: 640, height: 450 },
    reducedMotion: "reduce",
  })
  await logIn(ctx, BASE, USER)
  const page = await ctx.newPage()
  try {
    await page.goto(BASE + path, { waitUntil: "load" })
    await page.waitForTimeout(300)
    const motion = await page.evaluate((sel) => {
      const header = document.querySelector(sel)
      if (!header) return null
      // transition-none은 속성만 none으로 둔다(시간은 남는다) — 속성이 none이 아니고 시간이 0보다 큰 것만 전환이다
      return [
        header,
        ...header.querySelectorAll(":scope > [data-slot=container]"),
      ]
        .map((el) => getComputedStyle(el))
        .filter(
          (cs) =>
            cs.transitionProperty !== "none" &&
            cs.transitionDuration.split(",").some((v) => parseFloat(v) > 0)
        )
        .map((cs) => `${cs.transitionProperty} ${cs.transitionDuration}`)
    }, HEADER)
    if (motion === null) {
      failures.push(`${at}: 머리글(${HEADER})이 없다`)
      return
    }
    if (motion.length)
      failures.push(
        `${path}: 움직임 줄이기인데 머리글에 전환이 남았다(${motion.join(" · ")}) — motion-reduce:transition-none`
      )
    const m = await measureStickyHeader(page)
    if (!m) return
    zoomChecked++
    if (Math.abs(m.top) > 1)
      failures.push(
        `${at}: 내린 뒤 머리글이 화면 위에 없다(top ${Math.round(m.top)}px)`
      )
    if (m.after > 450 * ZOOM_MAX_RATIO)
      failures.push(
        `${at}: 내린 뒤 머리글 ${Math.round(m.after)}px = 화면 높이의 ${Math.round((m.after / 450) * 100)}% > ${ZOOM_MAX_RATIO * 100}% — 본문을 너무 가린다`
      )
  } catch (error) {
    failures.push(`${at}: 실행 오류 ${error.message.split("\n")[0]}`)
  } finally {
    await ctx.close()
  }
}

// 9. 맨 위로 떠 있는 단추 — 페이지 안 도우미(addScriptTag): 보이는가 · 단추가 가리는 누르는 요소
const FAB = "[data-slot=back-to-top]"
const FAB_HELPER = `window.__fab = {
  el: () => document.querySelector(${JSON.stringify(FAB)}),
  visible(el = this.el()) {
    if (!el) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"
  },
  box() { const r = this.el().getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } },
  // scope "all": 모든 누르는 요소 · "fixed": 떠 있는(fixed · sticky 조상) 것만 — 단추와 상자가 겹치고, 겹친 곳 가운데의 맨 위가 단추면 가린 것
  covered(scope) {
    const fab = this.el()
    const b = fab.getBoundingClientRect()
    const floating = (el) => {
      for (let n = el; n; n = n.parentElement) {
        const p = getComputedStyle(n).position
        if (p === "fixed" || p === "sticky") return true
      }
      return false
    }
    const out = []
    const sel = 'a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=switch],[role=checkbox],[role=radio],[role=tab],[tabindex]:not([tabindex="-1"])'
    for (const el of document.querySelectorAll(sel)) {
      if (fab.contains(el)) continue
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      const x1 = Math.max(b.left, r.left), x2 = Math.min(b.right, r.right)
      const y1 = Math.max(b.top, r.top), y2 = Math.min(b.bottom, r.bottom)
      if (x2 <= x1 || y2 <= y1) continue
      if (scope === "fixed" && !floating(el)) continue
      const top = document.elementFromPoint((x1 + x2) / 2, (y1 + y2) / 2)
      if (top && fab.contains(top))
        out.push((el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 24))
    }
    return out
  },
  // 단추 상자와 겹치는 선택자 요소(보이는 것)
  overlaps(sel) {
    if (!this.visible()) return []
    const b = this.el().getBoundingClientRect()
    return [...document.querySelectorAll(sel)].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width && r.height && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top
    }).map((el) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 24))
  },
}`
const fabSeen = { 360: 0, 1280: 0 }
const fabRuns = { keys: 0, toast: 0, dialog: 0, bar: 0 }
const settle = (page, ms = 400) => page.waitForTimeout(ms)
const scrollTo = (page, where) =>
  page.evaluate((w) => {
    const room = document.documentElement.scrollHeight - window.innerHeight
    const y =
      w === "max"
        ? room
        : w === "mid"
          ? Math.round(window.innerHeight + (room - window.innerHeight) / 2)
          : 0
    window.scrollTo({ top: y, behavior: "instant" })
    return { room, inner: window.innerHeight }
  }, where)

// 9-① · ② · ③ — 지금 페이지(맨 위)에서. 짧은 화면(더 내릴 곳이 한 화면의 1.25배 미만)은 건너뛴다
async function checkBackToTop(page, at, width) {
  await page.addScriptTag({ content: FAB_HELPER })
  if (await page.evaluate(() => window.__fab.visible()))
    failures.push(`${at}: 맨 위에서 맨 위로 단추가 보인다 — 내린 뒤에만`)
  const { room, inner } = await scrollTo(page, "max")
  if (room < inner * 1.25) return
  await settle(page)
  const m = await page.evaluate(() => {
    const f = window.__fab
    if (!f.visible()) return null
    const btn = f.el().querySelector("button") ?? f.el()
    return {
      box: f.box(),
      name: btn.getAttribute("aria-label") || btn.textContent.trim(),
      covered: f.covered("all"),
    }
  })
  if (!m) {
    failures.push(`${at}: 맨 아래까지 내렸는데 맨 위로 단추가 없다`)
    return
  }
  fabSeen[width]++
  if (m.box.w < 24 || m.box.h < 24)
    failures.push(
      `${at}: 맨 위로 단추가 ${Math.round(m.box.w)} × ${Math.round(m.box.h)}px — 24 × 24 이상(SC 2.5.8)`
    )
  if (!/[가-힣]/.test(m.name))
    failures.push(
      `${at}: 맨 위로 단추의 접근 이름이 한국어가 아니다(「${m.name}」)`
    )
  if (m.covered.length)
    failures.push(
      `${at}: 맨 아래에서 맨 위로 단추가 누르는 요소를 가린다 — ${m.covered.join(" · ")}`
    )
  await scrollTo(page, "mid")
  await settle(page)
  const mid = await page.evaluate(() =>
    window.__fab.visible() ? window.__fab.covered("fixed") : []
  )
  if (mid.length)
    failures.push(
      `${at}: 중간에서 맨 위로 단추가 떠 있는 누르는 요소를 가린다 — ${mid.join(" · ")}`
    )
}

// 9-④ 키보드 — 맨 아래에서 단추 바로 앞 요소에 초점 → Tab이면 단추 → Enter면 맨 위 + 초점이 <main>(또는 그 안)
async function checkBackToTopKeys(browser, path, width) {
  const at = `${path} @ ${width}px 맨 위로 키보드`
  const page = await newPage(browser, {
    width,
    height: width < 768 ? 800 : 900,
  })
  try {
    await page.goto(BASE + path, { waitUntil: "load" })
    await page.addScriptTag({ content: FAB_HELPER })
    const { room, inner } = await scrollTo(page, "max")
    if (room < inner * 1.25) return
    await settle(page)
    const ready = await page.evaluate(() => {
      const f = window.__fab
      if (!f.visible()) return "없음"
      const sel =
        'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])'
      const all = [...document.querySelectorAll(sel)].filter(
        (el) => el.getClientRects().length && el.tabIndex >= 0
      )
      const btn = f.el().querySelector("button")
      const i = all.indexOf(btn)
      if (i < 1) return "앞 요소 없음"
      all[i - 1].focus({ preventScroll: true })
      return "준비"
    })
    if (ready !== "준비") {
      failures.push(`${at}: 맨 아래에서 잴 수 없다(${ready})`)
      return
    }
    await page.keyboard.press("Tab")
    const reached = await page.evaluate(() =>
      window.__fab.el().contains(document.activeElement)
    )
    if (!reached) {
      failures.push(`${at}: 바닥글 다음 Tab이 맨 위로 단추에 닿지 않는다`)
      return
    }
    await page.keyboard.press("Enter")
    await page
      .waitForFunction(() => window.scrollY <= 1, null, { timeout: 3000 })
      .catch(() => {})
    const after = await page.evaluate(() => {
      const main = document.querySelector("main")
      const a = document.activeElement
      return {
        y: Math.round(window.scrollY),
        focus: !!main && (a === main || main.contains(a)),
        active: a?.tagName ?? "없음",
      }
    })
    fabRuns.keys++
    if (after.y > 1)
      failures.push(
        `${at}: Enter를 눌렀는데 맨 위가 아니다(scrollY ${after.y})`
      )
    if (!after.focus)
      failures.push(
        `${at}: Enter 뒤 초점이 본문 첫머리(<main>)가 아니다(${after.active})`
      )
  } catch (error) {
    failures.push(`${at}: 실행 오류 ${error.message.split("\n")[0]}`)
  } finally {
    await page.close()
  }
}

// 9-⑤ 알림 — 맨 아래에서 알림 단추(화면 밖이어도 누름 — 스크롤하지 않게 element.click())를 누르고, 알림과 단추의 상자가 겹치지 않는다
async function checkBackToTopToast(browser, path, width) {
  const at = `${path} @ ${width}px 맨 위로 · 알림`
  const page = await newPage(browser, {
    width,
    height: width < 768 ? 800 : 900,
  })
  try {
    await page.goto(BASE + path, { waitUntil: "load" })
    await page.addScriptTag({ content: FAB_HELPER })
    const { room, inner } = await scrollTo(page, "max")
    if (room < inner * 1.25) {
      failures.push(
        `${at}: 화면이 짧아 맨 위로 단추가 나오지 않는다 — 알림 겹침을 잴 수 없다`
      )
      return
    }
    await settle(page)
    const fired = await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((x) =>
        x.textContent.includes(ko.componentsKitToaster.alrim)
      )
      b?.click()
      return !!b
    })
    if (!fired) {
      failures.push(`${at}: 알림 단추(글자에 「알림」)가 없다`)
      return
    }
    await page
      .locator(".toast-region .toast")
      .first()
      .waitFor({ timeout: 5000 })
    await settle(page, 900) // 알림이 들어오는 움직임(350ms) + 단추가 비키는 재기(450ms)
    const r = await page.evaluate(() => ({
      shown: window.__fab.visible(),
      hits: window.__fab.overlaps(".toast-region .toast"),
    }))
    fabRuns.toast++
    if (!r.shown) failures.push(`${at}: 알림이 뜨자 맨 위로 단추가 사라졌다`)
    if (r.hits.length)
      failures.push(
        `${at}: 맨 위로 단추가 알림과 겹친다 — ${r.hits.join(" · ")}`
      )
  } catch (error) {
    failures.push(`${at}: 실행 오류 ${error.message.split("\n")[0]}`)
  } finally {
    await page.close()
  }
}

// 9-⑦ 아래 고정 행동 막대 — 시험이 넣는다(components/site/back-to-top.tsx와 겹침). 맨 아래에서 폭 전체 · 높이 72px 막대
//      ([data-float-avoid] · 오른쪽 끝에 단추)를 문서에 넣고, 단추가 그 위로 비켜 상자가 겹치지 않는지 잰다
async function checkBackToTopBar(browser, path, width) {
  const at = `${path} @ ${width}px 맨 위로 · 아래 고정 막대`
  const page = await newPage(browser, {
    width,
    height: width < 768 ? 800 : 900,
  })
  try {
    await page.goto(BASE + path, { waitUntil: "load" })
    await page.addScriptTag({ content: FAB_HELPER })
    const { room, inner } = await scrollTo(page, "max")
    if (room < inner * 1.25) {
      failures.push(
        `${at}: 화면이 짧아 맨 위로 단추가 나오지 않는다 — 막대 겹침을 잴 수 없다`
      )
      return
    }
    await settle(page)
    await page.evaluate(() => {
      const bar = document.createElement("div")
      bar.setAttribute("data-float-avoid", "")
      bar.setAttribute("data-gate-bar", "")
      bar.style.cssText =
        "position:fixed;left:0;right:0;bottom:0;height:72px;z-index:20;display:flex;justify-content:flex-end;align-items:center;padding:0 16px;background:#eee"
      const b = document.createElement("button")
      b.textContent = "행동"
      b.style.cssText = "width:120px;height:44px"
      bar.append(b)
      document.body.append(bar)
    })
    await settle(page, 900) // 단추가 비키는 재기(다음 프레임 + 450ms)
    const r = await page.evaluate(() => ({
      shown: window.__fab.visible(),
      hits: window.__fab.overlaps("[data-gate-bar]"),
    }))
    fabRuns.bar++
    if (!r.shown) failures.push(`${at}: 막대가 생기자 맨 위로 단추가 사라졌다`)
    if (r.hits.length)
      failures.push(
        `${at}: 맨 위로 단추가 아래 고정 막대([data-float-avoid])와 겹친다 — 막대 위로 비켜야`
      )
  } catch (error) {
    failures.push(`${at}: 실행 오류 ${error.message.split("\n")[0]}`)
  } finally {
    await page.close()
  }
}

// 9-⑥ 서랍 · 확인 창 — 맨 아래에서 360 메뉴 서랍을 열면 단추 상자가 열린 창과 겹치지 않는다(덮개 아래 · 또는 감춤)
async function checkBackToTopDialog(browser, path) {
  const at = `${path} @ 360px 맨 위로 · 서랍`
  const page = await newPage(browser, { width: 360, height: 800 })
  try {
    await page.goto(BASE + path, { waitUntil: "load" })
    await page.addScriptTag({ content: FAB_HELPER })
    const { room, inner } = await scrollTo(page, "max")
    if (room < inner * 1.25) return
    await settle(page)
    if (!(await page.evaluate(() => window.__fab.visible()))) return
    await page
      .locator("[data-slot=site-nav-mobile-trigger]")
      .filter({ visible: true })
      .first()
      .click()
    await page
      .getByRole("dialog")
      .first()
      .waitFor({ state: "visible", timeout: 5000 })
    await settle(page, 500)
    const hits = await page.evaluate(() =>
      window.__fab.overlaps("[role=dialog],[role=alertdialog]")
    )
    fabRuns.dialog++
    if (hits.length)
      failures.push(
        `${at}: 열린 창과 맨 위로 단추의 상자가 겹친다 — 창이 열리면 단추를 감춘다`
      )
  } catch (error) {
    failures.push(`${at}: 실행 오류 ${error.message.split("\n")[0]}`)
  } finally {
    await page.close()
  }
}

// 7. 거르기 서랍 상태 스위치 — 열린 「거르기」 창의 자리: 아래(화면 아래에 붙고 폭 전체) · 오른쪽(화면 오른쪽에 붙고 폭 일부)
let filterSwitches = 0
async function checkFilterSwitch(browser, list) {
  const path = `${list}?state=filters`
  for (const [width, height] of [
    [360, 800],
    [1280, 900],
  ]) {
    const at = `${path} @ ${width}px 거르기 서랍 스위치`
    const page = await newPage(browser, { width, height })
    try {
      await page.goto(BASE + path, { waitUntil: "load" })
      const dialog = page.getByRole("dialog", {
        name: ko.appProductsPage.pilteo,
      })
      // 스위치는 하이드레이션 뒤에 연다 — 좁은 폭은 열릴 때까지, 넓은 폭은 열릴 틈을 준 뒤 잰다
      await dialog
        .first()
        .waitFor({ state: "visible", timeout: width < 768 ? 8000 : 2500 })
        .catch(() => {})
      await page.waitForTimeout(400) // 들어오는 움직임이 끝난 자리
      const boxes = await dialog.evaluateAll((ds) =>
        ds.map((d) => {
          const b = d.getBoundingClientRect()
          return { x: b.x, y: b.y, w: b.width, h: b.height }
        })
      )
      const bottom = boxes.filter(
        (b) => Math.abs(b.y + b.h - height) <= 2 && b.w >= width - 2
      )
      filterSwitches++
      if (width < 768 && bottom.length !== 1)
        failures.push(
          `${at}: 아래 서랍이 열리지 않았다(열린 「거르기」 창 ${boxes.length})`
        )
      if (width >= 1280 && bottom.length)
        failures.push(
          `${at}: 넓은 폭에 아래 서랍이 열렸다(폭 ${Math.round(bottom[0].w)}px · 위 ${Math.round(bottom[0].y)}px) — 단추가 보이는 서랍만 열어야 한다`
        )
    } catch (error) {
      failures.push(`${at}: 실행 오류 ${error.message.split("\n")[0]}`)
    } finally {
      await page.close()
    }
  }
}

try {
  const browser = await chromium.launch()
  if (!process.env.LAYOUT_PATHS)
    for (const s of presetSamples().filter((x) => !x.template))
      await checkFilterSwitch(browser, s.list)
  for (const path of PATHS) {
    for (const width of WIDTHS) {
      const page = await newPage(browser, { width, height: 900 }, path)
      const errors = []
      page.on("pageerror", (e) => errors.push(e.message.split("\n")[0]))
      const res = await page.goto(BASE + path, { waitUntil: "load" })
      // 6. 응답 — 없는 경로(404)는 셸이 그려져 다른 검사를 통과한다. 폭마다 같으니 첫 폭에서만 적는다
      if (width === WIDTHS[0] && (!res || res.status() >= 400))
        failures.push(
          `${path}: 응답 ${res?.status() ?? "없음"} — ${(res?.status() ?? 0) >= 500 ? "화면이 죽었다(서버 오류 — 대장의 변형 이름 등)" : "없는 경로다(대장 · scripts/paths의 경로를 확인한다)"}`
        )
      await page.waitForTimeout(150) // 그린 뒤 첫 재기(ResizeObserver 등)에서 나는 오류까지
      const m = await page.evaluate(() => {
        const visible = (sel) => {
          const el = document.querySelector(sel)
          if (!el) return null
          const s = getComputedStyle(el)
          return (
            s.display !== "none" &&
            s.visibility !== "hidden" &&
            el.getBoundingClientRect().width > 0
          )
        }
        const container = document.querySelector("main [data-slot=container]")
        return {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          containerWidth: container
            ? Math.round(container.getBoundingClientRect().width)
            : null,
          desktopNav: visible("[data-slot=site-nav-desktop]"),
          mobileTrigger: visible("[data-slot=site-nav-mobile-trigger]"),
          // 가로 메뉴마다 aria-current="page" 링크 수
          currentPerNav: [
            ...document.querySelectorAll("[data-slot=site-nav-desktop]"),
          ].map((nav) => nav.querySelectorAll('[aria-current="page"]').length),
        }
      })
      const at = `${path} @ ${width}px`
      // 5. 브라우저 오류 — 화면이 죽으면(Next 오류 화면) 넘침 · 접근성 검사가 빈 화면을 재고 통과한다
      if (errors.length)
        failures.push(`${at}: 브라우저 오류 ${errors.length}건 — ${errors[0]}`)
      if (m.overflow > 0) failures.push(`${at}: 가로 넘침 ${m.overflow}px`)
      if (m.currentPerNav.some((n) => n > 1))
        failures.push(
          `${at}: 가로 메뉴에 지금 있는 곳(aria-current="page")이 둘 이상`
        )
      if (width >= 1280) {
        if (m.containerWidth === null)
          failures.push(`${at}: main 안에 Container가 없다`)
        else if (m.containerWidth < DESKTOP_MIN_CONTAINER)
          failures.push(
            `${at}: 본문 폭 ${m.containerWidth}px < ${DESKTOP_MIN_CONTAINER}px — 데스크톱에서 좁은 한 줄 레이아웃`
          )
        if (m.desktopNav !== true)
          failures.push(`${at}: 가로 내비게이션이 보이지 않는다`)
        if (m.mobileTrigger !== false)
          failures.push(`${at}: 넓은 화면에 메뉴 버튼이 보인다`)
      }
      if (width < 768) {
        if (m.desktopNav !== false)
          failures.push(`${at}: 좁은 화면에 가로 내비게이션이 보인다`)
        if (m.mobileTrigger !== true)
          failures.push(`${at}: 메뉴 버튼이 보이지 않는다`)
      }
      // 9-① · ② · ③ 맨 위로 단추 · 8-① 고정 머리글 — 360 · 1280
      if (width in fabSeen) await checkBackToTop(page, at, width)
      if (width in stickyMeasured) {
        await scrollTo(page, "top")
        await settle(page, 350) // 맨 위로 단추 검사가 내려 둔 자리에서 — 머리글이 다시 두꺼워진 뒤
        const h = await measureStickyHeader(page)
        if (h?.missing) failures.push(`${at}: 머리글(${HEADER})이 없다`)
        else if (h) {
          stickyMeasured[width]++
          if (Math.abs(h.top) > 1)
            failures.push(
              `${at}: 내린 뒤 머리글이 화면 위에 남지 않았다(top ${Math.round(h.top)}px) — sticky top-0`
            )
          if (h.after >= h.before - 1)
            failures.push(
              `${at}: 내린 뒤 머리글이 얇아지지 않았다(${Math.round(h.before)} → ${Math.round(h.after)}px)`
            )
          const [sb, sa] = [h.sideBefore, h.sideAfter]
          if (!sb || !sa)
            failures.push(
              `${at}: 머리글 틀(${HEADER} > [data-slot=container])이 없다 — 양옆을 잴 수 없다`
            )
          else if (width < 768) {
            if (
              Math.abs(sa.padLeft - 8) > 0.5 ||
              Math.abs(sa.padRight - 8) > 0.5
            )
              failures.push(
                `${at}: 얇아진 머리글의 양옆 여백이 8px이 아니다(${sa.padLeft} · ${sa.padRight}px — 맨 위 ${sb.padLeft}px)`
              )
          } else if (
            sb.logo !== null &&
            sa.logo !== null &&
            Math.abs(sa.logo - sb.logo) > 1
          )
            failures.push(
              `${at}: 넓은 화면에서 내린 뒤 머리글 내용이 옆으로 움직였다(로고 왼쪽 ${Math.round(sb.logo)} → ${Math.round(sa.logo)}px)`
            )
        }
      }
      await page.close()
    }
    await checkMenuDrawer(browser, path, seenMenus)
  }
  // 8-② · ③ · ④ — 프리셋마다 첫 화면 · 상세(LAYOUT_PATHS면 그 앞 둘)
  const focusPaths = process.env.LAYOUT_PATHS
    ? PATHS.slice(0, 2)
    : [...new Set(presetSamples().flatMap((s) => [s.home, s.detail]))]
  for (const path of focusPaths.length ? focusPaths : PATHS.slice(0, 1)) {
    for (const width of [360, 1280]) {
      await checkFocusObscured(browser, path, width)
      await checkBackToTopKeys(browser, path, width)
    }
    await checkZoomAndMotion(browser, path)
    await checkBackToTopDialog(browser, path)
  }
  // 9-⑤ 알림 — 알림 단추가 있는 견본(/kit/feedback)이 경로에 있을 때
  if (PATHS.includes("/kit/feedback"))
    for (const width of [360, 1280])
      await checkBackToTopToast(browser, "/kit/feedback", width)
  // 9-⑦ 아래 고정 막대 — 두 폭 모두 긴 화면 하나(/kit/feedback · 없으면 첫 프리셋 견본 목록 — 1280에서는 짧을 수 있다)
  const barPath = ["/kit/feedback", presetSamples()[0]?.list].find(
    (p) => p && PATHS.includes(p)
  )
  if (barPath)
    for (const width of [360, 1280])
      await checkBackToTopBar(browser, barPath, width)
  for (const [width, n] of Object.entries(fabSeen))
    if (!n)
      failures.push(
        `${width}px: 스크롤할 만큼 긴 경로가 없어 맨 위로 단추를 하나도 재지 못했다`
      )
  if (!fabRuns.keys) failures.push(`맨 위로 키보드: 잰 화면이 없다`)
  for (const [width, n] of Object.entries(stickyMeasured))
    if (!n)
      failures.push(
        `${width}px: 스크롤할 만큼 긴 경로가 없어 고정 머리글을 하나도 재지 못했다`
      )
  if (!zoomChecked)
    failures.push(`200% 확대: 스크롤할 만큼 긴 경로가 없어 재지 못했다`)
  // 10. 404 화면의 셸 하나 — 사이트 화면의 notFound() · 없는 주소(1280 · 360)
  for (const path of NOT_FOUND_PATHS)
    for (const width of [360, 1280]) {
      const page = await newPage(browser, { width, height: 900 }, path)
      const res = await page.goto(BASE + path, { waitUntil: "load" })
      // 404 본문은 스트리밍으로 load 뒤에 들어올 수 있다 — 본문(h1)이 보일 때까지 기다린 뒤 센다(못 보면 0 · 0으로 빨강)
      await page
        .getByRole("heading", { name: ko.appNotFound.peijireulChateulSu })
        .waitFor({ timeout: 8000 })
        .catch(() => {})
      await page.waitForTimeout(150)
      const n = await page.evaluate(() => ({
        headers: document.querySelectorAll("[data-slot=site-header]").length,
        mains: document.querySelectorAll("main").length,
      }))
      if (res?.status() !== 404)
        failures.push(`${path} @ ${width}px: 응답 ${res?.status()}(기대 404)`)
      if (n.headers !== 1 || n.mains !== 1)
        failures.push(
          `${path} @ ${width}px: 404 화면에 머리글 ${n.headers} · main ${n.mains}(기대 1 · 1) — 셸이 겹친다(app/(site)/not-found.tsx)`
        )
      notFoundChecked++
      await page.close()
    }
  await browser.close()
} catch (error) {
  failures.push(`실행 오류: ${error.message.split("\n")[0]}`)
} finally {
  server.stop()
}

if (failures.length) {
  console.error(
    `레이아웃 게이트 실패 ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `레이아웃 게이트 통과 — ${PATHS.length}개 경로 × ${WIDTHS.join("/")}px · 서랍 메뉴 ${seenMenus.size}벌(링크마다 누르면 닫힘 · 그 링크만 aria-current — 서랍 · 가로 메뉴) · 거르기 서랍 스위치 ${filterSwitches}(360 아래 · 1280 아래 없음) · 고정 머리글 360 ${stickyMeasured[360]} · 1280 ${stickyMeasured[1280]}곳(위에 남고 얇아짐) · 초점 ${focusChecked}화면(Tab · Shift+Tab ${FOCUS_STEPS}번씩 — 머리글 밑에 숨지 않음) · 200% 확대 ${zoomChecked}곳(≤ ${ZOOM_MAX_RATIO * 100}% · 움직임 줄이기면 전환 없음) · 맨 위로 단추 360 ${fabSeen[360]} · 1280 ${fabSeen[1280]}곳(내린 뒤에만 · 24px 이상 · 가리지 않음) · 키보드 ${fabRuns.keys} · 알림 ${fabRuns.toast} · 서랍 ${fabRuns.dialog} · 아래 고정 막대 ${fabRuns.bar} · 404 화면 셸 하나 ${notFoundChecked}번`
)
