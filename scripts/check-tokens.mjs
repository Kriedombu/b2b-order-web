// 토큰 검사 — 테마 토큰 쌍의 대비를 실제 브라우저 색으로 잰다 + @theme 이름공간 충돌을 막는다 (backlog 7 · B18 · B43)
// axe는 화면에 그려진 글자만 잰다 — 이 검사는 아직 쓰이지 않은 조합(입력칸 경계 · 고른 칸 · 옅은 글자)까지 토큰에서 막는다
// 프리셋마다 잰다(backlog 30 · B39): 대장(lib/presets/registry.json)의 id마다 첫 화면의 셸 감싸개(data-preset)를 그 id로 바꿔
// app/presets.css의 :root:has([data-preset="<id>"]) 블록을 건 채로 같은 쌍을 잰다. 블록이 없는 프리셋은 기본값(:root)으로 잰다
// 두 모드(backlog 38 · D55-③): 프리셋마다 라이트 · 다크로 같은 쌍을 잰다 — <html data-theme class>를 바꿔 :root[data-theme="dark"] 블록을 건다.
//   다크 블록 빠짐도 막는다: 층 밖 라이트 블록(app/globals.css :root · app/presets.css :root:has(…))이 정한 색 토큰을 다크 블록이 모두 다시 정해야
//   한다 — 라이트 블록은 모드를 가리지 않고 걸려, 빠진 색은 라이트 값이 다크에 남는다(대비는 우연히 통과할 수 있다)
// 자리표시 색(backlog 59): 씨앗 묶음마다 색 번호(components/kit/placeholder-tone.ts)가 여섯 색에 고르게 나뉘는지 — 브라우저 없이 계산
// 사용: pnpm build 뒤 `pnpm check:tokens`
import { existsSync, readFileSync } from "node:fs"
import { chromium } from "playwright"

import { placeholderTone } from "../components/kit/placeholder-tone.ts"
import { presets } from "./lib/paths.mjs"
import { startServer } from "./lib/server.mjs"

const failures = []

// 0. 자리표시 색 고르게 — 묶음마다 씨앗 48개: 여섯 색이 모두 나오고, 한 색이 고른 몫의 두 배(48 / 3 = 16개)를 넘지 않는다.
//    묶음은 서로 닮은 씨앗 — 13자리 체크 숫자 꼴(EAN-13 · 앞 12자리 + 체크 숫자 — 숫자 합이 늘 짝수라 글자 코드 짝홀이 같다) ·
//    「항목 n」 · it-NN. FNV-1a만 쓰면 첫 묶음이 2 · 4 · 6 세 색에만 몰린다(실측 — 마지막 비트가 글자 코드 짝홀의 합)
const SEEDS = 48
const checkDigit = (body) => {
  const sum = [...body].reduce((a, d, i) => a + Number(d) * (i % 2 ? 3 : 1), 0)
  return body + ((10 - (sum % 10)) % 10)
}
const SEED_SETS = [
  [
    "13자리 체크 숫자 꼴",
    (i) => checkDigit(`9791199999${String(i).padStart(2, "0")}`),
  ],
  ["「항목 n」", (i) => `항목 ${i}`],
  ["it-NN", (i) => `it-${String(i).padStart(2, "0")}`],
]
for (const [name, seed] of SEED_SETS) {
  const counts = [0, 0, 0, 0, 0, 0]
  for (let i = 1; i <= SEEDS; i++) counts[placeholderTone(seed(i)) - 1]++
  const cap = SEEDS / 3
  if (counts.some((c) => c === 0) || Math.max(...counts) > cap)
    failures.push(
      `자리표시 색 — ${name} 씨앗 ${SEEDS}개(예: ${seed(1)})가 고르지 않다: 색 1~6 = ${counts.join(" · ")}(여섯 색 모두 · 한 색 ${cap}개 이하여야)`
    )
}

// 1. @theme 이름공간 충돌 — 레이아웃 변수는 :root에(@theme의 --container-*는 Tailwind 크기 이름이 되어 w-max를 덮는다)
for (const file of ["app/globals.css", "app/presets.css"].filter(existsSync)) {
  const css = readFileSync(file, "utf8")
  for (const block of css.matchAll(/@theme[^{]*\{([^}]*)\}/g))
    for (const m of block[1].matchAll(/(--container-[\w-]+)\s*:/g))
      failures.push(
        `${file} @theme 안의 ${m[1]} — Tailwind 크기 이름(w-* · max-w-*)과 겹친다. :root로 옮긴다`
      )
}

// 1b. 다크 블록 빠짐 — [파일, 라이트 블록 선택자, 다크 블록 선택자]. 색 토큰 = 값에 색(#… · oklch() · rgb() · hsl())이 있는 것(var()만인 값은 따라 바뀐다)
const COLOR = /#[0-9a-f]{3,8}\b|oklch\(|rgba?\(|hsla?\(/i
const cssBlocks = (file) =>
  [
    ...readFileSync(file, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ].map((m) => ({ sel: m[1].trim().replace(/\s+/g, " "), body: m[2] }))
const decls = (body) =>
  [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2]])
const MODE_PAIRS = []
if (existsSync("app/globals.css"))
  MODE_PAIRS.push([
    "app/globals.css",
    ':root, .light, [data-theme="light"]',
    ':root[data-theme="dark"]',
  ])
if (existsSync("app/presets.css"))
  for (const b of cssBlocks("app/presets.css")) {
    const id = b.sel.match(/^:root:has\(\[data-preset="([\w-]+)"\]\)$/)?.[1]
    if (id)
      MODE_PAIRS.push([
        "app/presets.css",
        b.sel,
        `:root[data-theme="dark"]:has([data-preset="${id}"])`,
      ])
  }
for (const [file, lightSel, darkSel] of MODE_PAIRS) {
  const all = cssBlocks(file)
  const light = all.find((b) => b.sel === lightSel)
  const dark = all.find((b) => b.sel === darkSel)
  if (!light) continue
  if (!dark) {
    failures.push(
      `${file}: 다크 블록 ${darkSel}이 없다 — ${lightSel}의 색이 다크에 그대로 남는다`
    )
    continue
  }
  const has = new Set(decls(dark.body).map(([k]) => k))
  const missing = decls(light.body)
    .filter(([k, v]) => COLOR.test(v) && !has.has(k))
    .map(([k]) => k)
  if (missing.length)
    failures.push(
      `${file} ${darkSel}: 라이트 블록의 색 ${missing.length}개를 다시 정하지 않았다 — ${missing.join(" · ")}(같은 값이면 같은 값을 적는다)`
    )
}

// 2. 대비 — [이름, 글자 토큰, 바탕 토큰, 기준]. 바탕이 반투명이면 --background 위에 겹친 색으로 잰다
const PAIRS = [
  ["본문 글자", "--foreground", "--background", 4.5],
  ["보조 글자", "--muted", "--background", 4.5],
  ["보조 글자 · 회색 칸", "--muted", "--surface-secondary", 4.5],
  ["링크", "--link", "--background", 4.5],
  ["강조 단추 글자", "--accent-foreground", "--accent", 4.5],
  // 올렸을 때 — 채움 단추 · 고른 토글 · 쪽 번호(components/kit/page-links.tsx)가 같은 칸을 쓴다
  ["강조 단추 글자 · 올렸을 때", "--accent-foreground", "--accent-hover", 4.5],
  // 채움 단추(.button--primary — app/globals.css) — 다크는 강조색과 따로 짙은 칸 + 밝은 글자
  ["채움 단추 글자", "--action-foreground", "--action", 4.5],
  ["채움 단추 글자 · 올렸을 때", "--action-foreground", "--action-hover", 4.5],
  ["위험 단추 글자", "--danger-foreground", "--danger", 4.5],
  ["옅은 강조 글자", "--accent-soft-foreground", "--accent-soft", 4.5],
  ["옅은 성공 글자", "--success-soft-foreground", "--success-soft", 4.5],
  ["옅은 주의 글자", "--warning-soft-foreground", "--warning-soft", 4.5],
  ["옅은 위험 글자", "--danger-soft-foreground", "--danger-soft", 4.5],
  ["입력칸 경계", "--field-border", "--background", 3],
  ["고른 토글 칸", "--accent", "--background", 3],
  // 강조색을 글자로도 쓴다(로고 · 서랍의 지금 있는 곳 · 아이콘 단추) — 다크에서 강조를 밝혀야 하는 까닭(backlog 38)
  ["강조색 글자", "--accent", "--background", 4.5],
  ["강조색 글자 · 띄운 칸", "--accent", "--overlay", 4.5],
  ["링크 · 띄운 칸", "--link", "--overlay", 4.5],
  ["초점 고리", "--focus", "--background", 3],
  ["위험색 글자", "--danger", "--background", 4.5],
  ["본문 글자 · 카드", "--foreground", "--surface", 4.5],
  ["보조 글자 · 카드", "--muted", "--surface", 4.5],
  ["링크 · 카드", "--link", "--surface", 4.5],
  ["회색 칸 글자", "--foreground", "--default", 4.5],
  ["회색 칩 글자", "--default-foreground", "--default", 4.5],
  // 프리셋 변형의 토큰(backlog 31 · B38 · components/presets) — 짙은 첫 화면 칸 · 옅은 칸 · 옅은 띠 · 그림 위 배지
  ["첫 화면 칸 글자", "--hero-foreground", "--hero", 4.5],
  ["첫 화면 칸 보조 글자", "--hero-muted", "--hero", 4.5],
  ["첫 화면 칸 딱지", "--hero-tag-foreground", "--hero-tag", 4.5],
  ["옅은 칸 글자", "--foreground", "--panel", 4.5],
  ["옅은 칸 보조 글자", "--muted", "--panel", 4.5],
  ["옅은 칸 링크", "--link", "--panel", 4.5],
  ["옅은 띠 글자", "--foreground", "--band", 4.5],
  ["옅은 띠 보조 글자", "--muted", "--band", 4.5],
  ["그림 위 배지", "--badge-foreground", "--badge", 4.5],
  // 자리표시 그림(backlog 15 · B9) — 장식이라 aria-hidden이지만 얹은 글자는 읽히게
  ...[1, 2, 3, 4, 5, 6].map((n) => [
    `자리표시 글자 ${n}`,
    "--placeholder-fg",
    `--placeholder-${n}`,
    4.5,
  ]),
  // 표지의 보조 글자는 흰색 85%(opacity-85 — components/kit/placeholder.tsx) — 그 색으로 잰다(다크에서 axe가 잡은 자리)
  ...[1, 2, 3, 4, 5, 6].map((n) => [
    `자리표시 보조 글자 ${n}`,
    "color-mix(in srgb, var(--placeholder-fg) 85%, transparent)",
    `--placeholder-${n}`,
    4.5,
  ]),
]
// 범위 — 대장의 프리셋마다 [이름, id]. 대장이 없으면 첫 화면 그대로 한 번
// + app/presets.css에 블록은 있는데 대장에 없는 id(시안 블록 등 — 대장에 오르기 전에도 잰다)
const listed = new Set(presets().map((p) => p.id))
const unlisted =
  !process.env.PRESETS && existsSync("app/presets.css")
    ? cssBlocks("app/presets.css")
        .map(
          (b) => b.sel.match(/^:root:has\(\[data-preset="([\w-]+)"\]\)$/)?.[1]
        )
        .filter((id) => id && !listed.has(id))
    : []
const SCOPES = presets().length
  ? [
      ...presets().map((p) => [`${p.id}(${p.name})`, p.id]),
      ...unlisted.map((id) => [`${id}(대장 밖 블록)`, id]),
    ]
  : [["바탕", null]]

// 모드 — <html>의 data-theme · class(app/layout.tsx의 머리 스크립트가 고치는 것과 같다)
const MODES = ["light", "dark"]

const server = await startServer("TOKENS_PORT")
try {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await page.goto(server.base + "/")
  for (const [scopeName, id] of SCOPES)
    for (const mode of MODES) {
      const results = await page.evaluate(
        ({ pairs, id, mode }) => {
          const html = document.documentElement
          html.setAttribute("data-theme", mode)
          html.classList.remove("light", "dark")
          html.classList.add(mode)
          // 셸 감싸개를 이 프리셋으로 — :root:has([data-preset="<id>"]) 블록이 <html>에 걸린다
          const shell = document.querySelector("[data-preset]")
          if (id !== null) {
            if (!shell) return null
            shell.setAttribute("data-preset", id)
          }
          const host = document.body
          const probe = document.createElement("span")
          host.appendChild(probe)
          const canvas = document.createElement("canvas")
          canvas.width = canvas.height = 1
          const ctx = canvas.getContext("2d", { willReadFrequently: true })
          const resolve = (token, under) => {
            probe.style.color = token.startsWith("--") ? `var(${token})` : token
            const color = getComputedStyle(probe).color
            ctx.clearRect(0, 0, 1, 1)
            ctx.fillStyle = under ?? "#fff"
            ctx.fillRect(0, 0, 1, 1)
            ctx.fillStyle = color
            ctx.fillRect(0, 0, 1, 1)
            const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
            return `rgb(${r},${g},${b})`
          }
          const lum = (rgb) => {
            const [r, g, b] = rgb
              .match(/\d+/g)
              .map(Number)
              .map((v) => {
                v /= 255
                return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
              })
            return 0.2126 * r + 0.7152 * g + 0.0722 * b
          }
          const out = pairs.map(([name, fg, bg, min]) => {
            const base = resolve("--background")
            const back = resolve(bg, base)
            const fore = resolve(fg, back)
            const [a, b] = [lum(fore), lum(back)].sort((x, y) => y - x)
            return { name, ratio: (a + 0.05) / (b + 0.05), min }
          })
          probe.remove()
          return out
        },
        { pairs: PAIRS, id, mode }
      )
      if (!results) {
        failures.push(
          `${scopeName}: 첫 화면에 셸 감싸개([data-preset])가 없다 — 셸을 PresetShell로 그리는가`
        )
        continue
      }
      for (const r of results)
        if (r.ratio < r.min)
          failures.push(
            `${scopeName} · ${mode === "dark" ? "다크" : "라이트"} · ${r.name}: ${r.ratio.toFixed(2)}:1 < ${r.min}:1`
          )
    }
  await browser.close()
} finally {
  server.stop()
}

if (failures.length) {
  console.error(
    `토큰 검사 실패 ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `토큰 검사 통과 — 대비 ${PAIRS.length}쌍 × 프리셋 ${SCOPES.length}(${SCOPES.map(([, id]) => id ?? "바탕").join(" · ")}) × 모드 ${MODES.length}(라이트 · 다크) · 다크 블록 ${MODE_PAIRS.length}벌이 라이트 색을 모두 다시 정함 · @theme 이름공간 · 자리표시 색 고르게(씨앗 ${SEED_SETS.length}묶음 × ${SEEDS})`
)
