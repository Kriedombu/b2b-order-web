// robots.txt — 데모 빌드(lib/demo.ts)만 모두 막는다(검색에 잡히지 않게 — 메타 robots · X-Robots-Tag와 함께). 데모가 아니면 전처럼 없음(404 — 납품판 그대로)
import { DEMO } from "@/lib/demo"

export function GET() {
  if (!DEMO) return new Response(null, { status: 404 })
  return new Response("User-agent: *\nDisallow: /\n", {
    headers: { "content-type": "text/plain; charset=utf-8" },
  })
}
