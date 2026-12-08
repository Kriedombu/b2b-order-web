// 계약 연산 목록 — contract/openapi.yaml의 paths 아래 「  /경로:」 → 「    get: · post:」(한 줄 꼴 { post: { … } }도) · x-planned(자리만) 표시 ·
// 어드민 레포 몫(경로 /admin/* — 어드민 계약 변경 CC-01~37을 합친 v0.7부터 실제 연산 · 목은 어드민 레포이 갖는다) 표시
// 주소 대조(정적 — scripts/check-routes.mjs · 실행 — scripts/check-flow.mjs 끝)가 같이 쓴다
import { readFileSync } from "node:fs"

export function contractOps(file = "contract/openapi.yaml") {
  const ops = []
  let at = null
  let inPaths = false
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (line === "paths:") inPaths = true
    else if (/^\S/.test(line)) inPaths = false
    if (!inPaths) continue
    const p = line.match(/^ {2}(\/[^:]*):\s*(\{.*)?$/)
    if (p) {
      at = p[1]
      if (p[2]) {
        const m = p[2].match(/^\{\s*(get|post|put|delete|patch):/)
        if (m)
          ops.push({
            method: m[1].toUpperCase(),
            path: at,
            planned: /x-planned:\s*true/.test(p[2]),
          })
        at = null
      }
      continue
    }
    const m = line.match(/^ {4}(get|post|put|delete|patch):\s*$/)
    if (m && at)
      ops.push({ method: m[1].toUpperCase(), path: at, planned: false })
    if (at && /^ {6}x-planned:\s*true/.test(line))
      ops[ops.length - 1].planned = true
  }
  return ops.map((o) => ({
    ...o,
    admin: o.path.startsWith("/admin/"),
    /** 이 레포이 목 Route Handler로 갖추는 연산 — 자리만(x-planned) · 어드민 레포 몫은 뺀다 */
    mine: !o.planned && !o.path.startsWith("/admin/"),
    key: `${o.method} /api${o.path}`,
    re: new RegExp("^/api" + o.path.replace(/\{[^}]+\}/g, "[^/]+") + "$"),
  }))
}
