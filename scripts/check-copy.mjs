// 문구 검사(6차 고침 ② — 2026-11-14 화면 글 한곳 · 합니다체)
// 1. 해요체 0 — app · components · lib의 문자열 · 템플릿 · JSX 글(주석 뺌)에 「~요」로 끝나는 말이 없다(합니다체 — 「~했습니다」 · 「~해 주십시오」 · 「~할 수 있습니다」)
//    「요」로 끝나는 이름씨(필요 · 중요 · 주요 …)는 NOUN 예외. 목 데이터(lib/mock/fixtures — 공지 · FAQ 본문 같은 데이터 글)는 보지 않는다(백엔드 시드 사본 — 데이터 몫)
// 2. 화면 글은 lib/copy/ko.ts 한곳 — app · components의 문자열 · 템플릿 · JSX 글에 한국어가 없다
//    예외: 조사 고르기 josa(…, "을/를")의 조사 칸 · 개발자 칸(app/api · components/review — 일반 빌드에서 꺼짐)
//    거절 글(lib/api/messages.ts — 백엔드 바이트 사본) · 사이트 값(lib/site.ts — 규칙 6) · 연결 끊김 글(lib/api/client.ts)은 lib라 2를 보지 않는다(1은 본다)
// 사용: `pnpm check:copy`(빌드 없이)
import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import ts from "typescript"

const root = path.resolve(import.meta.dirname, "..")
const NOUN = new Set(["필요", "중요", "주요", "수요", "개요", "불필요"])
const HAEYO = /([가-힣]+요)(?![가-힣])/g
const HANGUL = /[가-힣]/
const DEV = [/^app\/api\//, /^app\/\(review\)\//, /^components\/review\//]
const SKIP = [/^lib\/mock\/fixtures\//]

const files = []
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = path.join(d, n)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(ts|tsx)$/.test(n) && !n.endsWith(".d.ts")) files.push(p)
  }
}
for (const d of ["app", "components", "lib"]) walk(path.join(root, d))

const haeyo = []
const loose = []
for (const f of files) {
  const rel = path.relative(root, f)
  if (SKIP.some((re) => re.test(rel))) continue
  const src = ts.createSourceFile(
    f,
    readFileSync(f, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  )
  const ui = /^(app|components)\//.test(rel) && !DEV.some((re) => re.test(rel))
  const at = (n) =>
    `${rel}:${src.getLineAndCharacterOfPosition(n.getStart()).line + 1}`
  const visit = (n) => {
    let t = null
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))
      t = n.text
    else if (
      ts.isTemplateHead(n) ||
      ts.isTemplateMiddle(n) ||
      ts.isTemplateTail(n)
    )
      t = n.text
    else if (ts.isJsxText(n)) t = n.text
    if (t && HANGUL.test(t)) {
      const words = [...t.matchAll(HAEYO)]
        .map((m) => m[1])
        .filter((w) => !NOUN.has(w))
      if (words.length)
        haeyo.push(
          `${at(n)} 「${words.join(" · ")}」 — ${t.trim().slice(0, 50)}`
        )
      const p = n.parent
      const josaArg =
        ts.isStringLiteral(n) &&
        ts.isCallExpression(p) &&
        ts.isIdentifier(p.expression) &&
        p.expression.text === "josa" &&
        p.arguments.indexOf(n) > 0
      if (ui && !josaArg) loose.push(`${at(n)} — ${t.trim().slice(0, 50)}`)
    }
    ts.forEachChild(n, visit)
  }
  visit(src)
}

const fail = [
  ...haeyo.map((x) => `해요체 ${x}`),
  ...loose.map((x) => `문구 파일 밖 화면 글 ${x}(lib/copy/ko.ts로)`),
]
if (fail.length) {
  console.error(`문구 검사 실패 ${fail.length}건`)
  for (const x of fail) console.error(`- ${x}`)
  process.exit(1)
}
console.log(
  `문구 검사 통과 — 파일 ${files.length} · 해요체 0 · 화면 글은 lib/copy/ko.ts 한곳(app · components에 한국어 글 0 — josa 조사 · 개발자 칸 뺌)`
)
