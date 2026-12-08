// 데모 모드 검사(데모 전환 2026-11-17 — lib/demo.ts) — 데모 빌드에서는 켜지고, 아니면(일반 빌드 · 검토 빌드) 아무것도 보이지 않는다
// DEMO_EXPECT=on(데모 빌드 뒤) — 띄우는 빌드: `NEXT_PUBLIC_DEMO=1 NEXT_PUBLIC_DEMO_LOGIN=hanbit@example.com NEXT_PUBLIC_DEMO_PASSWORD=test1234 NEXT_PUBLIC_DEMO_ADMIN_URL=https://example-admin.vercel.app pnpm build` 뒤 `DEMO_EXPECT=on DEMO_ADMIN_URL=https://example-admin.vercel.app pnpm check:demo`
//   0 남은 분 계산(minutesToNextHour — 올림 · 시각 다섯 · 서버 없이 · on/off 모두)
//   1 데모 띠: 모든 화면 맨 위 「데모 사이트입니다 · 매시 정각에 처음 모습으로 돌아갑니다 · N분 남음 · 메일은 보내지 않습니다」(N = 브라우저 시계로 다음 정각까지 · ±1) ·
//     띠 높이가 하이드레이션 앞뒤로 같다(아래가 밀리지 않음)
//   2 noindex: 메타 robots noindex · nofollow · /robots.txt 「Disallow: /」 · X-Robots-Tag noindex
//   3 로그인: 체험 계정 아이디 · 비밀번호가 보이고 「체험 계정으로 로그인」 → 로그인됨(로그인 화면을 떠남)
//   4 가입: 시험 사업자등록번호 안내 · 5 회사 값은 가상 회사(바닥글 「대런패키징(가상 회사) · Darren Packaging」) · 5-1 아이콘 = 분류 「골판지 박스」 아이콘과 같은 경로(아니면 「나」) · 5-2 로고 = 데모는 분류 「골판지 박스」 아이콘과 같은 그림 · 일반 빌드는 상자(채운 도형 · 빗금 기울기 1/2 · 격자점)
//   6 탈퇴 화면 「데모에서는 바꿀 수 없습니다」 · 보내면 403 DEMO_LOCKED 글(「데모에서는 이 기능을 이용할 수 없습니다」)
//   1-3 남은 분 두 자리(10:56 → 「04분」) · 1-2 띠 크기 = 어드민 데모 띠(320 · 360 · 768 · 1280 — 높이 36 · 36 · 32 · 32 · 글 12/16 · 링크 24 · 링크 글 「관리자 화면 보기」뿐) · 1-1 관리자 화면 링크(DEMO_ADMIN_URL=<빌드 값 NEXT_PUBLIC_DEMO_ADMIN_URL과 같은 주소>): 주소 · 새 탭 · 접근 이름 · 설명(새 탭 안내 — 숨김) · 초점 링 · 360 한 줄(캡처 .cache/demo-bar-360.png)
// DEMO_EXPECT=off(일반 · 검토 빌드 뒤 — 기본) — 띠 · 안내 · 메타 robots 0 · /robots.txt 404 · 바닥글 회사 값(대런패키징 — 영문 이름 · 데모 표시 없이)
// 위반 주입: 띠 · 안내 · noindex를 하나씩 빼고 on을 돌리면 빨강
import { chromium } from "playwright"

import { startServer } from "./lib/server.mjs"
import { ko } from "../lib/copy/ko.ts"
import { minutesToNextHour } from "../lib/demo.ts"

const EXPECT = process.env.DEMO_EXPECT ?? "off"

/** 상자 경로가 픽셀 격자에 맞는지(5-1 · 5-2) — 절대 명령(M L V H Z)만 · scale배로 그렸을 때 꼭짓점은 0.5 격자 · 빗금은 기울기 1/2이고
 *  한쪽 끝이 정수 격자점(가장자리가 짝수 x마다 격자점을 지나 계단이 고르다). 문제 목록을 돌려준다 */
function latticeProblems(d, scale = 1) {
  const bad = []
  if (/[^MLVHZ\s\d.,-]/.test(d)) bad.push("절대 명령(M L V H Z) 밖")
  for (const sub of d.split(/(?=M)/)) {
    const pts = []
    let cur = null
    for (const [, c, args] of sub.matchAll(/([MLVHZ])([^MLVHZ]*)/g)) {
      const n = args.trim()
        ? args
            .trim()
            .split(/[\s,]+/)
            .map((v) => Number(v) * scale)
        : []
      if (c === "M" || c === "L") cur = [n[0], n[1]]
      else if (c === "V") cur = [cur[0], n[0]]
      else if (c === "H") cur = [n[0], cur[1]]
      else if (c === "Z") cur = pts[0]
      pts.push(cur)
    }
    for (const p of pts)
      if (p.some((v) => !Number.isInteger(v * 2))) bad.push(`꼭짓점 ${p}`)
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]]
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      if (!dx || !dy) continue
      const lattice = [a, b].some((p) => p.every(Number.isInteger))
      if (Math.abs(dy / dx) !== 0.5 || !lattice) bad.push(`빗금 ${a}→${b}`)
    }
  }
  return bad
}

const LOGIN = "hanbit@example.com"
const PASSWORD = "test1234"
const dx = ko.componentsAccountDemoNotice
const failures = []
const notes = []

// 0 남은 분 계산(lib/demo.ts minutesToNextHour — 올림 · 어드민 띠와 같은 식 · 2026-11-17 웹 · 어드민 남은 시간 맞춤) — 서버 없이 시각 다섯
for (const [at, want] of [
  ["10:38:20", 22],
  ["10:38:00", 22],
  ["10:59:30", 1],
  ["10:59:59.999", 1],
  ["11:00:00", 60],
]) {
  const got = minutesToNextHour(new Date(`2026-11-17T${at}`))
  if (got !== want) failures.push(`0 남은 분 ${at} → ${got}(기대 ${want})`)
}

const server = await startServer("DEMO_PORT")
const base = server.base
const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "ko-KR",
  })
  const page = await ctx.newPage()
  const bar = page.locator("[data-slot=demo-bar]")

  // 1 · 5 홈
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" })
  const h0 = (await bar.count()) ? (await bar.boundingBox())?.height : null
  await page.waitForLoadState("load")
  await page.waitForTimeout(800)
  const footer = await page.locator("footer").innerText()
  if (EXPECT === "on") {
    const text = ((await bar.count()) ? await bar.innerText() : "").replace(
      /\s+/g,
      " "
    )
    const n = Number(text.match(/(\d+)분 남음/)?.[1])
    const now = new Date()
    const next = new Date(now)
    next.setMinutes(60, 0, 0)
    const want = Math.max(1, Math.ceil((next - now) / 60_000))
    const h1 = (await bar.count()) ? (await bar.boundingBox())?.height : null
    if (
      !text.includes("데모 사이트입니다") ||
      !text.includes("매시 정각에 처음 모습으로 돌아갑니다") ||
      !text.includes("메일은 보내지 않습니다")
    )
      failures.push(`1 띠 글 「${text}」`)
    if (!(n >= 1 && n <= 60) || Math.abs(n - want) > 1)
      failures.push(`1 남은 분 ${n}(기대 ${want} ±1)`)
    if (h0 == null || h0 !== h1)
      failures.push(`1 띠 높이 하이드레이션 앞 ${h0} · 뒤 ${h1}`)
    if (
      !footer.includes("대런패키징(가상 회사)") ||
      !footer.includes("Darren Packaging")
    )
      failures.push("5 바닥글 회사 값이 가상 회사(대런패키징)가 아님")
    notes.push(`띠 「${text}」 · 높이 ${h1}`)
  } else {
    if (await bar.count()) failures.push("데모가 아닌데 데모 띠")
    if (!footer.includes("대런패키징(가상 회사)"))
      failures.push("데모가 아닌데 바닥글 회사 값이 대런패키징이 아님")
    if (footer.includes("Darren Packaging") || footer.includes("(가상 대표)"))
      failures.push(
        "데모가 아닌데 바닥글이 데모 회사 값(영문 이름 · 「(가상 …)」 자리)"
      )
  }

  // 5-2 로고 — 데모: 머리글 · 바닥글 로고 = 분류 「골판지 박스」 아이콘(2026-11-17 —
  //     CategoryIcon box · lucide BoxIcon): 홈 분류 칸(data-category=box)의 아이콘과 경로 · 획 굵기 · 색 · 크기가 같다 · 격자 상자 없음
  //     일반 빌드: 정리한 아이소메트릭 상자(data-mark="box" — 2026-11-17 「아이소메트릭 박스 선정리」) · 아래 격자 검사
  const iconOf = (el) => {
    const cs = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    return {
      d: [...el.querySelectorAll("path")]
        .map((p) => p.getAttribute("d"))
        .join(" | "),
      stroke: getComputedStyle(el.querySelector("path") ?? el).strokeWidth,
      color: cs.color,
      size: `${r.width}×${r.height}`,
    }
  }
  if (EXPECT === "on") {
    const cat = await page
      .locator("[data-category=box] svg")
      .first()
      .evaluate(iconOf)
      .catch(() => null)
    for (const where of ["header", "footer"]) {
      const logo = await page
        .locator(`${where} [data-slot=logo] svg`)
        .first()
        .evaluate(iconOf)
        .catch(() => null)
      if (!cat || !logo)
        failures.push(
          `5-2 ${where} 로고 · 홈 분류 아이콘(골판지 박스)을 못 찾음`
        )
      else if (JSON.stringify(cat) !== JSON.stringify(logo))
        failures.push(
          `5-2 ${where} 로고가 분류 「골판지 박스」 아이콘과 다름 — 로고 ${JSON.stringify(logo)} · 분류 ${JSON.stringify(cat)}`
        )
    }
    if (await page.locator("[data-slot=logo-mark]").count())
      failures.push("5-2 데모인데 일반 빌드 상자 로고")
  } else {
    const boxes = await page.evaluate(() =>
      ["header", "footer"].map(
        (s) =>
          document.querySelectorAll(`${s} [data-slot=logo-mark][data-mark=box]`)
            .length
      )
    )
    if (!boxes[0] || !boxes[1])
      failures.push(
        `5-2 로고가 상자가 아님(머리글 ${boxes[0]} · 바닥글 ${boxes[1]})`
      )
    if (
      await page.locator("[data-slot=logo-mark]:not([data-mark=box])").count()
    )
      failures.push("5-2 상자가 아닌 로고 마크")
    // 5-2 선 정리(components/presets/d-b3/shell.tsx BoxLogo 머리): 채운 도형 하나(획 없음 · evenodd) · 꼭짓점은 0.5 격자 · 빗금은 기울기 1/2이고
    //     한쪽 끝이 정수 격자점(가장자리가 격자점을 지나 계단이 고르다) · 그린 자리 · 크기 정수 px
    const line = await page
      .locator("header [data-slot=logo-mark][data-mark=box]")
      .first()
      .evaluate((svg) => {
        const path = svg.querySelector("path")
        const cs = getComputedStyle(path)
        const r = svg.getBoundingClientRect()
        return {
          d: path.getAttribute("d"),
          stroke: cs.stroke,
          rule: cs.fillRule,
          box: [r.x, r.y, r.width, r.height],
        }
      })
      .catch(() => null)
    if (!line) failures.push("5-2 머리글 상자 없음")
    else {
      const bad = latticeProblems(line.d)
      if (line.stroke !== "none") bad.push(`획 ${line.stroke}`)
      if (line.rule !== "evenodd") bad.push(`채움 규칙 ${line.rule}`)
      if (!line.box.every(Number.isInteger)) bad.push(`자리 ${line.box}`)
      if (bad.length)
        failures.push(
          `5-2 상자 선이 픽셀 격자에 맞지 않음 — ${bad.join(" · ")}`
        )
    }
  }

  // 1 좁은 폭(390)에서도 하이드레이션 앞뒤 띠 높이가 같다(두 줄로 꺾이는 폭)
  if (EXPECT === "on") {
    const narrow = await browser.newPage({
      viewport: { width: 390, height: 800 },
    })
    await narrow.goto(`${base}/login`, { waitUntil: "domcontentloaded" })
    const nb = narrow.locator("[data-slot=demo-bar]")
    const a = (await nb.count()) ? (await nb.boundingBox())?.height : null
    await narrow.waitForLoadState("load")
    await narrow.waitForTimeout(800)
    const z = (await nb.count()) ? (await nb.boundingBox())?.height : null
    await narrow.close()
    if (a == null || a !== z)
      failures.push(`1 390 띠 높이 하이드레이션 앞 ${a} · 뒤 ${z}`)
  }

  // 1-3 남은 분은 두 자리(2026-11-17 「04분 남음」으로 통일 — 어드민 띠와 같은 꼴): 브라우저 시계를 10:56:00에 두면
  //     넓은 폭 「04분 남음」 · 좁은 폭 「데모 · 04분 뒤 처음 모습으로」
  if (EXPECT === "on") {
    for (const [w, want] of [
      [1280, "04분 남음"],
      [360, "데모 · 04분 뒤 처음 모습으로"],
    ]) {
      const pg = await browser.newPage({ viewport: { width: w, height: 700 } })
      await pg.clock.install({ time: new Date("2026-11-17T10:56:00") })
      await pg.goto(`${base}/login`, { waitUntil: "load" })
      await pg.waitForTimeout(400)
      const text = (await pg.locator("[data-slot=demo-bar] p").innerText())
        .replace(/\s+/g, " ")
        .trim()
      await pg.close()
      if (!text.includes(want))
        failures.push(`1-3 ${w} 남은 4분 글 「${text}」(기대 「${want}」)`)
    }
  }

  // 1-2 띠 크기 = 어드민 데모 띠(2026-11-17 — 크기는 어드민 쪽 · 색은 웹 쪽 — 어드민 components/demo/demo-band.tsx · --demo-h):
  //     폭 320 · 360 · 768 · 1280에서 높이 36 · 36 · 32 · 32 · 글 12px/16px · 링크 단추 높이 24 · 한 줄(말줄임 없음) ·
  //     링크 보이는 글은 모든 폭 「관리자 화면 보기」뿐(2026-11-17 — 괄호 설명을 빼고 짧게)
  if (EXPECT === "on") {
    for (const [w, wantH] of [
      [320, 36],
      [360, 36],
      [768, 32],
      [1280, 32],
    ]) {
      const pg = await browser.newPage({ viewport: { width: w, height: 700 } })
      await pg.goto(`${base}/login`, { waitUntil: "load" })
      await pg.waitForTimeout(400)
      const m = await pg.locator("[data-slot=demo-bar]").evaluate((b) => {
        const p = getComputedStyle(b.querySelector("p"))
        const a = b.querySelector("[data-slot=demo-admin-link]")
        const t = b.querySelector("p")
        return {
          h: b.getBoundingClientRect().height,
          font: `${p.fontSize}/${p.lineHeight}`,
          link: a ? a.getBoundingClientRect().height : null,
          label: a ? a.innerText.trim() : null,
          cut: t.scrollWidth > t.clientWidth,
        }
      })
      await pg.close()
      if (
        process.env.DEMO_ADMIN_URL &&
        m.label !== ko.componentsSiteDemoBar.gwanrijaHwamyeon
      )
        failures.push(
          `1-2 ${w} 링크 보이는 글 「${m.label}」(기대 「관리자 화면 보기」뿐)`
        )
      if (
        m.h !== wantH ||
        m.font !== "12px/16px" ||
        (process.env.DEMO_ADMIN_URL && m.link !== 24) ||
        m.cut
      )
        failures.push(
          `1-2 ${w} 띠 크기 높이 ${m.h}(기대 ${wantH}) · 글 ${m.font}(기대 12px/16px) · 링크 ${m.link}(기대 24) · 말줄임 ${m.cut}`
        )
    }
  }

  // 1-1 관리자 화면 링크(빌드 값 NEXT_PUBLIC_DEMO_ADMIN_URL — 검사는 같은 값을 DEMO_ADMIN_URL로 받는다): 띠 오른쪽 · 주소 · 새 탭 · noopener noreferrer ·
  //     접근 이름 = 보이는 글 · 설명(aria-describedby) · title = 「새 탭에서 열립니다 …」(화면에 보이지 않음) · Tab 초점 링 · 360에서 띠 한 줄(높이 36) · 링크가 화면 안
  const link = page.locator("[data-slot=demo-bar] [data-slot=demo-admin-link]")
  const wantUrl = process.env.DEMO_ADMIN_URL ?? ""
  if (EXPECT === "on" && wantUrl) {
    const n = await link.count()
    const a = n
      ? await link.evaluate((el) => ({
          href: el.getAttribute("href"),
          target: el.getAttribute("target"),
          rel: el.getAttribute("rel") ?? "",
          visible: el.innerText.trim(),
          title: el.getAttribute("title") ?? "",
          desc:
            document.getElementById(el.getAttribute("aria-describedby") ?? "")
              ?.textContent ?? "",
        }))
      : null
    const name = n
      ? await page
          .getByRole("link", { name: /관리자 화면/ })
          .first()
          .evaluate((el) => el.textContent)
      : ""
    if (!a) failures.push("1-1 관리자 화면 링크 없음")
    else {
      if (a.href !== new URL(wantUrl).href)
        failures.push(`1-1 주소 ${a.href}(기대 ${wantUrl})`)
      if (
        a.target !== "_blank" ||
        !/noopener/.test(a.rel) ||
        !/noreferrer/.test(a.rel)
      )
        failures.push(`1-1 새 탭 속성 target ${a.target} · rel 「${a.rel}」`)
      const snap = await page.locator("[data-slot=demo-bar]").ariaSnapshot()
      const linkLine = snap.split("\n").find((l) => l.includes("link")) ?? ""
      if (!linkLine.includes(`link "${a.visible}"`))
        failures.push(
          `1-1 접근 이름 「${linkLine.trim()}」(보이는 글 「${a.visible}」과 같아야)`
        )
      const hint = ko.componentsSiteDemoBar.gwanrijaAnnae
      if (
        a.desc !== hint ||
        a.title !== hint ||
        !hint.includes("새 탭에서 열립니다")
      )
        failures.push(
          `1-1 설명 「${a.desc}」 · title 「${a.title}」(기대 「${hint}」)`
        )
      // 키보드 초점 링
      await link.focus()
      await page.keyboard.press("Shift+Tab")
      await page.keyboard.press("Tab")
      const ring = await link.evaluate((el) =>
        document.activeElement === el
          ? getComputedStyle(el).boxShadow
          : "초점 없음"
      )
      if (!ring || ring === "none" || ring === "초점 없음")
        failures.push(`1-1 초점 링 「${ring}」`)
      void name
    }
    // 360 — 한 줄 · 링크가 화면 안
    const small = await browser.newPage({
      viewport: { width: 360, height: 800 },
    })
    await small.goto(`${base}/`, { waitUntil: "load" })
    await small.waitForTimeout(600)
    const sb = small.locator("[data-slot=demo-bar]")
    const box = await sb.boundingBox()
    const lb = await sb.locator("[data-slot=demo-admin-link]").boundingBox()
    const lines = await sb
      .locator("p")
      .evaluate((p) =>
        Math.round(
          p.getBoundingClientRect().height /
            parseFloat(getComputedStyle(p).lineHeight)
        )
      )
    await small.screenshot({
      path: ".cache/demo-bar-360.png",
      clip: { x: 0, y: 0, width: 360, height: 60 },
    })
    await small.close()
    if (!box || box.height !== 36 || lines !== 1)
      failures.push(`1-1 360 띠 높이 ${box?.height} · 글 줄 ${lines}`)
    if (!lb || lb.x + lb.width > 360)
      failures.push(`1-1 360 링크가 화면 밖 ${JSON.stringify(lb)}`)
  } else if (await link.count())
    failures.push("데모가 아니거나 주소 값이 없는데 관리자 화면 링크")

  // 5-1 아이콘 — 데모면 분류 「골판지 박스」 아이콘(lucide BoxIcon — 2026-11-17 · public/demo — proxy.ts):
  //     파비콘 경로가 홈 분류 칸(data-category=box) 아이콘 경로와 같다(굵기만 2.5 — 16px에서 알아보게) · 아니면 「나」 그대로
  const icon = await (await page.request.get(`${base}/icon.svg`)).text()
  const apple = await page.request.get(`${base}/apple-icon.png`)
  const appleBytes = (await apple.body()).length
  const demoApple = await page.request.get(`${base}/demo/apple-icon.png`)
  const sameAsDemo =
    Buffer.compare(await apple.body(), await demoApple.body()) === 0
  if (EXPECT === "on") {
    const favD = [...icon.matchAll(/<path[^>]* d="([^"]+)"/g)]
      .map((m) => m[1])
      .join(" | ")
    if (!(await page.locator("[data-category=box] svg").count()))
      await page.goto(`${base}/`, { waitUntil: "load" })
    const catD = await page
      .locator("[data-category=box] svg")
      .first()
      .evaluate((el) =>
        [...el.querySelectorAll("path")]
          .map((p) => p.getAttribute("d"))
          .join(" | ")
      )
      .catch(() => "")
    if (icon.includes("<text") || !favD || !catD || favD !== catD)
      failures.push(
        `5-1 파비콘이 분류 「골판지 박스」 아이콘과 다른 그림 — 파비콘 「${favD.slice(0, 60)}」 · 분류 「${catD.slice(0, 60)}」`
      )
    if (apple.status() !== 200 || !sameAsDemo)
      failures.push(
        `5-1 홈 화면 아이콘 ${apple.status()} · 데모 그림 ${sameAsDemo} · ${appleBytes}바이트`
      )
  } else {
    if (!icon.includes(">나</text>"))
      failures.push("데모가 아닌데 파비콘이 「나」가 아님")
    if (apple.status() !== 200 || sameAsDemo)
      failures.push(
        `데모가 아닌데 홈 화면 아이콘이 데모 그림(${apple.status()})`
      )
  }

  // 2 noindex
  const res = await page.request.get(`${base}/login`)
  const html = await res.text()
  const meta = /<meta name="robots" content="noindex, nofollow"/.test(html)
  const robots = await page.request.get(`${base}/robots.txt`)
  const robotsText = robots.status() === 200 ? await robots.text() : ""
  const header = res.headers()["x-robots-tag"] ?? ""
  if (EXPECT === "on") {
    if (!meta) failures.push("2 메타 robots noindex 없음")
    if (robots.status() !== 200 || !/Disallow: \/\s*$/m.test(robotsText))
      failures.push(`2 robots.txt ${robots.status()} 「${robotsText}」`)
    if (!/noindex/.test(header)) failures.push(`2 X-Robots-Tag 「${header}」`)
  } else {
    if (meta) failures.push("데모가 아닌데 메타 robots noindex")
    if (robots.status() !== 404)
      failures.push(`데모가 아닌데 robots.txt ${robots.status()}`)
  }

  // 4 가입 안내
  await page.goto(`${base}/signup`, { waitUntil: "load" })
  const signup = page.locator("[data-slot=demo-signup]")
  if (EXPECT === "on") {
    const t = (await signup.count()) ? await signup.innerText() : ""
    if (!t.includes("215-81-12349")) failures.push(`4 가입 안내 「${t}」`)
  } else if (await signup.count()) failures.push("데모가 아닌데 가입 안내")

  // 3 로그인
  await page.goto(`${base}/login`, { waitUntil: "load" })
  const hint = page.locator("[data-slot=demo-login]")
  if (EXPECT === "on") {
    const id = (
      await hint
        .locator("[data-slot=demo-login-id]")
        .innerText()
        .catch(() => "")
    ).trim()
    const pw = (
      await hint
        .locator("[data-slot=demo-login-password]")
        .innerText()
        .catch(() => "")
    ).trim()
    if (id !== LOGIN || pw !== PASSWORD)
      failures.push(`3 체험 계정 「${id}」 · 「${pw}」`)
    await page.waitForTimeout(500)
    if (await hint.count())
      await hint.locator("[data-slot=demo-login-submit]").click()
    else
      await page.locator("form[data-form=login]").evaluate((f) => {
        f.email.value = "hanbit@example.com"
        f.password.value = "test1234"
        f.requestSubmit()
      })
    const left = await page
      .waitForURL((u) => u.pathname !== "/login", { timeout: 10000 })
      .then(() => true)
      .catch(() => false)
    if (!left) failures.push("3 「체험 계정으로 로그인」 뒤 로그인 화면에 남음")
    // 6 탈퇴 — 안내 · 보내면 DEMO_LOCKED
    await page.goto(`${base}/my/withdraw`, { waitUntil: "load" })
    const locked = page.locator("[data-slot=demo-locked]")
    if (
      !(await locked.count()) ||
      !(await locked.innerText()).includes(dx.demoeseoneunBakkulSu)
    )
      failures.push("6 탈퇴 화면에 데모 안내 없음")
    await page
      .locator("[data-slot=withdraw-start]:not([disabled])")
      .waitFor({ timeout: 8000 })
    await page.locator("input[name=password]").fill(PASSWORD)
    await page.locator("[data-slot=withdraw-start]").click()
    await page.locator("[data-slot=withdraw-confirm]").click()
    const result = page.locator("[data-slot=form-result]")
    await result.waitFor({ timeout: 8000 }).catch(() => {})
    const r = (await result.count())
      ? (await result.innerText()).replace(/\s+/g, " ")
      : ""
    if (!r.includes("데모에서는 이 기능을 이용할 수 없습니다"))
      failures.push(`6 탈퇴 보냄 결과 「${r}」`)
  } else if (await hint.count()) failures.push("데모가 아닌데 체험 계정 안내")
  await ctx.close()
} finally {
  await browser.close()
  server.stop()
}

if (failures.length) {
  console.error(
    `데모 모드 검사 실패(${EXPECT}) ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `데모 모드 검사 통과(${EXPECT})${notes.length ? ` — ${notes.join(" · ")}` : ""}`
)
