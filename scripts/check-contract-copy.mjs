// 계약 사본 일치(W4b부터 필수) — 이 레포의 계약 contract/openapi.yaml이 백엔드 레포의 원본과 바이트까지 같은가
//   W4b부터 계약 원본은 백엔드 레포(b2b-order-backend의 contract/openapi.yaml)다 — 이 레포는 사본만 쓴다
//   목 데이터(lib/mock/fixtures/data.json)는 거꾸로 이 레포가 원본이다 — 백엔드 시드 사본은 백엔드 pnpm check:copies가 본다
// 계약 초안 갈래(화면이 새 연산을 먼저 요구할 때): 사본에 초안을 쓰고 계약 밖 표시 파일 contract/draft.json을 둔다
//   { record, version, base: { version, sha256 } } — 표시가 있으면 사본은 원본과 달라도 된다. 단 원본이 표시의 출발점(sha256) 그대로이고 사본 버전이 표시 버전일 때만.
//   원본이 초안을 바이트 그대로 받으면 표시를 지우라고 실패한다 · 원본이 다른 쪽으로 바뀌었으면 실패
// 원본 레포는 BACKEND_ORIGIN(없으면 형제 레포 ../b2b-order-backend). 원본이 없는 기계(CI 등)면 건너뛰고 그렇다고 쓴다
// 사용: pnpm check:contract-copy (gate에 들어 있다 — check:lock 다음)
import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")
const origin =
  process.env.BACKEND_ORIGIN ?? path.join(root, "../b2b-order-backend")
const REL = "contract/openapi.yaml"
const DRAFT = path.join(root, "contract/draft.json")
const sha = (buf) => createHash("sha256").update(buf).digest("hex")
const versionOf = (buf) =>
  buf
    .toString("utf8")
    .match(/^info:\n(?:\s{2}.*\n)*?\s{2}version:\s*(\S+)/m)?.[1]

if (!existsSync(path.join(origin, REL))) {
  console.log(`계약 사본 검사 건너뜀 — 원본(백엔드 레포)이 없다: ${origin}`)
  process.exit(0)
}
const a = readFileSync(path.join(origin, REL))
const b = readFileSync(path.join(root, REL))
const draft = existsSync(DRAFT) ? JSON.parse(readFileSync(DRAFT, "utf8")) : null

if (a.equals(b)) {
  if (draft) {
    console.error(
      `원본이 계약 초안(${draft.record} · ${draft.version})을 받았다 — contract/draft.json을 지우고 변경 기록(CHANGELOG.md)에 적는다`
    )
    process.exit(1)
  }
  console.log(
    `계약 사본 일치 — ${REL} = 백엔드 원본(${versionOf(a)} · ${a.length}바이트 · sha256 ${sha(a).slice(0, 12)}…)`
  )
  process.exit(0)
}
if (draft) {
  const fromOk = sha(a) === draft.base?.sha256
  const verOk = versionOf(b) === draft.version
  if (fromOk && verOk) {
    console.log(
      `계약 사본 = 초안 ${draft.record}(${draft.version}) — 원본은 출발점 ${draft.base.version} 그대로 · 원본이 받으면 contract/draft.json을 지운다`
    )
    process.exit(0)
  }
  console.error(
    `계약 초안 표시가 맞지 않다 — ` +
      (!fromOk
        ? `원본이 출발점(${draft.base?.version})에서 바뀌었다(원본 ${versionOf(a)}) — 원본을 다시 받고 초안을 그 위에 다시 쓴다`
        : `사본 버전 ${versionOf(b)} ≠ 초안 표시 ${draft.version}`)
  )
  process.exit(1)
}
let i = 0
while (i < a.length && i < b.length && a[i] === b[i]) i++
const line = a.subarray(0, i).toString("utf8").split("\n").length
console.error(
  `계약 사본이 원본과 다르다 — 원본 ${a.length}바이트 · 사본 ${b.length}바이트 · ${line}째 줄부터 다름\n` +
    `  원본: ${path.join(origin, REL)}\n  사본: ${path.join(root, REL)}\n  → 원본을 다시 복사한다(사본을 손으로 고치지 않는다 — 새 연산의 초안이면 contract/draft.json)`
)
process.exit(1)
