// 견본 상품 사진 그리기 — lib/mock/fixtures/build.mjs의 IMAGE_SPECS(키 · 상품 · 순번 · 모양)마다 public/mock-images/p/<키>/{small,large}.jpg
//   그림은 이 파일이 SVG 도형으로 직접 그린다(외부 사진 · 저작물 없음) → Playwright 크로미움(이미 있는 개발 의존성)이 JPEG로 찍는다
//   크기는 계약 ProductImage — small 긴 변 400 · large 긴 변 1200(모양 square 1:1 · wide 3:2 · tall 2:3). 그림마다 품번 · 순번 표(순서를 눈으로 본다)
//   missing 키는 파일을 만들지 않는다(불러오기 실패 상태). 폴더를 비우고 다시 쓴다 — 지운 키의 파일이 남지 않게
//   바이트는 커밋한다(어드민 · 백엔드 시드가 사본으로 쓴다 — 크로미움 판이 바뀌면 바이트가 달라질 수 있으니 데이터를 바꿀 때만 다시 돌린다)
// 사용: pnpm fixtures:images(pnpm fixtures:build 뒤) → pnpm check:fixtures가 파일 · 크기 · 합계를 본다
import { mkdirSync, rmSync } from "node:fs"
import path from "node:path"

import { chromium } from "playwright"

import { IMAGE_SPECS, build } from "../lib/mock/fixtures/build.mjs"

const OUT = path.resolve(import.meta.dirname, "../public/mock-images/p")
const SIZE = { small: 400, large: 1200 }
const RATIO = { square: [1, 1], wide: [3, 2], tall: [2, 3] }
const QUALITY = 78

const products = new Map(build().products.map((p) => [p.id, p]))
// 바탕(순번마다) — 옅은 회색 · 베이지 · 하늘 · 민트 · 분홍 계열
const GROUNDS = ["#eef0f2", "#f3eee6", "#e8eff6", "#eaf3ee", "#f5ecee"]
// 상품마다 색(없으면 분류 기본)
const TINT = {
  "ml-0201": "#9aa1a8",
  "ml-0203": "#3f4349",
  "ml-0310": "#c79a63",
  "tp-0301": "#e9c46a",
  "tp-0299": "#e2c98f",
  "tp-0305": "#b98a55",
  "fm-0501": "#a9cfe3",
  "fm-0502": "#93bdd6",
}
const BASE = {
  box: "#c8955c",
  mailer: "#9aa1a8",
  tape: "#e9c46a",
  cushion: "#cfe3ef",
  film: "#a9cfe3",
}

const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16)
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) =>
    Math.max(0, Math.min(255, Math.round(v * k)))
  )
  return `rgb(${c.join(",")})`
}

function box(cx, cy, s, color) {
  const w = 120 * s
  const d = 60 * s
  const h = 130 * s
  const top = `${cx},${cy - h - 2 * d} ${cx + w},${cy - h - d} ${cx},${cy - h} ${cx - w},${cy - h - d}`
  const left = `${cx - w},${cy - h - d} ${cx},${cy - h} ${cx},${cy} ${cx - w},${cy - d}`
  const right = `${cx},${cy - h} ${cx + w},${cy - h - d} ${cx + w},${cy - d} ${cx},${cy}`
  return `<polygon points="${top}" fill="${shade(color, 1.12)}"/>
    <polygon points="${left}" fill="${color}"/>
    <polygon points="${right}" fill="${shade(color, 0.82)}"/>
    <line x1="${cx - w / 2}" y1="${cy - h - 1.5 * d}" x2="${cx + w / 2}" y2="${cy - h - 0.5 * d}" stroke="${shade(color, 0.7)}" stroke-width="${16 * s}" stroke-opacity="0.55"/>`
}

function mailer(cx, cy, s, color) {
  const w = 110 * s
  const h = 150 * s
  return `<rect x="${cx - w}" y="${cy - 2 * h}" width="${2 * w}" height="${2 * h}" rx="${10 * s}" fill="${color}"/>
    <polygon points="${cx - w},${cy - 2 * h} ${cx + w},${cy - 2 * h} ${cx},${cy - 2 * h + 90 * s}" fill="${shade(color, 0.86)}"/>
    <rect x="${cx - w}" y="${cy - 2 * h + 24 * s}" width="${2 * w}" height="${10 * s}" fill="#ffffff" fill-opacity="0.45"/>`
}

function tape(cx, cy, s, color) {
  const r = 110 * s
  const y = cy - r
  return `<rect x="${cx}" y="${y + r - 18 * s}" width="${150 * s}" height="${18 * s}" fill="${color}" fill-opacity="0.8"/>
    <circle cx="${cx}" cy="${y}" r="${r}" fill="${color}"/>
    <circle cx="${cx}" cy="${y}" r="${r * 0.62}" fill="${shade(color, 0.9)}"/>
    <circle cx="${cx}" cy="${y}" r="${r * 0.5}" fill="#d9d4ca"/>
    <circle cx="${cx}" cy="${y}" r="${r * 0.42}" fill="#f6f4ef"/>`
}

function roll(cx, cy, s, color, dots) {
  const w = 170 * s
  const r = 70 * s
  const y = cy - r
  const pattern = dots
    ? `<pattern id="b${Math.round(cx)}${Math.round(cy)}" width="${18 * s}" height="${18 * s}" patternUnits="userSpaceOnUse"><circle cx="${9 * s}" cy="${9 * s}" r="${6 * s}" fill="#ffffff" fill-opacity="0.7"/></pattern>`
    : ""
  const fill = dots ? `url(#b${Math.round(cx)}${Math.round(cy)})` : "none"
  return `<defs>${pattern}</defs>
    <rect x="${cx - w}" y="${y - r}" width="${2 * w}" height="${2 * r}" fill="${color}"/>
    <rect x="${cx - w}" y="${y - r}" width="${2 * w}" height="${2 * r}" fill="${fill}"/>
    <rect x="${cx - w}" y="${y - r * 0.6}" width="${2 * w}" height="${r * 0.35}" fill="#ffffff" fill-opacity="0.35"/>
    <ellipse cx="${cx + w}" cy="${y}" rx="${r * 0.42}" ry="${r}" fill="${shade(color, 0.88)}"/>
    <ellipse cx="${cx + w}" cy="${y}" rx="${r * 0.14}" ry="${r * 0.32}" fill="#8a7a62"/>`
}

const DRAW = {
  box: (cx, cy, s, c) => box(cx, cy, s, c),
  mailer: (cx, cy, s, c) => mailer(cx, cy, s, c),
  tape: (cx, cy, s, c) => tape(cx, cy, s, c),
  cushion: (cx, cy, s, c) => roll(cx, cy, s, c, true),
  film: (cx, cy, s, c) => roll(cx, cy, s, c, false),
}

/** 한 장 — 논리 크기(긴 변 600)의 SVG. 순번마다 바탕 · 개수(1 · 2 · 3)가 달라 작은 그림 줄에서 구별된다 */
function svg(spec) {
  const p = products.get(spec.productId)
  const [rw, rh] = RATIO[spec.shape]
  const W = (600 * rw) / Math.max(rw, rh)
  const H = (600 * rh) / Math.max(rw, rh)
  const color = TINT[p.id] ?? BASE[p.categoryId] ?? "#b8b8b8"
  const draw = DRAW[p.categoryId] ?? DRAW.box
  const n = ((spec.index - 1) % 3) + 1
  const s = Math.min(W, H) / 600 / (n === 1 ? 0.9 : n === 2 ? 1.15 : 1.35)
  const floor = H * 0.8
  const xs =
    n === 1
      ? [W / 2]
      : n === 2
        ? [W * 0.36, W * 0.64]
        : [W * 0.25, W * 0.5, W * 0.75]
  const objects = xs
    .map(
      (x, i) =>
        `<ellipse cx="${x}" cy="${floor + 6}" rx="${130 * s}" ry="${18 * s}" fill="#000" fill-opacity="0.08"/>` +
        draw(x, floor - (n === 3 && i === 1 ? 12 * s : 0), s, color)
    )
    .join("")
  const label = `${p.sku} · 사진 ${spec.index}/${spec.count}`
  const fs = Math.round(Math.min(W, H) * 0.05)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <rect width="${W}" height="${H}" fill="${GROUNDS[(spec.index - 1) % GROUNDS.length]}"/>
    ${objects}
    <rect x="${fs * 0.8}" y="${H - fs * 2.6}" width="${label.length * fs * 0.62}" height="${fs * 1.8}" rx="${fs * 0.4}" fill="#ffffff" fill-opacity="0.85"/>
    <text x="${fs * 1.2}" y="${H - fs * 1.33}" font-family="Apple SD Gothic Neo, Noto Sans KR, sans-serif" font-size="${fs}" fill="#33363b">${label}</text>
  </svg>`
}

rmSync(OUT, { recursive: true, force: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  let files = 0
  for (const spec of IMAGE_SPECS) {
    if (spec.missing) continue
    const dir = path.join(OUT, spec.key)
    mkdirSync(dir, { recursive: true })
    const [rw, rh] = RATIO[spec.shape]
    for (const [name, long] of Object.entries(SIZE)) {
      const width = Math.round((long * rw) / Math.max(rw, rh))
      const height = Math.round((long * rh) / Math.max(rw, rh))
      await page.setViewportSize({ width, height })
      await page.setContent(
        `<!doctype html><html><body style="margin:0;width:${width}px;height:${height}px;overflow:hidden">${svg(spec)}</body></html>`
      )
      await page.screenshot({
        path: path.join(dir, `${name}.jpg`),
        type: "jpeg",
        quality: QUALITY,
      })
      files++
    }
  }
  console.log(
    `견본 사진 → ${path.relative(process.cwd(), OUT)} — 키 ${IMAGE_SPECS.filter((x) => !x.missing).length} · 파일 ${files} · 파일 없는 키 ${IMAGE_SPECS.filter((x) => x.missing).length}`
  )
} finally {
  await browser.close()
}
