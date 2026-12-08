// 동작 시험 — 라이트 · 다크 모드 (backlog 38 · D55-③ · 납품 조건 4-3). check:flow가 scripts/flow/*.mjs를 모두 읽어 돌린다
// 켜는 방식(사용자 결정 D-2): 처음에는 기기 설정을 따르고, 화면에서 바꿀 수 있고, 바꾼 값이 다음 방문에도 남는다 (lib/theme.ts)
// 1. 첫 그림 — 기기 다크 · 저장 없음이면 <body>가 생길 때(그리기 전)와 첫 프레임에 이미 다크. 기기 라이트 + 저장 다크 · 기기 다크 + 저장 라이트는 저장값
//    (머리 인라인 스크립트가 없으면 하이드레이션 뒤에야 바뀌어 라이트가 먼저 그려진다 — 여기서 잡힌다)
// 2. 기기 설정이 바뀌면(저장 없음) 따라간다
// 3 · 4. 첫 화면마다 1280 · 360 머리글 계정 메뉴의 「화면 밝게 · 어둡게」로 바꾸면 바뀌고, 저장되고, 새로 열어도 남는다 · 다시 고르면 돌아간다
//    (W2 판정 1회차 — 해 · 달 단추 · 서랍 한 줄 대신 계정 메뉴 한 곳)
// 5. 저장소가 막힌 브라우저(localStorage 접근이 던짐)에서 오류 없이 기기 설정으로 돌고, 단추는 이번 방문 안에서 바뀐다
// 6. 주소창 색 — <meta name="theme-color">가 모두 지금 바탕색(모드를 바꾸면 따라)
// 7. 캔버스 읽기가 던지는 브라우저(사파리 — 8차 스테이징 Sentry WEB-6 InvalidStateError)에서도 화면이 오류 화면으로 가지 않고 주소창 색은 기본 바탕색
import { presetSamples } from "../lib/paths.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name = "라이트 · 다크 모드"

/** 모드 뒤집기 — 머리글 계정 메뉴를 열고 한 줄 전환 「화면 어둡게 · 밝게」(지금의 반대)(W2 판정 1회차 — 해 · 달 단추 · 서랍 줄 대신 계정 메뉴 한 곳).
 *  메뉴 고르기의 접근 이름이 한국어인지도 본다 */
async function flipMode(page) {
  const now = await page.evaluate(() =>
    document.documentElement.getAttribute("data-theme")
  )
  const trigger = page
    .locator("header [data-slot=account-trigger]")
    .filter({ visible: true })
  if ((await trigger.count()) !== 1)
    throw new Error(
      `머리글에 보이는 계정 메뉴 단추가 ${await trigger.count()}개 — 하나여야`
    )
  await press(trigger)
  const menu = page.getByRole("menu", {
    name: ko.componentsPresetsDB3AccountMenu.gyejeongMenyu2,
  })
  await menu.waitFor({ timeout: 5000 })
  // 한 줄 전환 — 지금의 반대(W2 판정 2회차 2번)
  await press(
    menu.getByRole("menuitem", {
      name:
        now === "dark"
          ? ko.componentsPresetsDB3AccountMenu.raiteuModeu
          : ko.componentsPresetsDB3AccountMenu.dakeuModeu,
    })
  )
  await page.waitForTimeout(150)
}

const KEY = "theme"

// 새 문서마다 페이지 스크립트보다 먼저 — <body>가 생기는 때와 첫 프레임의 모드를 적는다
const FIRST_PAINT = `(() => {
  const read = () => document.documentElement && document.documentElement.getAttribute("data-theme")
  window.__theme = { atBody: null, atFrame: null }
  new MutationObserver((_, o) => {
    if (document.body) { window.__theme.atBody = read(); o.disconnect() }
  }).observe(document, { childList: true, subtree: true })
  requestAnimationFrame(() => { window.__theme.atFrame = read() })
})()`
// 저장소가 막힌 브라우저 — localStorage에 닿기만 해도 던진다(사생활 창 · 사이트 데이터 막음)
const BLOCK_STORAGE = `Object.defineProperty(window, "localStorage", { get() { throw new DOMException("막음", "SecurityError") } })`

// 캔버스 읽기가 던지는 브라우저 — 사파리가 getImageData에서 InvalidStateError를 던진 일(8차 · Sentry WEB-6). 시험이 읽을 때는 window.__failCanvas = false
const FAIL_CANVAS = `(() => {
  const orig = CanvasRenderingContext2D.prototype.getImageData
  window.__failCanvas = true
  CanvasRenderingContext2D.prototype.getImageData = function (...a) {
    if (window.__failCanvas) throw new DOMException("The object is in an invalid state.", "InvalidStateError")
    return orig.apply(this, a)
  }
})()`

async function open(
  browser,
  { scheme = "light", width = 1280, stored, block, failCanvas } = {}
) {
  const ctx = await browser.newContext({
    viewport: { width, height: width < 768 ? 800 : 900 },
    colorScheme: scheme,
  })
  await ctx.addInitScript(FIRST_PAINT)
  if (block) await ctx.addInitScript(BLOCK_STORAGE)
  if (failCanvas) await ctx.addInitScript(FAIL_CANVAS)
  if (stored)
    await ctx.addInitScript(
      `try { localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(stored)}) } catch {}`
    )
  const page = await ctx.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message.split("\n")[0]))
  return { ctx, page, errors }
}

async function visit(page, url) {
  await openPage(page, url, { waitUntil: "load" })
  await page.waitForTimeout(250) // 하이드레이션 · ThemeSync
  return page.evaluate((key) => {
    const toRgb = (c) => {
      const cv = document.createElement("canvas")
      cv.width = cv.height = 1
      const x = cv.getContext("2d")
      x.fillStyle = c
      x.fillRect(0, 0, 1, 1)
      return [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)].join(",")
    }
    let stored = null
    try {
      stored = localStorage.getItem(key)
    } catch {
      stored = "막힘"
    }
    const bg = toRgb(getComputedStyle(document.body).backgroundColor)
    const metas = [
      ...document.querySelectorAll('meta[name="theme-color"]'),
    ].map((m) => toRgb(m.getAttribute("content")))
    return {
      theme: document.documentElement.getAttribute("data-theme"),
      cls: document.documentElement.classList.contains("dark")
        ? "dark"
        : "light",
      atBody: window.__theme?.atBody,
      atFrame: window.__theme?.atFrame,
      stored,
      bg,
      metaOk: metas.length > 0 && metas.every((m) => m === bg),
      metas: metas.join(" / "),
    }
  }, KEY)
}

/** 지금 상태가 기대한 모드인가 — 모드 · class · 주소창 색 */
function expectMode(failures, at, s, mode) {
  if (s.theme !== mode || s.cls !== mode)
    failures.push(
      `${at}: 모드가 ${mode}여야 하는데 data-theme ${s.theme} · class ${s.cls}`
    )
  if (!s.metaOk)
    failures.push(
      `${at}: 주소창 색(theme-color ${s.metas || "없음"})이 바탕색(${s.bg})과 다르다`
    )
}

export async function run({ browser, base }) {
  const failures = []
  const homes = [...new Set(["/", ...presetSamples().map((s) => s.home)])]
  const home = base + homes[0]

  // 1. 첫 그림
  for (const [scheme, stored, want] of [
    ["dark", undefined, "dark"],
    ["light", undefined, "light"],
    ["light", "dark", "dark"],
    ["dark", "light", "light"],
  ]) {
    const at = `첫 그림(기기 ${scheme}${stored ? ` · 저장 ${stored}` : " · 저장 없음"})`
    const { ctx, page, errors } = await open(browser, { scheme, stored })
    try {
      const s = await visit(page, home)
      if (s.atBody !== want || s.atFrame !== want)
        failures.push(
          `${at}: 그리기 전 모드가 ${want}가 아니다(<body>가 생길 때 ${s.atBody} · 첫 프레임 ${s.atFrame}) — 머리 인라인 스크립트`
        )
      expectMode(failures, at, s, want)
      if (errors.length) failures.push(`${at}: 브라우저 오류 — ${errors[0]}`)
    } catch (e) {
      failures.push(`${at}: ${e.message.split("\n")[0]}`)
    } finally {
      await ctx.close()
    }
  }

  // 2. 기기 설정이 바뀌면 따라간다(저장 없음)
  {
    const at = "기기 설정 바뀜"
    const { ctx, page } = await open(browser, { scheme: "light" })
    try {
      await visit(page, home)
      await page.emulateMedia({ colorScheme: "dark" })
      await page.waitForTimeout(200)
      const s = await visit(page, home)
      expectMode(failures, `${at} → 새로 연 화면`, s, "dark")
      await page.emulateMedia({ colorScheme: "light" })
      await page
        .waitForFunction(
          () => document.documentElement.getAttribute("data-theme") === "light",
          null,
          { timeout: 2000 }
        )
        .catch(() =>
          failures.push(
            `${at}: 연 화면에서 기기를 라이트로 바꿨는데 따라가지 않았다`
          )
        )
    } catch (e) {
      failures.push(`${at}: ${e.message.split("\n")[0]}`)
    } finally {
      await ctx.close()
    }
  }

  // 3 · 4. 계정 메뉴 — 첫 화면마다 1280 · 360
  let toggled = 0
  for (const path of homes) {
    for (const width of [1280, 360]) {
      const at = `${path} @ ${width}px 계정 메뉴`
      const { ctx, page, errors } = await open(browser, {
        scheme: "light",
        width,
      })
      try {
        let s = await visit(page, base + path)
        expectMode(failures, `${at} 처음`, s, "light")
        await flipMode(page)
        const pressed = await page.evaluate(() =>
          document.documentElement.getAttribute("data-theme")
        )
        if (pressed !== "dark")
          failures.push(`${at}: 눌렀는데 다크로 바뀌지 않았다(${pressed})`)
        toggled++
        // 다시 연다(다음 방문) — 저장값 · 첫 그림
        s = await visit(page, page.url())
        if (s.stored !== "dark")
          failures.push(
            `${at}: 바꾼 값이 저장되지 않았다(저장값 ${s.stored}) — 다음 방문에 남지 않는다`
          )
        if (s.atBody !== "dark")
          failures.push(
            `${at}: 다시 연 화면의 첫 그림이 다크가 아니다(<body>가 생길 때 ${s.atBody})`
          )
        expectMode(failures, `${at} 누르고 다시 연 화면`, s, "dark")
        await flipMode(page)
        const now = await page.evaluate(() =>
          document.documentElement.getAttribute("data-theme")
        )
        if (now !== "light")
          failures.push(`${at}: 다시 눌렀는데 라이트로 돌아가지 않았다(${now})`)
        s = await visit(page, page.url())
        expectMode(failures, `${at} 두 번 누르고 다시 연 화면`, s, "light")
        if (errors.length) failures.push(`${at}: 브라우저 오류 — ${errors[0]}`)
      } catch (e) {
        failures.push(`${at}: ${e.message.split("\n")[0]}`)
      } finally {
        await ctx.close()
      }
    }
  }

  // 3-1. 누른 그 자리에서(다시 열지 않고) 바뀌고 주소창 색이 따라온다 — 첫 화면 하나
  {
    const at = `${homes[0]} @ 1280px 누른 자리`
    const { ctx, page } = await open(browser, { scheme: "light" })
    try {
      await visit(page, home)
      await flipMode(page)
      const s = await page.evaluate(() => {
        const toRgb = (c) => {
          const cv = document.createElement("canvas")
          cv.width = cv.height = 1
          const x = cv.getContext("2d")
          x.fillStyle = c
          x.fillRect(0, 0, 1, 1)
          return [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)].join(",")
        }
        const bg = toRgb(getComputedStyle(document.body).backgroundColor)
        return {
          theme: document.documentElement.getAttribute("data-theme"),
          bg,
          metaOk: [
            ...document.querySelectorAll('meta[name="theme-color"]'),
          ].every((m) => toRgb(m.getAttribute("content")) === bg),
        }
      })
      if (s.theme !== "dark")
        failures.push(`${at}: 눌렀는데 다크가 아니다(${s.theme})`)
      if (!s.metaOk)
        failures.push(
          `${at}: 누른 뒤 주소창 색이 바탕색(${s.bg})을 따르지 않았다`
        )
    } catch (e) {
      failures.push(`${at}: ${e.message.split("\n")[0]}`)
    } finally {
      await ctx.close()
    }
  }

  // 5. 저장소가 막힌 브라우저
  {
    const at = "저장소 막힘(기기 다크)"
    const { ctx, page, errors } = await open(browser, {
      scheme: "dark",
      block: true,
    })
    try {
      const s = await visit(page, home)
      if (s.atBody !== "dark")
        failures.push(`${at}: 첫 그림이 기기 설정(다크)이 아니다(${s.atBody})`)
      expectMode(failures, at, s, "dark")
      await flipMode(page)
      const now = await page.evaluate(() =>
        document.documentElement.getAttribute("data-theme")
      )
      if (now !== "light")
        failures.push(
          `${at}: 단추를 눌렀는데 이번 방문 안에서도 바뀌지 않았다(${now})`
        )
      if (errors.length) failures.push(`${at}: 브라우저 오류 — ${errors[0]}`)
    } catch (e) {
      failures.push(`${at}: ${e.message.split("\n")[0]}`)
    } finally {
      await ctx.close()
    }
  }

  // 7. 캔버스 읽기가 던짐 — 기기 라이트 · 다크
  for (const [scheme, color] of [
    ["light", "#ffffff"],
    ["dark", "#101319"],
  ]) {
    const at = `캔버스 읽기 던짐(기기 ${scheme})`
    const { ctx, page, errors } = await open(browser, {
      scheme,
      failCanvas: true,
    })
    try {
      await openPage(page, home, { waitUntil: "load" })
      await page.waitForTimeout(250) // 하이드레이션 · ThemeSync
      const s = await page.evaluate(() => ({
        header: Boolean(document.querySelector("header")),
        errorPage: Boolean(document.querySelector("[data-slot=error-title]")),
        metas: [...document.querySelectorAll('meta[name="theme-color"]')].map(
          (m) => m.getAttribute("content")
        ),
      }))
      if (!s.header || s.errorPage)
        failures.push(
          `${at}: 화면이 오류 화면(500)으로 갔다(머리글 ${s.header ? "있음" : "없음"} · 오류 제목 ${s.errorPage ? "있음" : "없음"})`
        )
      if (!s.metas.length || s.metas.some((m) => m !== color))
        failures.push(
          `${at}: 주소창 색이 기본 바탕색(${color})이 아니다(${s.metas.join(" / ") || "없음"})`
        )
      if (errors.length) failures.push(`${at}: 브라우저 오류 — ${errors[0]}`)
    } catch (e) {
      failures.push(`${at}: ${e.message.split("\n")[0]}`)
    } finally {
      await ctx.close()
    }
  }

  if (failures.length) throw new Error(failures.join(" / "))
  return `첫 그림 4가지 · 기기 설정 따라감 · 계정 메뉴 ${toggled}곳(첫 화면 ${homes.length} × 1280 · 360 — 바뀜 · 저장 · 다시 열어도 남음) · 저장소 막힘 · 주소창 색 · 캔버스 읽기 던짐 2가지`
}
