// 엿보기 백엔드 — 받은 요청(메서드 · 날것 경로)만 적고 모두 404로 답하는 가짜 백엔드(W6 재검토 WR-01)
// Proxy(proxy.ts)가 「넘기지 않았다」를 응답 코드가 아니라 닿은 요청으로 잰다 — 진짜 백엔드도 `%` 경로 · 없는 경로에 404를 내므로
// 응답만 보면 Proxy가 넘겨도 초록이 된다(백엔드 체크포인트 10의 겹막이). 이 서버에 Next를 짝지으면(API_BACKEND_URL) 넘긴 것은 모두 여기 적힌다
import http from "node:http"

import { startServer } from "./server.mjs"

export async function startSpy() {
  const hits = []
  const server = http.createServer((req, res) => {
    hits.push(`${req.method} ${req.url}`)
    res.writeHead(404, { "content-type": "text/plain" }).end("spy 404")
  })
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  const { port } = server.address()
  return {
    base: `http://127.0.0.1:${port}`,
    hits,
    stop: () => server.close(),
  }
}

/** 엿보기 백엔드에 짝지은 Next(지금 빌드 — next start)를 띄워 요청마다 백엔드에 닿았는지 — [{ method, path, want(닿아야 하나), status, reached }]
 *  짝은 이 함수 안에서만(API_BACKEND_URL을 잠깐 바꿔 띄우고 되돌린다) — 부르는 검사의 본 서버 짝(목 · 진짜 백엔드)은 그대로 */
export async function forwardedBy(cases) {
  const spy = await startSpy()
  const saved = process.env.API_BACKEND_URL
  process.env.API_BACKEND_URL = spy.base
  let next
  try {
    next = await startServer("SPY_NEXT_PORT")
  } finally {
    if (saved === undefined) delete process.env.API_BACKEND_URL
    else process.env.API_BACKEND_URL = saved
  }
  const out = []
  try {
    for (const c of cases) {
      const before = spy.hits.length
      const r = await fetch(next.base + c.path, {
        method: c.method,
        headers: { "content-type": "application/json" },
        body: c.method === "GET" ? undefined : "{}",
      })
      await r.arrayBuffer()
      out.push({ ...c, status: r.status, reached: spy.hits.length > before })
    }
  } finally {
    next.stop()
    spy.stop()
  }
  return out
}
