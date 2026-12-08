// 동작 시험 — 브라우저 뒤로 · 앞으로로 돌아온 쪽은 서버에서 다시 받는다(이미지 W1-5 — 사용자 2026-10-28 · components/site/back-forward-refresh.tsx). check:flow가 돌린다
// 「다른 사람 변경」: 백엔드 모드(API_BACKEND_URL)는 백엔드 어드민 API로 사진 대표 · 순서를 바꾼다(adminArrangeProductImages — 끝에 처음대로) ·
//   목 모드는 사진을 바꿀 시험 약속이 없어 담당자 동작(testStaffUpdateProduct)으로 재고를 0 ↔ 500(같은 쪽 단위 다시 받기 — 「재고 없음」 ↔ 「재고 있음」)
// 1. 상세 tp-0301 → 링크로 목록 → 다른 사람 변경 → 뒤로: 백엔드 — 새 순서의 첫 사진에서 열림(위치 표시 · 지금 사진 — W8 개선 처음-15) · 작은 사진 순서 = 새 순서 / 목 — 새 재고 글 ·
//    주소 그대로 · 서버 요청은 돌아온 쪽(/products/tp-0301)에 한 번 · 옛 모습이 보인 시간(뒤로 누름 → 새 값)을 끝 줄에
// 2. 앞으로 · 다른 사람 변경 · 뒤로 → 새 값 · 오갈 때마다 서버 요청 한 번 — 1의 refresh가 캐시를 비워 Next가 스스로 새로 받는 길(이때는 부르지 않는다)
// 3. 목록(분류 tape · 360px) 카드 → 상세 → 다른 사람 변경 → 뒤로: 카드 사진 = 새 대표(백엔드) / 카드 새 재고 글(목) · 돌아온 직후 scrollY = 떠나기 전 ·
//    그 뒤(다시 받기 포함) 카드가 화면에서 움직이지 않음 — 돌아온 직후 머리글은 두꺼운 채(상세 맨 위에서 왔다)라 얇아지는 전환만큼 scrollY가 줄고
//    스크롤 고정이 내용 자리를 지킨다(고치기 전과 같다 — 그래서 scrollY 끝값이 아니라 카드의 화면 위치로 잰다)
// 4. 입력이 지워지지 않음: 장바구니 수량 + → 링크로 다른 쪽 → 뒤로 → 수량 = 바꾼 값(머리글 검색 칸 줄은 6차 #6에서 칸을 빼며 지움)
// 5. 한 번 돌아옴 = 한 번: 거르기 링크(질의) 이동은 요청 하나(다시 받기 없음) · 질의만 바뀐 뒤로는 한 번 · 해시만 바뀐 뒤로는 0
import { randomUUID } from "node:crypto"

import { logIn } from "../lib/login.mjs"
import { openPage, press } from "../lib/flow-ui.mjs"
import { ko } from "../../lib/copy/ko.ts"

export const name =
  "뒤로 · 앞으로 — 돌아온 쪽 다시 받기(사진 대표 · 순서 · 재고 · 입력 칸)"

const ID = "tp-0301"
const LIST = "/products?category=tape"
const BOX3_PLUS = "『택배 박스 3호』 수량 늘리기"
const BOX3_QTY = "『택배 박스 3호』 수량(묶음)"
const KEY = /i_[a-z2-7]{26}/

/** 상세 — 주소 · 위치 표시 · 지금 사진 키 · 작은 사진 키 순서 · 재고 글 */
async function detail(page) {
  return page.evaluate((re) => {
    const key = (img) => img?.getAttribute("src")?.match(new RegExp(re))?.[0]
    const g = document.querySelector("[data-slot=product-gallery]")
    return {
      url: location.pathname + location.search,
      position: g
        ?.querySelector("[data-slot=gallery-position]")
        ?.textContent.trim(),
      current: key(
        g?.querySelector("[data-slot=gallery-slide][data-current] img")
      ),
      thumbs: [...(g?.querySelectorAll("[data-slot=gallery-thumbs] img") ?? [])]
        .map(key)
        .join(),
      stock: [...document.querySelectorAll("main span, main p")]
        .map((e) => e.textContent.trim())
        .find((t) => /^재고 (있음|적음|없음)$/.test(t)),
    }
  }, KEY.source)
}

/** 서버 요청(RSC — 이동 · 다시 받기 · 미리 받기 빼고)을 센다 */
function rscLog(page) {
  const log = []
  page.on("request", (r) => {
    const h = r.headers()
    if (!h.rsc || h["next-router-prefetch"]) return
    const u = new URL(r.url())
    log.push(u.pathname + u.search.replace(/[?&]_rsc=[^&]*/, ""))
  })
  return {
    since: () => {
      const start = log.length
      return () => log.slice(start)
    },
  }
}

/** 조건이 맞을 때까지(15ms마다) — 걸린 시간(ms) · 못 맞추면 null */
async function until(fn, timeout = 4000) {
  const t0 = Date.now()
  for (;;) {
    if (await fn()) return Date.now() - t0
    if (Date.now() - t0 > timeout) return null
    await new Promise((r) => setTimeout(r, 15))
  }
}

const settle = (page) => page.waitForTimeout(600)

/** 다른 사람 변경 — 백엔드 어드민 API(사진 대표 · 순서) · 목 담당자 동작(재고). change는 바뀐 뒤 상세 · 카드가 맞는지 보는 함수 둘 */
function otherPerson(ctx, base) {
  const backend = process.env.API_BACKEND_URL?.replace(/\/+$/, "")
  if (!backend) {
    const soldOut = new Map() // 상품 → 지금 재고 0인가
    return {
      backend: false,
      async change(id) {
        const out = !soldOut.get(id)
        soldOut.set(id, out)
        const r = await ctx.request.post(`${base}/api/review/staff/products`, {
          data: { productId: id, stock: out ? 0 : 500 },
        })
        if (r.status() !== 204)
          throw new Error(`담당자 재고 바꾸기 → ${r.status()}`)
        const stock = out
          ? ko.common.jaegoEopeum
          : ko.componentsProductFormat.jaegoIteum
        return {
          detail: (d) => d.stock === stock,
          card: (c) => c.stock === stock,
        }
      },
      async restore() {},
    }
  }
  const headers = {
    "content-type": "application/json",
    ...(process.env.INTERNAL_SECRET
      ? { "x-internal-secret": process.env.INTERNAL_SECRET.trim() }
      : {}),
  }
  let cookie = null
  const touched = new Map() // 상품 → 처음 { keys, cover }
  const admin = async (method, path, body) => {
    if (!cookie) {
      const r = await fetch(`${backend}/api/admin/review/login`, {
        method: "POST",
        headers,
        body: "{}",
      })
      if (r.status !== 204) throw new Error(`어드민 시험 로그인 → ${r.status}`)
      cookie = r.headers.get("set-cookie")?.split(";")[0]
    }
    const r = await fetch(`${backend}/api${path}`, {
      method,
      headers: { ...headers, cookie, "idempotency-key": randomUUID() },
      body: body && JSON.stringify(body),
    })
    if (!r.ok) throw new Error(`어드민 ${method} ${path} → ${r.status}`)
    return r.json()
  }
  const now = async (id) => {
    const d = await admin("GET", `/admin/products/${id}`)
    return { keys: d.images.map((x) => x.key), cover: d.cover }
  }
  const arrange = async (id, keys, cover) => {
    const was = await now(id)
    if (!touched.has(id)) touched.set(id, was)
    await admin("PATCH", `/admin/products/${id}/images`, {
      base: was.keys,
      keys,
      cover,
      baseCover: was.cover,
    })
  }
  return {
    backend: true,
    /** 순서를 거꾸로 · 대표를 (지금 대표가 아닌) 첫 사진으로 */
    async change(id) {
      const was = await now(id)
      if (was.keys.length < 3)
        throw new Error(`${id} 사진 ${was.keys.length}장 — 3장 이상이어야`)
      const keys = [...was.keys].reverse()
      const cover = was.keys.find((k) => k !== was.cover)
      await arrange(id, keys, cover)
      return {
        // 상세는 새 순서의 첫 사진에서 열린다(W8 개선 처음-15 — 전에는 새 대표에서) · 카드는 새 대표
        detail: (d) =>
          d.current === keys[0] &&
          d.position === `이미지 1 / ${keys.length}` &&
          d.thumbs === keys.join(),
        card: (c) => c.photo === cover,
      }
    },
    async restore() {
      for (const [id, was] of touched) await arrange(id, was.keys, was.cover)
    },
  }
}

export async function run({ browser, base }) {
  const failures = []
  const notes = []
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
  if (!(await logIn(ctx, base, "acc-hanbit")))
    throw new Error("시험 로그인이 404 — 검토 빌드인가")
  const page = await ctx.newPage()
  const rsc = rscLog(page)
  const other = otherPerson(ctx, base)
  const toList = async () => {
    await press(page.locator("header a[href='/products']").first())
    await page.waitForURL((u) => u.pathname === "/products" && !u.search)
    await settle(page)
  }
  const isDetail = (u) => u.pathname === `/products/${ID}`
  const isList = (u) => u.pathname === "/products"

  /** 뒤로 · 앞으로 한 번 — 바뀐 값(want)이 보일 때까지 잰다 · 서버 요청은 돌아온 쪽에 한 번 · 다 끝나도 새 값 */
  const travel = async (move, isTarget, want, read, before) => {
    if (want(before))
      throw new Error(`바꾸기 전에 이미 새 값 — ${JSON.stringify(before)}`)
    const got = rsc.since()
    const t0 = Date.now()
    await page[move]()
    const first = await read()
    const waited = await until(async () => want(await read()))
    const ms = Date.now() - t0
    await settle(page)
    const after = await read()
    const reqs = got()
    if (waited === null)
      throw new Error(`4초 뒤에도 옛 모습 — ${JSON.stringify(after)}`)
    if (!isTarget(new URL(page.url())))
      throw new Error(`주소 ${page.url()} — 돌아온 쪽이 아니다`)
    if (reqs.length !== 1 || !isTarget(new URL(reqs[0], base)))
      throw new Error(
        `서버 요청 ${reqs.length}건(${reqs.join(" · ")}) — 돌아온 쪽에 한 번이어야`
      )
    if (!want(after))
      throw new Error(`새 값이 다시 옛 값으로 — ${JSON.stringify(after)}`)
    return { ms, old: !want(first), first, after }
  }

  try {
    await section("1. 상세 → 다른 쪽 → 다른 사람 변경 → 뒤로", async () => {
      await openPage(page, `${base}/products/${ID}`)
      const before = await detail(page)
      await toList()
      const want = await other.change(ID)
      const r = await travel(
        "goBack",
        isDetail,
        want.detail,
        () => detail(page),
        before
      )
      notes.push(
        `${other.backend ? "백엔드" : "목"} 뒤로 누름 → 새 값 ${r.ms}ms(${r.old ? "그사이 옛 모습" : "처음부터 새 값"})`
      )
    })

    await section("2. 앞으로 · 다른 사람 변경 · 뒤로 → 새 값", async () => {
      const shown = await detail(page)
      const got = rsc.since()
      await page.goForward()
      await page.waitForURL((u) => isList(u) && !u.search)
      await settle(page)
      if (got().length !== 1)
        throw new Error(
          `앞으로 서버 요청 ${got().length}건(${got().join(" · ")}) — 한 번이어야`
        )
      const want = await other.change(ID)
      await travel("goBack", isDetail, want.detail, () => detail(page), shown)
    })

    await section(
      "3. 목록 카드 → 상세 → 다른 사람 변경 → 뒤로(카드 · 화면 자리)",
      async () => {
        await page.setViewportSize({ width: 360, height: 640 })
        try {
          await openPage(page, `${base}${LIST}`)
          const headerH = () =>
            page.evaluate(() =>
              Math.round(document.querySelector("header").offsetHeight)
            )
          const thick = await headerH()
          const card = page.locator(
            `[data-slot=product-card]:has(a[href="/products/${ID}"])`
          )
          await card.scrollIntoViewIfNeeded()
          await page.evaluate(() => window.scrollBy(0, 120))
          await settle(page)
          const y = await page.evaluate(() => Math.round(scrollY))
          if (y < 100) throw new Error(`목록을 내리지 못했다(scrollY ${y})`)
          // 돌아오면 머리글이 두꺼운 채 그려졌다가 얇아지고 스크롤 고정(scroll anchoring)이 그만큼 scrollY를 끌어올린다 — 파이어폭스는 그 중간에
          // 읽힌다(실측 427 → 416 → … → 367 · 머리글 109 → 49 · 200ms — IR-15). 고치기 전과 같은 동작이라 머리글 두께 차만큼은 허용한다
          const slack = thick - (await headerH())
          const cardState = () =>
            card.evaluate(
              (el, re) => ({
                photo: el
                  .querySelector("img")
                  ?.getAttribute("src")
                  ?.match(new RegExp(re))?.[0],
                stock: el.textContent.match(/재고 (있음|적음|없음)/)?.[0],
                top: Math.round(el.getBoundingClientRect().top),
                y: Math.round(scrollY),
              }),
              KEY.source
            )
          const before = await cardState()
          // 링크 구역의 이름을 누름(구역 위쪽 사진을 누르려 스크롤하면 떠날 때 자리가 바뀐다 — 4차 · 5차 검토 1)
          await press(card.locator(`[data-slot=product-link] h3`))
          await page.waitForURL((u) => isDetail(u))
          await settle(page)
          const want = await other.change(ID)
          const { first, after } = await travel(
            "goBack",
            isList,
            want.card,
            cardState,
            before
          )
          // 돌아온 직후 스크롤은 떠나기 전 그대로 · 그 뒤(다시 받기 포함) 카드가 화면에서 움직이지 않는다
          // (돌아온 직후 머리글은 두꺼운 채라 카드가 머리글 두께 차이만큼 아래에 있다 — 고치기 전과 같다)
          if (first.y > y + 4 || first.y < y - slack - 4)
            throw new Error(
              `돌아온 직후 scrollY ${first.y}(떠나기 전 ${y} — 머리글 두께 차 ${slack}까지)`
            )
          // 6차 #6(머리글 검색 칸을 빼 좁은 폭 머리글 두께 차가 60 → 16px): 파이어폭스는 다시 받기가 머리글이 얇아지는 중에 오면
          // 스크롤 고정 없이 카드가 떠나기 전 자리로 돌아간다(실측 -30 → -46 · 떠나기 전 -46 · scrollY 553 그대로) — 떠나기 전 자리면 통과
          if (
            Math.abs(after.top - first.top) > 4 &&
            Math.abs(after.top - before.top) > 4
          )
            throw new Error(
              `카드 화면 위치 돌아온 직후 ${first.top} → 다시 받은 뒤 ${after.top}px(그대로 또는 떠나기 전 ${before.top}이어야)`
            )
        } finally {
          await page.setViewportSize({ width: 1280, height: 900 })
        }
      }
    )

    await section("4. 입력이 지워지지 않음(장바구니 수량)", async () => {
      await openPage(page, `${base}/cart`)
      const qty = page.getByRole("textbox", { name: BOX3_QTY })
      const n = Number(await qty.inputValue())
      await press(page.getByRole("button", { name: BOX3_PLUS }))
      if (
        (await until(async () => Number(await qty.inputValue()) === n + 1)) ===
        null
      )
        throw new Error(`수량이 ${n + 1}이 되지 않았다`)
      await settle(page)
      await toList()
      const got = rsc.since()
      await page.goBack()
      await page.waitForURL((u) => u.pathname === "/cart")
      await settle(page)
      if (!got().some((u) => u.startsWith("/cart")))
        throw new Error("장바구니로 돌아왔는데 서버에서 받지 않았다")
      const v = Number(await qty.inputValue())
      if (v !== n + 1) throw new Error(`수량 ${v}(기대 ${n + 1} — 바꾼 값)`)
    })

    await section("5. 한 번 돌아옴 = 한 번(링크 · 질의 · 해시)", async () => {
      await openPage(page, `${base}/products`)
      let got = rsc.since()
      await press(page.locator(`main a[href="${LIST}"]`).first())
      await page.waitForURL((u) => u.search === "?category=tape")
      await settle(page)
      if (got().length > 1)
        throw new Error(
          `거르기 링크 이동 요청 ${got().length}건 — 다시 받기가 붙었다`
        )
      got = rsc.since()
      await page.goBack()
      await page.waitForURL((u) => isList(u) && !u.search)
      await settle(page)
      if (got().length !== 1)
        throw new Error(
          `질의만 바뀐 뒤로 서버 요청 ${got().length}건 — 한 번이어야`
        )
      await page.evaluate(() => {
        location.hash = "back-forward-test"
      })
      await settle(page)
      got = rsc.since()
      await page.goBack()
      await page.waitForURL((u) => !u.hash)
      await settle(page)
      if (got().length !== 0)
        throw new Error(
          `해시만 바뀐 뒤로 서버 요청 ${got().length}건 — 0이어야`
        )
    })
  } finally {
    await other.restore()
    await ctx.close()
  }
  if (failures.length) throw new Error(failures.join(" / "))
  return notes.join(" · ")
}
