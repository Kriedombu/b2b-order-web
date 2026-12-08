// 잔재 검사 — 납품물에 견본 · 옛 UI · 자리표시의 흔적이 남지 않게 한다
//   안 쓰는 의존성 · 옛 UI(shadcn · Base UI) 흔적 · 무시 파일 끝 줄바꿈 · 부품 안쪽 칸을 바깥에서 덮는 선택자 ·
//   알림은 notify로만 · 글 링크는 TextLink로만 · lib/site.ts의 preset이 프리셋 대장(lib/presets/registry.json)에 있는지 ·
//   남는 코드(components · lib/presets · 셸 레이아웃)가 견본 전용 경로를 부르지 않는지 ·
//   자리표시 값 · 견본(/kit)을 가리키는 메뉴 · 자리표시 첫 화면 · 견본 전용 파일 · create-next-app 기본 파비콘 ·
//   problem type의 자리 주소(example.com/problems/)
// 사용: pnpm check:residue (gate에 들어 있다)
import { createHash } from "node:crypto"
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import path from "node:path"

import { TEMPLATE_ONLY } from "./lib/template-only.mjs"

const pkg = JSON.parse(readFileSync("package.json", "utf8"))
const failures = []

const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((n) => {
        const p = path.join(dir, n)
        return statSync(p).isDirectory() ? walk(p) : [p]
      })
    : []
const code = ["app", "components", "lib", "hooks", "scripts"]
  .flatMap(walk)
  .filter((f) => /\.(tsx?|mjs|css)$/.test(f))
const read = (f) => readFileSync(f, "utf8")

// 1. 안 쓰는 의존성 — 코드에서 import하지 않는 패키지(피어 · 도구 · CSS로만 쓰는 것은 예외)
const PEERS = new Set([
  "@internationalized/date",
  "@react-aria/ssr",
  "@react-aria/utils",
  "react-aria",
  "react-aria-components",
  "react-dom",
])
const all = code.map(read).join("\n") + read("package.json")
for (const dep of Object.keys(pkg.dependencies ?? {})) {
  if (PEERS.has(dep)) continue
  const used =
    all.includes(`"${dep}"`) ||
    all.includes(`"${dep}/`) ||
    all.includes(`'${dep}'`) ||
    all.includes(`@import "${dep}`)
  if (!used) failures.push(`안 쓰는 의존성: ${dep}`)
}

// 2. 옛 UI 흔적 — 코드 · 설정에서
const OLD = [
  /shadcn/i,
  /@base-ui\//,
  /class-variance-authority/,
  /\bcva\b/,
  /components\/ui\//,
  /theme-provider/,
  /next-themes/,
  /tw-animate-css/,
]
for (const f of [...code, ".prettierrc", "eslint.config.mjs", "package.json"]) {
  if (!existsSync(f) || f.endsWith("check-residue.mjs")) continue
  const text = read(f)
  for (const re of OLD)
    if (re.test(text)) failures.push(`옛 UI 흔적 ${re} — ${f}`)
}
if (existsSync("components.json"))
  failures.push("옛 UI 설정 파일: components.json")

// 3. 무시 파일 끝 줄바꿈 — 없으면 덧붙인 줄이 마지막 줄과 붙어 둘 다 무효(backlog 4)
for (const f of [".prettierignore", ".gitignore"])
  if (existsSync(f) && !read(f).endsWith("\n"))
    failures.push(`${f} 끝에 줄바꿈이 없다`)

// 4. 부품 안쪽 칸을 바깥에서 덮는 선택자 — 「[&_[data-slot=…]]:…」 · 같은 뜻의 「**:data-[slot=…]:…」 (backlog 28 · B42)
//    부품은 안쪽 칸마다 classNames 자리를 연다(components/kit/slots.ts). 바깥에서 덮으면 부품 구조가 바뀔 때 소리 없이 깨진다
//    app · components에서 세어 0이 아니면 실패
const SLOT_OVERRIDE = /\[&_\[data-slot|\*\*:data-\[slot/g
for (const f of ["app", "components"]
  .flatMap(walk)
  .filter((f) => /\.(tsx?|mjs|css)$/.test(f))) {
  const n = read(f).match(SLOT_OVERRIDE)?.length ?? 0
  if (n)
    failures.push(
      `부품 안쪽 칸을 바깥에서 덮는 선택자 ${n}회 — ${f} (부품의 classNames 자리를 쓴다)`
    )
}

// 4-1. 알림은 notify로만(3차 검토 5 · 2026-11-09) — HeroUI toast를 직접 불러 띄우면 남은 시간 막대가 없고 옛 멈춤(누르면 안 사라짐)이 돌아온다.
//      @heroui/react에서 toast를 가져오는 파일은 components/kit/notify.ts(띄우기) · components/kit/toaster.tsx(닫기)만
const TOAST_OK = new Set([
  "components/kit/notify.ts",
  "components/kit/toaster.tsx",
])
const TOAST_IMPORT =
  /import\s*\{[^}]*\btoast\b[^}]*\}\s*from\s*["']@heroui\/react["']/
for (const f of ["app", "components", "lib"]
  .flatMap(walk)
  .filter((f) => /\.(tsx?|mjs)$/.test(f) && !TOAST_OK.has(f)))
  if (TOAST_IMPORT.test(read(f)))
    failures.push(
      `알림을 HeroUI toast로 직접 띄운다 — ${f} (components/kit/notify.ts의 notify로)`
    )

// 4-2. 글 링크는 TextLink로만(6차 결과 #3 · 2026-11-15) — 화면마다 text-link 조합을 따로 쓰면 글 크기 · 굵기 · 밑줄이 다시 갈라진다(약 20가지였다).
//      「text-link」 낱말(색 토큰 클래스)을 쓰는 파일은 components/kit/text-link.tsx(TextLink · textLinkClass · textLinkColor) · toast-link.tsx(알림 링크 — 따로 둔 꼴)만.
//      hover:text-link 같은 변형 접두는 세지 않는다(글 링크가 아닌 메뉴 · 바로가기 색)
const TEXT_LINK_OK = new Set([
  "components/kit/text-link.tsx",
  "components/kit/toast-link.tsx",
])
const TEXT_LINK = /(?<![\w:/-])text-link(?![\w-])/
for (const f of ["app", "components", "lib"]
  .flatMap(walk)
  .filter((f) => /\.(tsx?|mjs)$/.test(f) && !TEXT_LINK_OK.has(f))) {
  const lines = read(f).split("\n")
  lines.forEach((line, i) => {
    if (TEXT_LINK.test(line) && !/^\s*(\/\/|\*)/.test(line))
      failures.push(
        `글 링크 클래스 text-link를 TextLink 밖에서 쓴다 — ${f}:${i + 1} (components/kit/text-link.tsx의 TextLink · textLinkClass · textLinkColor로)`
      )
  })
}

// 5. 프리셋 — lib/site.ts의 preset이 대장에 있나(없으면 셸이 그려지지 않는다)
const REGISTRY = "lib/presets/registry.json"
const presetId = existsSync("lib/site.ts")
  ? read("lib/site.ts").match(/^\s*preset:\s*["'`]([^"'`]+)["'`]/m)?.[1]
  : undefined
if (!existsSync(REGISTRY)) failures.push(`프리셋 대장이 없다 — ${REGISTRY}`)
else if (!presetId) failures.push("lib/site.ts에 preset 값이 없다")
else if (!JSON.parse(read(REGISTRY)).presets.some((p) => p.id === presetId))
  failures.push(
    `lib/site.ts의 preset「${presetId}」이 대장(${REGISTRY})에 없다`
  )

// 6. 견본 전용 경로 — 남는 코드(components · lib/presets · 셸 레이아웃)가 견본 전용 모듈을 부르지 않는다.
//    대장(lib/presets/registry.json) · lib/presets/index.ts · 변형 컴포넌트(components/presets)는 남는다
const KEEP = [
  ...walk("components"),
  ...walk("lib/presets").filter((f) => !f.startsWith("lib/presets/samples")),
  "app/layout.tsx",
  "app/not-found.tsx",
  "app/(site)/layout.tsx",
].filter((f) => existsSync(f) && /\.(tsx?|mjs)$/.test(f))
const ONLY_IMPORT =
  /from\s+["']@\/(lib\/sample|lib\/presets\/samples|app\/\(presets\)|app\/\(site\)\/\(sample\))[/"']/
for (const f of KEEP) {
  const m = read(f).match(ONLY_IMPORT)
  if (m)
    failures.push(
      `남는 코드가 견본 전용(@/${m[1]})을 부른다 — ${f} (모델 · 값은 쓰는 쪽이 넘긴다)`
    )
}

// 7. 자리표시 · 견본 · 기본 파일이 남았나
{
  const site = existsSync("lib/site.ts") ? read("lib/site.ts") : ""
  if (/사이트 이름|파생 레포에서 교체|회사명/.test(site))
    failures.push("자리표시 사이트 값이 남았다 — lib/site.ts")
  if (/["'`]\/kit(\/|\?|["'`])/.test(site))
    failures.push("부품 견본(/kit)을 가리키는 메뉴가 남았다 — lib/site.ts")
  const home = "app/(site)/page.tsx"
  if (existsSync(home) && /자리표시/.test(read(home)))
    failures.push(`자리표시 첫 화면이 남았다 — ${home}`)
  for (const f of TEMPLATE_ONLY)
    if (existsSync(f)) failures.push(`견본 전용 파일이 남았다 — ${f}`)
  // create-next-app 기본 파비콘(app/favicon.ico — 25,931바이트 · sha256 아래) — 제 아이콘(app/icon.* · apple-icon.*)을 쓴다
  const NEXT_FAVICON =
    "2b8ad2d33455a8f736fc3a8ebf8f0bdea8848ad4c0db48a2833bd0f9cd775932"
  if (
    existsSync("app/favicon.ico") &&
    createHash("sha256")
      .update(readFileSync("app/favicon.ico"))
      .digest("hex") === NEXT_FAVICON
  )
    failures.push(
      "create-next-app 기본 파비콘이 남았다 — app/favicon.ico(지우고 제 아이콘을 app/icon.* · apple-icon.*로)"
    )
  // problem type URI의 자리 주소 — 실제 문서 주소로 둔다(RFC 9457 §3.1.1 · lib/mock/http.ts의 PROBLEM_BASE)
  for (const f of code) {
    if (f.endsWith("check-residue.mjs")) continue
    if (/example\.com\/problems\//.test(read(f)))
      failures.push(
        `problem type의 자리 주소(example.com/problems/)가 남았다 — ${f} (실제 문서 주소로)`
      )
  }
}

if (failures.length) {
  console.error(
    `잔재 검사 실패 ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log("잔재 검사 통과")
