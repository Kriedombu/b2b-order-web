// 동작 시험 — 상품 사진(계약 1.4.0 · 대표 1.5.0 · 이미지 설계안 §2-6 · §5 「사용자 웹 흐름」). check:flow가 scripts/flow/*.mjs를 읽어 돌린다
// 1. 그대로: 상세 bx-0101(대표 = 첫째) — 큰 그림 넘김 + 작은 그림 단추 셋(「사진 i 보기」 · 첫째만 aria-pressed) · 받은 그림은 모두 그려짐(naturalWidth > 0) ·
//    1장(bx-0103)은 단추 줄 · 이전 · 다음 없음 · 0장(bd-0705)은 자리표시 · 파일 없는 키(ml-0310 첫째)는 자리표시 · 깨진 그림 0
// 2. 키보드: 첫 단추에 초점 → Tab → Enter → 둘째가 aria-pressed · 지금 큰 그림 alt 「{품명} — 사진 2/3」 · 주소 = 응답 images[1].large
// 4. 캐러셀(사용자 결정 2026-10-27 · APG Carousel): tp-0301(5장 · 대표 = 셋째) — 첫 사진에서 열림(W8 개선 처음-15 · W7-질문 Q65 — 위치 「1 / 5」 · 그 단추만 눌림 · 지금 사진만 eager) ·
//    다음 다섯 번 = 2 → 3 → 4 → 5 → 1(끝 → 처음) · 처음에서 이전 → 끝 · 작은 그림 · 안에 초점이 있을 때 ← → (밖이면 그대로) · 밀기(터치) ·
//    지금 사진 말고는 aria-hidden · 바뀔 때 읽히는 곳은 위치 표시 하나(aria-live polite)
// 5. 넘김 움직임(사용자 2026-10-28 — G14 바뀜): 넘길 때마다 두 장만 보이며 한 칸 미끄러진다 — 다음 다섯 번(끝 → 처음 포함) · 이전(처음 → 끝 포함) ·
//    작은 그림 멀리(1 → 4 오른쪽에서 · 4 → 1 왼쪽에서) · ← → · 밀기 모두 방향이 맞다 · 미끄러지는 중 쪽 가로 넘침 0(1280 · 360) ·
//    빠른 연타(셋) — 중간에도 보이는 사진 ≤ 2장이고 들어오는 것 = 지금 사진 · 끝나면 지금 사진 한 장이 틀에 꼭 맞고 위치 표시 = 보이는 사진 · 움직임 줄이기면 바로(움직임 0)
//    움직임은 브라우저 애니메이션 속도를 늦춰(CDP Animation.setPlaybackRate) 중간을 잰다 — CDP는 크롬만이라 중간 모습(미끄러짐 방향 · 연타 중간 · 360)은 크롬에서만 잰다
//    (파이어폭스 · 웹킷 — scripts/check-flow-engines.mjs · 이미지 새 검토 IR-15 — 는 넘긴 뒤 끝 상태 · 움직임 줄이기 바로만) — 틀 기준 가로 위치(%)의 부호가 방향
// 3. 그림 요청을 끊으면(small · large .jpg 모두 abort): 상세 · 목록(끝까지 내림 — 늦게 받는 그림) · 장바구니 · 견적함에 깨진 그림 0 · 사진 칸은 모두 자리표시.
//    하이드레이션 뒤에 실패하는 그림(상세에서 작은 그림 단추로 바꾼 큰 그림)도 자리표시 — onError가 없으면 여기서 깨진 그림이 남는다
// 6. 그대로 — 목록(쪽 모두 · 끝까지 내림) · 장바구니 · 견적함 카드(이미지 새 검토 IR-16 — 끊지 않은 상태는 상세만 보던 것): 카드마다 응답의 대표가
//    없으면 none · 있으면 그 small 주소 그대로 image(파일이 없는 키만 failed — 그 주소를 받아 보아 가린다) · 깨진 그림 0 ·
//    image 수 = 목 데이터(lib/mock/fixtures/data.json)에서 사진 있는 상품 수(파일 없는 키 빼고) — 백엔드 판도 응답에서 같은 수(시드가 목 데이터 사본)
import { readFileSync } from "node:fs"

import { logIn } from "../lib/login.mjs"
import { hydrated, openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "상품 사진(카드 · 상세 · 장바구니 · 견적함 — 그대로 · 불러오기 실패 · 키보드)"

const IMAGE_REQUEST = /\/(small|large)\.jpg(\?|$)/
/** 목 데이터에서 사진이 있는 상품(대표 = 카드 그림) — 6절 기대 수 */
const FIXTURE_PHOTO = new Set(
  JSON.parse(readFileSync("lib/mock/fixtures/data.json", "utf8"))
    .products.filter((p) => p.images.length > 0)
    .map((p) => p.id)
)
/** 지금 보이는 큰 그림(넘김의 지금 사진 — 1장이면 한 장 틀) */
const CURRENT =
  "[data-slot=product-gallery] [data-slot=gallery-slide][data-current] img"

/** 넘김 상태 — 지금 자리(1부터) · 위치 표시 · 눌린 작은 그림(1부터) · 지금 사진 alt · 주소 */
async function carousel(page) {
  return page.evaluate((current) => {
    const g = document.querySelector("[data-slot=product-gallery]")
    const img = document.querySelector(current)
    return {
      at: Number(g?.getAttribute("data-at")),
      position: g
        ?.querySelector("[data-slot=gallery-position]")
        ?.textContent.trim(),
      pressed: [...g.querySelectorAll("[data-slot=gallery-thumbs] button")]
        .map((b, i) => (b.getAttribute("aria-pressed") === "true" ? i + 1 : 0))
        .filter(Boolean)
        .join(),
      alt: img?.getAttribute("alt"),
      src: img?.getAttribute("src"),
    }
  }, CURRENT)
}

/** 미끄러짐을 늦추는 배율 — 300ms가 3초. 중간 모습을 잴 틈 */
const SLOW = 0.1

/** 이 쪽의 애니메이션을 느리게(크롬 CDP) */
async function slowMotion(page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Animation.enable")
  await cdp.send("Animation.setPlaybackRate", { playbackRate: SLOW })
}

/** 보이는 사진 — 자리(1부터) · 틀 기준 가로 위치(% — 0이면 틀에 꼭 맞음 · +면 오른쪽 · -면 왼쪽) · 지금 사진인가 · 움직임 수 · 쪽 가로 넘침(px) */
async function shown(page) {
  return page.evaluate(() => {
    const frame = document
      .querySelector("[data-slot=gallery-frame]")
      .getBoundingClientRect()
    const slides = [...document.querySelectorAll("[data-slot=gallery-slide]")]
    return {
      visible: slides.flatMap((el, i) => {
        if (getComputedStyle(el).visibility === "hidden") return []
        const r = el.getBoundingClientRect()
        return [
          {
            i: i + 1,
            x: Math.round(((r.left - frame.left) / frame.width) * 100),
            current: el.hasAttribute("data-current"),
          },
        ]
      }),
      running: slides.flatMap((el) => el.getAnimations()).length,
      overflow:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    }
  })
}

/** 미끄러짐의 중간까지(들어오는 사진이 틀 안으로 10% 넘게) 기다렸다가 잰다 — 바로 바뀌면 2초 뒤 그대로 잰다 */
async function midSlide(page) {
  await page
    .waitForFunction(
      () => {
        const frame = document
          .querySelector("[data-slot=gallery-frame]")
          .getBoundingClientRect()
        const r = document
          .querySelector("[data-slot=gallery-slide][data-current]")
          .getBoundingClientRect()
        const x = Math.abs((r.left - frame.left) / frame.width)
        return x > 0.01 && x < 0.9
      },
      null,
      { timeout: 2000 }
    )
    .catch(() => {})
  return shown(page)
}

/** 하던 움직임을 모두 끝 상태로 */
const settle = (page) =>
  page.evaluate(() => {
    for (const a of document.getAnimations()) a.finish()
  })

/** from → to 한 칸 미끄러짐인가 — dir 1이면 들어오는 사진이 오른쪽에서(+) · 빠지는 사진은 왼쪽으로(-) · 그 둘만 보임. 맞으면 false */
function slideWrong(got, from, to, dir) {
  const into = got.visible.find((v) => v.i === to)
  const out = got.visible.find((v) => v.i === from)
  const ok =
    got.visible.length === 2 &&
    into?.current &&
    into.x * dir > 0 &&
    into.x * dir < 100 &&
    out &&
    !out.current &&
    out.x * dir < 0 &&
    got.overflow <= 0
  return (
    !ok &&
    `${from} → ${to}: 보임 ${got.visible.map((v) => `${v.i}${v.current ? "*" : ""}@${v.x}%`).join(" ") || "없음"} · 넘침 ${got.overflow}px(기대 ${to}*@${dir > 0 ? "+" : "-"} · ${from}@${dir > 0 ? "-" : "+"} · 넘침 0)`
  )
}

const hydratedGallery = (gallery) =>
  hydrated(
    gallery.getByRole("button", {
      name: ko.componentsProductProductGallery.daeumImiji,
    })
  )

async function open(browser, base, user, { block = false } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  if (user && !(await logIn(ctx, base, user)))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  if (block) await ctx.route(IMAGE_REQUEST, (route) => route.abort())
  return { ctx, page: await ctx.newPage() }
}

/** 화면의 사진 칸 — data-photo(image · failed · none)와 깨진 그림(<img>인데 다 받았고 너비 0) 수 */
async function photos(page) {
  // 늦게 받는 그림(loading=lazy)까지 — 끝까지 내렸다가 그림이 끝나기를 기다린다
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForLoadState("networkidle")
  await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll("img[data-photo]")].every(
          (img) => img.complete
        ),
      null,
      { timeout: 5000 }
    )
    .catch(() => {})
  await page.waitForTimeout(100) // onError → 다시 그림
  return page.evaluate(() => {
    const all = [...document.querySelectorAll("main [data-photo]")]
    const kinds = all.map((el) => el.getAttribute("data-photo"))
    return {
      image: kinds.filter((k) => k === "image").length,
      failed: kinds.filter((k) => k === "failed").length,
      none: kinds.filter((k) => k === "none").length,
      broken: [...document.querySelectorAll("main img")].filter(
        (img) => img.complete && img.naturalWidth === 0
      ).length,
    }
  })
}

export async function run({ browser, base }) {
  const failures = []
  // 넘김 움직임 중간 모습은 CDP(크롬만)로 잰다 — 다른 엔진은 그 줄만 건너뛴다(머리 5)
  const motion = browser.browserType().name() === "chromium"
  const section = async (label, fn) => {
    try {
      await fn()
    } catch (e) {
      failures.push(`${label}: ${e.message.split("\n")[0]}`)
    }
  }
  const api = async (ctx, path) => (await ctx.request.get(base + path)).json()

  await section("1. 그대로", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit")
    const detail = await api(ctx, "/api/products/bx-0101")
    await openPage(page, `${base}/products/bx-0101`, { waitUntil: "load" })
    const gallery = page.locator("[data-slot=product-gallery]")
    const thumbs = gallery.getByRole("button", { name: /^이미지 \d+ 보기$/ })
    const n = await thumbs.count()
    const pressed = await thumbs.evaluateAll((els) =>
      els.map((el) => el.getAttribute("aria-pressed"))
    )
    const big = page.locator(CURRENT)
    const alt = await big.getAttribute("alt")
    const src = await big.getAttribute("src")
    const p = await photos(page)
    if (
      n !== detail.images.length ||
      pressed.join() !== ["true", "false", "false"].join() ||
      alt !== `${detail.name} — 이미지 1/3` ||
      src !== detail.images[0].large ||
      p.failed ||
      p.broken
    )
      failures.push(
        `상세 여러 장: 단추 ${n}(기대 ${detail.images.length}) · 눌림 ${pressed.join()} · alt 「${alt}」 · 주소 ${src === detail.images[0].large ? "응답 그대로" : src} · 실패 ${p.failed} · 깨짐 ${p.broken}`
      )

    await openPage(page, `${base}/products/bx-0103`, { waitUntil: "load" })
    const one =
      (await page.locator("[data-slot=gallery-thumbs]").count()) +
      (await page.getByRole("button", { name: /^(이전|다음) 이미지$/ }).count())
    const p1 = await photos(page)
    await openPage(page, `${base}/products/bd-0705`, { waitUntil: "load" })
    const none = await page
      .locator("[data-slot=product-gallery] [data-photo=none]")
      .count()
    await openPage(page, `${base}/products/ml-0310`, { waitUntil: "load" })
    const pm = await photos(page)
    const miss = await page
      .locator("[data-slot=product-gallery] [data-photo]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-photo")))
    if (
      one ||
      p1.broken ||
      none !== 1 ||
      miss.join() !== "failed,image,failed,image" ||
      pm.broken
    )
      failures.push(
        `1장 단추 줄 · 이전 · 다음 ${one}(기대 0) · 0장 자리표시 ${none}(기대 1) · 파일 없는 키 ${miss.join()}(기대 failed,image,failed,image — 큰 그림 1 · 2 · 단추 1 · 2) · 깨짐 ${p1.broken + pm.broken}`
      )
    await ctx.close()
  })

  await section("2. 키보드", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit")
    const detail = await api(ctx, "/api/products/bx-0101")
    await openPage(page, `${base}/products/bx-0101`, { waitUntil: "load" })
    const gallery = page.locator("[data-slot=product-gallery]")
    const first = gallery.getByRole("button", { name: "이미지 1 보기" })
    await press(first) // 하이드레이션까지 기다린 뒤 첫 단추를 눌러 초점(이미 고른 단추 — 그대로)
    await page.keyboard.press("Tab")
    const focused = await page.evaluate(() =>
      document.activeElement?.getAttribute("aria-label")
    )
    await page.keyboard.press("Enter")
    const second = gallery.getByRole("button", { name: "이미지 2 보기" })
    await page.waitForFunction(
      () =>
        document
          .querySelector("[data-slot=gallery-thumbs] li:nth-child(2) button")
          ?.getAttribute("aria-pressed") === "true",
      null,
      { timeout: 5000 }
    )
    const big = page.locator(CURRENT)
    const alt = await big.getAttribute("alt")
    const src = await big.getAttribute("src")
    const firstPressed = await first.getAttribute("aria-pressed")
    const secondPressed = await second.getAttribute("aria-pressed")
    if (
      focused !== "이미지 2 보기" ||
      secondPressed !== "true" ||
      firstPressed !== "false" ||
      alt !== `${detail.name} — 이미지 2/3` ||
      src !== detail.images[1].large
    )
      failures.push(
        `Tab 뒤 초점 「${focused}」 · 사진 2 눌림 ${secondPressed} · 사진 1 ${firstPressed} · alt 「${alt}」 · 주소 ${src === detail.images[1].large ? "응답 그대로" : src}`
      )
    await ctx.close()
  })

  await section("3. 그림 요청을 끊으면", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit", {
      block: true,
    })
    const seen = []
    for (const path of [
      "/products/bx-0101",
      "/products",
      "/cart",
      "/quote-basket",
    ]) {
      await openPage(page, base + path, { waitUntil: "load" })
      const p = await photos(page)
      seen.push(`${path} 사진 ${p.image} · 실패 ${p.failed} · 깨짐 ${p.broken}`)
      if (p.image || p.broken || !p.failed)
        failures.push(
          `${path}: 그림 칸 ${p.image}(기대 0) · 깨진 그림 ${p.broken}(기대 0) · 자리표시(실패) ${p.failed}(기대 > 0)`
        )
    }
    // 작은 그림 단추로 큰 그림을 바꿔도(늦게 받는 그림 — 그때 요청될 수 있다) 자리표시
    await openPage(page, `${base}/products/bx-0101`, { waitUntil: "load" })
    await press(
      page
        .locator("[data-slot=product-gallery]")
        .getByRole("button", { name: "이미지 3 보기" })
    )
    const after = await photos(page)
    const big = await page
      .locator(
        "[data-slot=product-gallery] [data-slot=gallery-slide][data-current] [data-photo]"
      )
      .getAttribute("data-photo")
    if (after.broken || big !== "failed")
      failures.push(
        `바꾼 큰 그림: ${big}(기대 failed — 자리표시) · 깨진 그림 ${after.broken}(기대 0)`
      )
    await ctx.close()
  })

  await section("4. 캐러셀", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit")
    const detail = await api(ctx, "/api/products/tp-0301")
    const n = detail.images.length
    const cover = detail.images.findIndex((x) => x.key === detail.image?.key)
    // 첫 사진에서 열림(W8 개선 처음-15 — 전에는 대표 자리 · 2026-10-27 결정을 W7-질문 Q65 권고 답 「첫 사진부터」가 바꿈)
    const start = 0
    await openPage(page, `${base}/products/tp-0301`, { waitUntil: "load" })
    const gallery = page.locator("[data-slot=product-gallery]")
    await hydratedGallery(gallery)
    const want = (i) => ({
      at: i + 1,
      position: `이미지 ${i + 1} / ${n}`,
      pressed: String(i + 1),
      alt: `${detail.name} — 이미지 ${i + 1}/${n}`,
      src: detail.images[i].large,
    })
    const differs = (got, i) =>
      JSON.stringify(got) !== JSON.stringify(want(i)) &&
      `${JSON.stringify(got)} (기대 자리 ${i + 1})`

    // 첫 사진에서 열림 — tp-0301 대표는 셋째(목 데이터)여도
    const opened = await carousel(page)
    const loading = await gallery
      .locator("[data-slot=gallery-slide] img")
      .evaluateAll((els) => els.map((el) => el.getAttribute("loading")).join())
    const wantLoading = detail.images
      .map((_, i) => (i === start ? "eager" : "lazy"))
      .join()
    if (cover !== 2 || differs(opened, start) || loading !== wantLoading)
      failures.push(
        `첫 사진에서 열림: 대표 자리 ${cover + 1}(기대 3 — 대표가 첫째가 아닌 상품) · ${differs(opened, start) || "맞음"} · loading ${loading}(기대 ${wantLoading})`
      )

    // 접근성 — 묶음 · 지금 사진 말고는 숨김 · 읽히는 곳은 위치 표시 하나
    const a11y = await gallery.evaluate((g) => ({
      role: g.getAttribute("aria-roledescription"),
      hidden: [...g.querySelectorAll("[data-slot=gallery-slide]")]
        .map((el) => (el.getAttribute("aria-hidden") === "true" ? 1 : 0))
        .join(""),
      live: [...g.querySelectorAll("[aria-live]")]
        .map(
          (el) =>
            `${el.getAttribute("data-slot")}:${el.getAttribute("aria-live")}`
        )
        .join(),
    }))
    const wantHidden = detail.images
      .map((_, i) => (i === start ? 0 : 1))
      .join("")
    if (
      a11y.role !== "carousel" ||
      a11y.hidden !== wantHidden ||
      a11y.live !== "gallery-position:polite"
    )
      failures.push(
        `접근성: roledescription ${a11y.role} · 숨김 ${a11y.hidden}(기대 ${wantHidden}) · 읽히는 곳 ${a11y.live}(기대 gallery-position:polite)`
      )

    // 다음 — 정한 순서대로 한 바퀴(끝 → 처음)
    const next = gallery.getByRole("button", {
      name: ko.componentsProductProductGallery.daeumImiji,
    })
    const prev = gallery.getByRole("button", {
      name: ko.componentsProductProductGallery.ijeonImiji,
    })
    // 넘김마다 한 칸 미끄러짐(방향) — 재고 나면 끝 상태로
    const slide = async (label, act, from, to, dir) => {
      await act()
      const bad = motion && slideWrong(await midSlide(page), from, to, dir)
      if (bad) failures.push(`미끄러짐 ${label} ${bad}`)
      await settle(page)
    }
    if (motion) await slowMotion(page)
    const seen = []
    for (let k = 1; k <= n; k++) {
      const from = ((start + k - 1) % n) + 1
      await slide(
        `다음 ${k}번째`,
        () => press(next),
        from,
        ((start + k) % n) + 1,
        1
      )
      const got = await carousel(page)
      seen.push(got.at)
      const bad = differs(got, (start + k) % n)
      if (bad) failures.push(`다음 ${k}번째: ${bad}`)
    }
    const wantSeen = detail.images.map((_, k) => ((start + k + 1) % n) + 1)
    if (seen.join() !== wantSeen.join())
      failures.push(
        `다음 한 바퀴 ${seen.join(" → ")}(기대 ${wantSeen.join(" → ")})`
      )

    // 이전 — 한 칸 뒤 · 작은 그림 멀리(1 → 4 뒤 순서는 오른쪽에서 · 4 → 1 앞 순서는 왼쪽에서) · 처음에서 이전 → 끝(왼쪽에서)
    const thumbButton = (i) =>
      gallery.getByRole("button", { name: `이미지 ${i} 보기` })
    const prevAt = ((start - 1 + n) % n) + 1 // 한 바퀴 뒤 이전 — 처음이면 끝으로
    await slide(
      ko.componentsKitPageLinks.ijeon,
      () => press(prev),
      start + 1,
      prevAt,
      -1
    )
    const back = await carousel(page)
    await slide("작은 그림 → 1", () => press(thumbButton(1)), prevAt, 1, -1)
    await slide("작은 그림 1 → 4", () => press(thumbButton(4)), 1, 4, 1)
    await slide("작은 그림 4 → 1", () => press(thumbButton(1)), 4, 1, -1)
    const thumb = await carousel(page)
    await slide("처음에서 이전", () => press(prev), 1, n, -1)
    const wrapped = await carousel(page)
    if (
      differs(back, (start - 1 + n) % n) ||
      differs(thumb, 0) ||
      differs(wrapped, n - 1)
    )
      failures.push(
        `이전 · 작은 그림: 이전 ${back.at}(기대 ${((start - 1 + n) % n) + 1}) · 사진 1 보기 ${thumb.at}(기대 1) · 처음에서 이전 ${wrapped.at}(기대 ${n})`
      )

    // 키보드 — 캐러셀 안(이전 단추에 초점)이면 ← → · 밖이면 그대로
    // 초점은 손으로 둔다 — 웹킷(사파리)은 단추를 눌러도 초점을 주지 않는다(플랫폼 동작 · IR-15 웹킷에서 → 가 그대로였다)
    await prev.focus()
    await slide("→", () => page.keyboard.press("ArrowRight"), n, 1, 1) // 끝 → 처음
    const right = await carousel(page)
    await slide("←", () => page.keyboard.press("ArrowLeft"), 1, n, -1) // 처음 → 끝
    const left = await carousel(page)
    await page.evaluate(() => document.activeElement?.blur())
    await page.keyboard.press("ArrowRight")
    const outside = await carousel(page)
    if (differs(right, 0) || differs(left, n - 1) || outside.at !== n)
      failures.push(
        `키보드: → ${right.at}(기대 1) · ← ${left.at}(기대 ${n}) · 밖에서 → ${outside.at}(기대 ${n} 그대로)`
      )

    // 밀기(터치) — 왼쪽으로 밀면 다음(끝 → 처음) · 오른쪽으로 밀면 이전
    const swipe = (dx) =>
      gallery.locator("[data-slot=gallery-frame]").evaluate((el, dx) => {
        const r = el.getBoundingClientRect()
        const y = r.top + r.height / 2
        const x = r.left + r.width / 2
        const ev = (type, cx) =>
          el.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              pointerType: "touch",
              isPrimary: true,
              clientX: cx,
              clientY: y,
            })
          )
        ev("pointerdown", x)
        ev("pointerup", x + dx)
      }, dx)
    await slide("왼쪽으로 밀기", () => swipe(-120), n, 1, 1)
    const swipedNext = await carousel(page)
    await slide("오른쪽으로 밀기", () => swipe(120), 1, n, -1)
    const swipedPrev = await carousel(page)
    if (differs(swipedNext, 0) || differs(swipedPrev, n - 1))
      failures.push(
        `밀기: 왼쪽 ${swipedNext.at}(기대 1) · 오른쪽 ${swipedPrev.at}(기대 ${n})`
      )

    // 빠른 연타(다음 셋 — 기다리지 않고) — 중간: 보이는 사진 ≤ 2 · 지금 사진이 보임 / 끝: 지금 사진 한 장이 틀에 꼭 맞고 위치 표시 = 그 사진
    const before = (await carousel(page)).at
    for (let k = 0; k < 3; k++) await next.click()
    const mid = await shown(page)
    await settle(page)
    const end = await shown(page)
    const after = await carousel(page)
    const landed = ((before - 1 + 3) % n) + 1
    if (
      (motion &&
        (mid.visible.length > 2 || !mid.visible.some((v) => v.current))) ||
      end.visible.length !== 1 ||
      end.visible[0].i !== landed ||
      end.visible[0].x !== 0 ||
      end.running ||
      differs(after, landed - 1)
    )
      failures.push(
        `연타: 중간 보임 ${mid.visible.map((v) => `${v.i}${v.current ? "*" : ""}@${v.x}%`).join(" ")}(기대 2장 이하 · 지금 사진 포함) · 끝 보임 ${end.visible.map((v) => `${v.i}@${v.x}%`).join(" ")}(기대 ${landed}@0%) · 움직임 ${end.running} · ${differs(after, landed - 1) || "위치 맞음"}`
      )
    await ctx.close()

    // 360 — 미끄러지는 중에도 쪽 가로 넘침 0 · 방향 그대로 / 움직임 줄이기 — 다음 · 작은 그림 멀리 모두 바로(움직임 0 · 지금 사진 한 장이 틀에 꼭 맞음)
    for (const [width, reducedMotion] of [
      [360, "no-preference"],
      [1280, "reduce"],
    ]) {
      if (!motion && reducedMotion !== "reduce") continue
      const c = await browser.newContext({
        viewport: { width, height: 800 },
        locale: "ko-KR",
        reducedMotion,
      })
      await logIn(c, base, "acc-hanbit")
      const pg = await c.newPage()
      await openPage(pg, `${base}/products/tp-0301`, { waitUntil: "load" })
      if (motion) await slowMotion(pg)
      const g = pg.locator("[data-slot=product-gallery]")
      await press(
        g.getByRole("button", {
          name: ko.componentsProductProductGallery.daeumImiji,
        })
      )
      const one = await midSlide(pg)
      await settle(pg)
      await press(g.getByRole("button", { name: "이미지 1 보기" }))
      const far = await midSlide(pg)
      if (reducedMotion === "no-preference") {
        const bad =
          slideWrong(one, start + 1, start + 2, 1) ||
          slideWrong(far, start + 2, 1, -1)
        if (bad) failures.push(`${width}px: ${bad}`)
      } else {
        const instant = (s, i) =>
          s.running === 0 &&
          s.visible.length === 1 &&
          s.visible[0].i === i &&
          s.visible[0].x === 0
        if (!instant(one, start + 2) || !instant(far, 1))
          failures.push(
            `움직임 줄이기: 다음 보임 ${one.visible.map((v) => `${v.i}@${v.x}%`).join(" ")} 움직임 ${one.running} · 작은 그림 1 보임 ${far.visible.map((v) => `${v.i}@${v.x}%`).join(" ")} 움직임 ${far.running}(기대 지금 사진 한 장 @0% · 움직임 0)`
          )
      }
      await c.close()
    }
  })

  const normal = [] // 6절이 본 쪽마다 「사진 · 실패 · 없음」 — 끝 줄
  await section("6. 그대로(목록 · 장바구니 · 견적함)", async () => {
    const { ctx, page } = await open(browser, base, "acc-hanbit")
    const ok = new Map() // small 주소 → 파일이 있나(파일 없는 키는 404)
    const fileOk = async (url) => {
      if (!ok.has(url)) ok.set(url, (await ctx.request.get(url)).ok())
      return ok.get(url)
    }
    /** 화면 카드(id → data-photo · src)와 응답 상품([id, image])을 맞춘다 */
    const compare = async (label, cards, products) => {
      const p = await photos(page)
      const want = { image: 0, failed: 0, none: 0 }
      const bad = []
      let fixture = 0
      for (const [id, image] of products) {
        const kind = !image
          ? "none"
          : (await fileOk(image.small))
            ? "image"
            : "failed"
        want[kind]++
        if (kind === "image" && FIXTURE_PHOTO.has(id)) fixture++
        const got = cards.get(id)
        if (!got) bad.push(`${id} 카드 없음`)
        else if (
          got.kind !== kind ||
          (kind === "image" && got.src !== image.small)
        )
          bad.push(
            `${id} ${got.kind}${got.src ? ` ${got.src}` : ""}(기대 ${kind}${kind === "image" ? ` ${image.small}` : ""})`
          )
      }
      if (
        bad.length ||
        cards.size !== products.length ||
        p.image !== want.image ||
        p.broken ||
        fixture !== want.image
      )
        failures.push(
          `${label}: 사진 ${p.image}(기대 ${want.image} · 목 데이터 ${fixture}) · 실패 ${p.failed}(기대 ${want.failed}) · 없음 ${p.none}(기대 ${want.none}) · 깨짐 ${p.broken} · 카드 ${cards.size}(응답 ${products.length})${bad.length ? ` · ${bad.slice(0, 4).join(" · ")}` : ""}`
        )
      normal.push(`${label} ${want.image}·${want.failed}·${want.none}`)
    }
    /** 카드마다 [id, { kind, src }] — id는 idAttr(줄) 또는 상품 링크(목록 카드) */
    const read = (selector, idAttr) =>
      page.locator(selector).evaluateAll(
        (els, idAttr) =>
          els.map((el) => {
            const id = idAttr
              ? el.getAttribute(idAttr)
              : el
                  .querySelector("a[href^='/products/']")
                  ?.getAttribute("href")
                  .split("/")
                  .pop()
            const ph = el.querySelector("[data-photo]")
            return [
              id,
              {
                kind: ph?.getAttribute("data-photo"),
                src: ph?.getAttribute("src") ?? null,
              },
            ]
          }),
        idAttr
      )

    const first = await api(ctx, "/api/products?size=12")
    const pages = Math.max(1, Math.ceil(first.total / first.size))
    for (let n = 1; n <= pages; n++) {
      const list =
        n === 1 ? first : await api(ctx, `/api/products?size=12&page=${n}`)
      await openPage(page, `${base}/products${n === 1 ? "" : `?page=${n}`}`, {
        waitUntil: "load",
      })
      const cards = new Map(await read("main [data-slot=product-card]"))
      await compare(
        `목록 ${n}쪽`,
        cards,
        list.items.map((i) => [i.id, i.image])
      )
    }
    for (const [path, call] of [
      ["/cart", "/api/cart"],
      ["/quote-basket", "/api/quote-basket"],
    ]) {
      const body = await api(ctx, call)
      await openPage(page, base + path, { waitUntil: "load" })
      const cards = new Map(await read("main [data-line]", "data-line"))
      await compare(
        path,
        cards,
        body.lines.map((l) => [l.product.id, l.product.image])
      )
    }
    if (!normal.some((n) => !n.includes(" 0·")))
      failures.push(`그대로: 사진을 하나도 보지 않았다 — ${normal.join(" · ")}`)
    await ctx.close()
  })

  if (failures.length) throw new Error(failures.join(" / "))
  return (
    (motion ? "" : "넘김 움직임 중간 모습 · 360 미끄러짐은 크롬만(CDP) — ") +
    `상세 여러 장 · 1장 · 0장 · 파일 없는 키 · 키보드(Tab · Enter) · 그림 요청 끊김(상세 · 목록 · 장바구니 · 견적함 · 바꾼 큰 그림) · 그대로 카드(목록 쪽 모두 · 장바구니 · 견적함 — small = 응답 · 사진·실패·없음 ${normal.join(" / ")}) · 캐러셀(대표가 셋째여도 첫 사진에서 열림 · 다음 한 바퀴 · 이전 · 처음 → 끝 · 작은 그림 · ← → · 밖이면 그대로 · 밀기 · 숨김 · 위치만 읽힘) · 넘김 움직임(늘 한 칸 · 다음 다섯 번 · 이전 · 작은 그림 1 → 4 · 4 → 1 · ← → · 밀기 방향 · 360 넘침 0 · 연타 · 움직임 줄이기 바로)`
  )
}
