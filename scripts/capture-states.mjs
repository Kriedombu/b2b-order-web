// 상태 캡처 + 연기 시험 (backlog 32 · B8) — 프리셋마다 화면 × 폭 × 상태 × 사용자를 찍는다
// 사용: pnpm build:review 뒤 `pnpm capture` → CAPTURE_OUT(기본 .captures/ — git 무시)/<프리셋>/<이름>-<폭>-<모드>.jpg
//   모드(backlog 38 · D55-③)는 light · dark — 브라우저의 기기 설정(colorScheme)으로 연다(머리 스크립트가 저장값이 없으면 그것을 따른다)
//   PRESETS=d-l1,d-l3 로 프리셋을, MODES=dark 로 모드를 좁힌다 · ONLY=detail 이면 이름에 그 글자가 든 장만
//   찍기 전에 지난 실행의 장(<묶음>/*.jpg — 이 스크립트가 쓰는 것만)을 지우고, 끝에 폴더의 장 수 = 찍은 장 수를 본다(backlog 53).
//   PRESETS면 그 프리셋 묶음만 · MODES면 그 모드의 장(-<모드>.jpg)만 지우고 센다 · ONLY면 지우지도 세지도 않는다(나머지 장은 지난 실행 것)
// - 대상은 함수(targets) — 프리셋의 견본 화면 넷(대장 lib/presets/registry.json → scripts/lib/paths.mjs)에서 만든다
//   상태는 ?state=(검토 모드), 사용자는 시험 로그인(scripts/lib/login.mjs — 사용자를 정하지 않은 장은 flow.user, "guest"는 손님) — 견본 사용자는 scripts/paths/sample.json의 flow
// - 대화 상자 · 서랍(확인 창 · 메뉴 · 거르기)은 화면 한 장(보이는 화면만) — 전체 페이지로 찍으면 포털이 맨 위에 떠 아래가 비어 보인다
// - 찍기 전마다 목을 처음 상태로(POST /api/review/reset) — 앞 장의 명령이 다음 장에 남지 않게
// - 견본 화면이 없으면(이 레포처럼 견본을 지웠으면) 레이아웃 경로(scripts/paths)를 360 · 1280으로 찍는다
// 연기 시험: 장마다 응답 200대 · 브라우저 오류 없음 · (누르는 장은) 대화 상자가 열림 · 찍기 성공. 하나라도 실패면 exit 1
// 서버는 scripts/lib/server.mjs가 빈 포트에 띄우고 끈다
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs"
import path from "node:path"
import { chromium } from "playwright"

import { logIn, userFor } from "./lib/login.mjs"
import { layoutPaths, presetSamples } from "./lib/paths.mjs"
import { startServer } from "./lib/server.mjs"
import { ko } from "../lib/copy/ko.ts"

const OUT = process.env.CAPTURE_OUT ?? ".captures"
const ONLY = process.env.ONLY
const MODES = (process.env.MODES ?? "light,dark").split(",").filter(Boolean)
const SAMPLE = "scripts/paths/site.json" // 게이트 계정(flow.user)
const FLOW = existsSync(SAMPLE)
  ? JSON.parse(readFileSync(SAMPLE, "utf8")).flow
  : undefined

/** 프리셋 견본 하나(s = { id, template, home, list, detail, me })의 장 목록 */
export function targets(s) {
  const t = []
  const add = (name, p, widths, extra = {}) =>
    t.push({ name, path: p, widths, ...extra })
  // 화면 넷 — 폭마다
  add("home", s.home, [360, 1280])
  add("home-menu", s.home, [360], {
    click: ko.componentsSiteNav.menyuYeolgi,
    dialog: true,
  })
  add("list", s.list, [360, 768, 1280])
  add("detail", s.detail, [360, 1280])
  add("me", s.me, [360, 1280])
  // 프리셋 견본만 — 첫 화면 상태 · 거르기(템플릿 견본 /sample은 거르기가 없다)
  if (!s.template) {
    add("home-loading", `${s.home}?state=loading`, [1280])
    add("home-aux-error", `${s.home}?state=aux-error`, [1280])
    add("list-filtered", `${s.list}?location=loc-b&available=true`, [1280])
    add("list-filters", `${s.list}?state=filters`, [360], { dialog: true })
    add("list-page-2", `${s.list}?page=2`, [1280])
  }
  // 목록 · 상세 · 내 것 상태
  add("list-empty", `${s.list}?state=empty`, [360])
  add("list-error", `${s.list}?state=error`, [1280])
  add("detail-confirm", `${s.detail}?state=confirm`, [1280], { dialog: true })
  add("detail-success-warning", `${s.detail}?state=success-warning`, [1280])
  add("detail-reject-limit", `${s.detail}?state=reject-limit`, [360])
  add("detail-network-error", `${s.detail}?state=network-error`, [1280])
  add("me-cancel-confirm", `${s.me}?state=cancel-confirm`, [1280], {
    dialog: true,
  })
  add("me-cancel-success", `${s.me}?state=cancel-success`, [360])
  add("me-cancel-fail", `${s.me}?state=cancel-fail`, [1280])
  add("me-empty", `${s.me}?state=empty`, [1280])
  // 사용자마다 — 모두 막힘(한도) · 플러스 · 로그인 안 함
  if (FLOW) {
    add("detail-blocked", s.detail, [1280], { user: FLOW.fullUser })
    add("detail-plus", s.detail, [1280], { user: FLOW.plusUser })
    add("me-plus", s.me, [1280], { user: FLOW.plusUser })
  }
  add("detail-guest", s.detail, [360], { user: "guest" })
  add("me-guest", s.me, [360], { user: "guest" })
  return t
}

/** 견본이 없을 때(이 레포) — 레이아웃 경로를 360 · 1280으로. 계정은 레이아웃 검사와 같은 userFor(site.json flow.users · flow.guest — 손님은 "guest").
 *  (1.10.0 전에는 계정을 넘기지 않아 로그인 · 가입 · 승인 대기 · 반려 · 정지 장이 모두 게이트 계정으로 찍혔다) */
function pageTargets() {
  return layoutPaths().map((p) => ({
    name: p.replace(/[^\w가-힣-]+/g, "_").replace(/^_|_$/g, "") || "home",
    path: p,
    widths: [360, 1280],
    user: userFor(p) ?? "guest",
  }))
}

const samples = presetSamples()
if (process.env.PRESETS && !samples.length) {
  console.error(
    `PRESETS=${process.env.PRESETS}에 맞는 견본이 없다 — 대장(lib/presets/registry.json)의 id인가`
  )
  process.exit(2)
}
const groups = samples.length
  ? samples.map((s) => [s.id, targets(s)])
  : [["pages", pageTargets()]]

/** 폴더에 있는 장 — <묶음>/*.jpg만(CAPTURE_OUT이 다른 폴더여도 그 밖은 보지 않는다). only면 그 묶음만 · modes면 그 모드의 장만 */
function shotFiles(out, only, modes) {
  if (!existsSync(out)) return []
  return readdirSync(out, { withFileTypes: true })
    .filter((d) => d.isDirectory() && (!only || only.includes(d.name)))
    .flatMap((d) =>
      readdirSync(path.join(out, d.name))
        .filter(
          (f) =>
            f.endsWith(".jpg") &&
            (!modes || modes.some((m) => f.endsWith(`-${m}.jpg`)))
        )
        .map((f) => path.join(out, d.name, f))
    )
}

const failures = []
let count = 0
// 지난 실행의 장이 남으면 사람이 지금 화면에 없는 상태를 본다 — 대상에서 빠진 장 · 없어진 프리셋 묶음까지
const scope = process.env.PRESETS ? groups.map(([g]) => g) : undefined
const modeScope = process.env.MODES ? MODES : undefined
const cleared = ONLY ? [] : shotFiles(OUT, scope, modeScope)
for (const f of cleared) rmSync(f)
const server = await startServer("CAPTURE_PORT")
const BASE = server.base
const reset = () =>
  fetch(`${BASE}/api/review/reset`, { method: "POST" })
    .then((r) => r.status)
    .catch(() => 0)

try {
  // 찍기 전 리셋 · 상태 스위치는 검토 빌드에서만 — 일반 빌드면 상태 장이 기본 화면과 같아진다
  if (samples.length && (await reset()) !== 204)
    throw new Error("목 리셋이 204가 아니다 — 검토 빌드(pnpm build:review)인가")
  const browser = await chromium.launch()
  try {
    for (const [group, list] of groups) {
      const dir = path.join(OUT, group)
      mkdirSync(dir, { recursive: true })
      let shot = 0
      for (const t of list.filter((x) => !ONLY || x.name.includes(ONLY))) {
        for (const width of t.widths)
          for (const mode of MODES) {
            const at = `${group}/${t.name}-${width}-${mode}`
            if (samples.length) await reset()
            const ctx = await browser.newContext({
              viewport: { width, height: width < 768 ? 800 : 900 },
              locale: "ko-KR",
              colorScheme: mode,
            })
            const page = await ctx.newPage()
            const errors = []
            page.on("pageerror", (e) => errors.push(e.message.split("\n")[0]))
            try {
              if (!(await logIn(ctx, BASE, t.user ?? FLOW?.user)))
                throw new Error("시험 로그인이 404 — 검토 빌드인가")
              const res = await page.goto(BASE + t.path, { waitUntil: "load" })
              if (!res || res.status() >= 400)
                throw new Error(`응답 ${res?.status() ?? "없음"}`)
              await page.evaluate(() => document.fonts.ready)
              if (t.click)
                await page
                  .getByRole("button", { name: t.click })
                  .filter({ visible: true })
                  .first()
                  .click()
              // 처음부터 여는 창(?state=confirm · filters)은 하이드레이션 뒤에 열린다
              if (t.dialog)
                await page
                  .locator("[role=dialog],[role=alertdialog]")
                  .first()
                  .waitFor({ timeout: 8000 })
              await page.waitForTimeout(t.dialog ? 700 : 500)
              if (errors.length) throw new Error(`브라우저 오류 — ${errors[0]}`)
              // 모드가 기기 설정을 따랐는가 — 아니면 다크 장이 라이트를 찍는다
              const theme = await page.evaluate(() =>
                document.documentElement.getAttribute("data-theme")
              )
              if (theme !== mode)
                throw new Error(
                  `모드가 기기 설정(${mode})을 따르지 않았다 — <html data-theme="${theme}">`
                )
              await page.screenshot({
                path: path.join(dir, `${t.name}-${width}-${mode}.jpg`),
                fullPage: !t.dialog,
                type: "jpeg",
                quality: 80,
              })
              count++
              shot++
            } catch (e) {
              failures.push(`${at}: ${e.message.split("\n")[0]}`)
            } finally {
              await ctx.close()
            }
          }
      }
      console.log(`✓ ${group} — ${shot}장`)
    }
  } finally {
    await browser.close()
  }
  if (samples.length) await reset()
} catch (e) {
  failures.push(`실행 오류: ${e.message.split("\n")[0]}`)
} finally {
  server.stop()
}

if (!ONLY) {
  const onDisk = shotFiles(OUT, scope, modeScope).length
  if (onDisk !== count)
    failures.push(
      `폴더의 장 ${onDisk} ≠ 찍은 장 ${count} — 지난 실행의 장이 남았다(${OUT})`
    )
}
if (failures.length) {
  console.error(
    `캡처 연기 시험 실패 ${failures.length}건 (찍은 장 ${count})\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `캡처 연기 시험 통과 — ${count}장 → ${OUT} (${groups.map(([g, l]) => `${g} ${l.length}`).join(" · ")} 대상 × 모드 ${MODES.join(" · ")}${ONLY ? "" : ` · 지난 장 ${cleared.length} 지움 · 폴더 = 찍은 장`})`
)
