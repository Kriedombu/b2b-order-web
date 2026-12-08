// node가 앱 파일(.ts)을 바로 불러 함수째로 잴 때 쓰는 해석 고리(module.register) — 앱 빌드(Next)의 해석을 흉내 낸다
// - 「@/…」 → 레포 뿌리(tsconfig paths `@/*` → `./*`) · 확장자 없는 경로는 .ts → .tsx → /index.ts 차례로
// - 「next/server」처럼 확장자 없는 next 하위 경로 → .js(next 꾸러미에 exports 표가 없어 node ESM은 확장자를 요구한다 — 묶개는 채운다)
// - 「server-only」 → 빈 모듈(Next 서버 묶음에서는 react-server 조건으로 빈 파일 — 검사 프로세스는 서버 쪽이라 같은 뜻)
// 쓰는 곳: scripts/check-proxy.mjs 3(proxy.ts 넘김 응답 머리글 — next start는 content-encoding을 스스로 걸러 겉으로는 안 드러난다)
import { existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const root = path.resolve(fileURLToPath(new URL("../..", import.meta.url)))

export async function resolve(specifier, context, next) {
  if (specifier === "server-only")
    return { url: "data:text/javascript,export {}", shortCircuit: true }
  if (/^next\/[\w/-]+$/.test(specifier)) return next(`${specifier}.js`, context)
  if (specifier.startsWith("@/")) {
    const base = path.join(root, specifier.slice(2))
    for (const f of [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      path.join(base, "index.ts"),
    ])
      if (existsSync(f) && !f.endsWith(path.sep) && path.extname(f))
        return { url: pathToFileURL(f).href, shortCircuit: true }
  }
  return next(specifier, context)
}
