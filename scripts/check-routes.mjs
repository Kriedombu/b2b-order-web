// 주소 대조(정적) — 목 Route Handler 파일 ↔ 계약 연산, 양방향
//   1. 계약의 연산(자리만 x-planned · 어드민 레포 몫 /admin/* 빼고)마다 app/api/<경로>/route.ts가 있고 그 메서드(GET · POST)를 내보낸다
//   2. app/api의 Route Handler마다 계약에 그 경로 · 메서드가 있다(계약 밖 검토 도구는 아래 OUTSIDE에 이유와 함께)
// 실행 쪽(게이트가 보낸 요청 ↔ 계약)은 check:flow 끝에 있다. 사용: `pnpm check:routes`(빌드 없이)
import { readFileSync, readdirSync, statSync } from "node:fs"
import path from "node:path"

import { contractOps } from "./lib/contract-ops.mjs"

/** 계약 밖이지만 두는 Route Handler — 이유와 함께(늘리면 이유를 적는다) */
const OUTSIDE = {
  "POST /api/review/page-size":
    "쪽 크기 상한 — 서버가 요청보다 작은 쪽 크기로 답하는 모양을 재는 검토 도구(backlog 51 · 일반 빌드 404)",
}

const failures = []

const ops = contractOps()
const live = ops.filter((o) => o.mine)
const key = (method, p) => `${method} /api${p}`

// ── Route Handler 파일 — app/api/**/route.ts의 경로 · 내보낸 메서드 ──
function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const full = path.join(dir, f)
    return statSync(full).isDirectory() ? walk(full) : [full]
  })
}
const handlers = new Map() // "METHOD /api/경로({x} 꼴)" → 파일
for (const file of walk("app/api").filter((f) => f.endsWith("route.ts"))) {
  const route =
    "/" +
    path
      .dirname(file)
      .split(path.sep)
      .slice(1)
      .join("/")
      .replace(/\[([^\]]+)\]/g, "{$1}")
  const src = readFileSync(file, "utf8")
  for (const m of src.matchAll(
    /export\s+(?:async\s+)?function\s+(GET|POST|PUT|DELETE|PATCH)\b/g
  ))
    handlers.set(`${m[1]} ${route}`, file)
}

// 경로 매개변수 이름은 달라도 된다({id} · {productId}) — 자리로 맞춘다
const shape = (k) => k.replace(/\{[^}]+\}/g, "{}")
const handlerShapes = new Map([...handlers.keys()].map((k) => [shape(k), k]))
const contractShapes = new Set(live.map((o) => shape(key(o.method, o.path))))

for (const o of live) {
  const k = key(o.method, o.path)
  if (!handlerShapes.has(shape(k)))
    failures.push(`계약 연산에 Route Handler가 없다 — ${k}`)
}
for (const [k, file] of handlers) {
  if (contractShapes.has(shape(k))) continue
  if (OUTSIDE[k]) continue
  failures.push(
    `계약에 없는 Route Handler — ${k}(${file}) · 계약에 더하거나 OUTSIDE에 이유를 적는다`
  )
}

if (failures.length) {
  console.error(
    `주소 대조(정적) 실패 ${failures.length}건\n- ${failures.join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `주소 대조(정적) 통과 — 계약 연산 ${live.length}개(자리만 ${ops.filter((o) => o.planned).length}개 · 어드민 레포 몫 ${ops.filter((o) => o.admin && !o.planned).length}개 뺌) ↔ Route Handler ${handlers.size}개 · 계약 밖 ${Object.keys(OUTSIDE).length}개(이유 있음)`
)
