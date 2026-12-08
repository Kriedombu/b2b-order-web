// 같은 출처 연결 검사(proxy.ts — W8 개선 목록 D18 · D26/R14) — 가짜 백엔드(이 프로세스의 작은 HTTP 서버)를 API_BACKEND_URL로 주고 일반 빌드를 띄워 잰다
//   1. D18 — 넘긴 응답의 머리글에 백엔드 주소가 드러나지 않는다(x-middleware-rewrite 없음 · 어떤 머리글 값에도 백엔드 호스트:포트 없음) ·
//      보안 머리글(CSP)이 넘긴 응답에도 붙는다 · 백엔드 응답 그대로(상태 · 본문 · Set-Cookie 둘 · gzip 본문 풀림) · 요청 그대로(방법 · 질의 · 본문 11MB ·
//      Cookie · Idempotency-Key · x-forwarded-proto · 공유 비밀 — 브라우저가 보낸 같은 이름 머리글은 바뀜)
//   2. D26/R14 — 퍼센트 인코딩이 든 경로: 한글 id(`%EC%95%88`)는 백엔드로 간다 · 풀면 어드민 · 시험 약속 · `..` · `/`(%2F) · 이중 인코딩 · 제어 문자가
//      되는 경로는 백엔드에 닿지 않는다(목 파일 라우트로 — 404)
//   3. 압축 머리글 — proxy()를 함수째로 불러 백엔드 gzip · br 답을 넘긴 Response에 content-encoding · content-length가 없고 본문이 풀린 JSON인지.
//      1의 gzip 줄은 next start 경유라 Next가 그 두 머리글을 걸러 다시 붙여(거르는 줄을 빼도 초록 — 실측 2026-11-17) Vercel 결함을 못 잡는다
// 사용: pnpm build 뒤 `pnpm check:proxy`(일반 빌드 — 시험 약속은 넘기지 않는 쪽). 원시 경로는 node:http로 보낸다(fetch는 %2e%2e를 ..로 접는다)
import { createHash, randomBytes } from "node:crypto"
import { once } from "node:events"
import { createServer, request } from "node:http"
import { register } from "node:module"
import { brotliCompressSync, gunzipSync, gzipSync } from "node:zlib"

import { startServer } from "./lib/server.mjs"

const failures = []
const fail = (m) => failures.push(m)

// 가짜 백엔드 — 받은 요청을 적고, 경로마다 정한 답을 준다
const seen = []
const backend = createServer((req, res) => {
  const chunks = []
  req.on("data", (c) => chunks.push(c))
  req.on("end", () => {
    const body = Buffer.concat(chunks)
    seen.push({
      method: req.method,
      url: req.url,
      headers: req.headers,
      size: body.length,
      sha: createHash("sha256").update(body).digest("hex"),
    })
    // 압축 답(gzip · br) — 길이(content-length)도 압축된 길이로 싣는다(3이 content-length가 남는지도 본다)
    const packed = req.url.startsWith("/api/br")
      ? [
          "br",
          brotliCompressSync(
            JSON.stringify({ br: true, pad: "가".repeat(2000) })
          ),
        ]
      : req.url.startsWith("/api/gz")
        ? [
            "gzip",
            gzipSync(JSON.stringify({ gz: true, pad: "가".repeat(2000) })),
          ]
        : null
    if (packed) {
      res
        .writeHead(200, {
          "content-type": "application/json",
          "content-encoding": packed[0],
          "content-length": String(packed[1].length),
        })
        .end(packed[1])
      return
    }
    res.setHeader("set-cookie", ["a=1; Path=/; HttpOnly", "b=2; Path=/"])
    res
      .writeHead(req.url.startsWith("/api/missing") ? 404 : 200, {
        "content-type": "application/json",
        "x-backend-mark": "1",
      })
      .end(JSON.stringify({ backend: true, url: req.url }))
  })
})
backend.listen(0, "127.0.0.1")
await once(backend, "listening")
const hostPort = `127.0.0.1:${backend.address().port}`
const SECRET = randomBytes(24).toString("hex")
// startServer는 이 프로세스의 env를 물려준다 — 다른 값(with-backend의 실제 백엔드)이 있어도 가짜로 덮는다
process.env.API_BACKEND_URL = `http://${hostPort}`
process.env.INTERNAL_SECRET = SECRET

/** 원시 경로 그대로 보낸다 — 응답 { status, headers(raw 짝) , body } */
function raw(base, path, { method = "GET", headers = {}, body } = {}) {
  const u = new URL(base)
  return new Promise((resolve, reject) => {
    const req = request(
      { host: u.hostname, port: u.port, method, path, headers },
      (res) => {
        const chunks = []
        res.on("data", (c) => chunks.push(c))
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            rawHeaders: res.rawHeaders,
            headers: res.headers,
            buf: Buffer.concat(chunks),
            body: Buffer.concat(chunks).toString("utf8"),
          })
        )
      }
    )
    req.on("error", reject)
    if (body) req.end(body)
    else req.end()
  })
}

/** 머리글 이름 · 값 어디에도 백엔드 주소가 없어야 한다 */
function noLeak(label, res) {
  if ("x-middleware-rewrite" in res.headers)
    fail(
      `${label}: x-middleware-rewrite 「${res.headers["x-middleware-rewrite"]}」 — 백엔드 주소가 브라우저에 보인다(D18)`
    )
  for (let i = 0; i < res.rawHeaders.length; i += 2) {
    const [k, v] = [res.rawHeaders[i], res.rawHeaders[i + 1]]
    if (k.includes(hostPort) || v.includes(hostPort))
      fail(
        `${label}: 머리글 ${k}: ${v} — 백엔드 주소 ${hostPort}가 보인다(D18)`
      )
  }
  if (!res.headers["content-security-policy"])
    fail(`${label}: Content-Security-Policy 없음 — 넘긴 응답에도 보안 머리글`)
}

const reached = (path) => seen.filter((s) => s.url.split("?")[0] === path)

let forwardedCount = 0
let blockedCount = 0
const server = await startServer("PROXY_PORT", { readyPath: "/icon.svg" })
try {
  // 1. D18 + 그대로 넘김
  {
    const res = await raw(server.base, "/api/products?q=%EC%95%88&page=2", {
      headers: {
        cookie: "session=s1",
        "x-forwarded-proto": "https",
        "x-internal-secret": "from-browser",
        "user-agent": "check-proxy",
      },
    })
    noLeak("GET /api/products", res)
    if (res.status !== 200 || !res.body.includes('"backend":true'))
      fail(
        `GET /api/products: ${res.status} ${res.body.slice(0, 120)} — 백엔드 답이 아니다`
      )
    const cookies = res.rawHeaders.filter(
      (_, i) => i % 2 === 0 && res.rawHeaders[i].toLowerCase() === "set-cookie"
    ).length
    if (cookies !== 2)
      fail(`GET /api/products: Set-Cookie ${cookies}개(기대 2)`)
    if (res.headers["x-backend-mark"] !== "1")
      fail(
        "GET /api/products: 백엔드 응답 머리글(x-backend-mark)이 오지 않았다"
      )
    const got = reached("/api/products").at(-1)
    if (!got) fail("GET /api/products: 백엔드에 닿지 않았다")
    else {
      if (got.url !== "/api/products?q=%EC%95%88&page=2")
        fail(`GET /api/products: 백엔드가 받은 주소 ${got.url}(질의가 바뀜)`)
      if (got.headers.cookie !== "session=s1")
        fail(`GET /api/products: Cookie ${got.headers.cookie}`)
      if (got.headers["x-internal-secret"] !== SECRET)
        fail(
          `GET /api/products: 공유 비밀이 ${got.headers["x-internal-secret"] === "from-browser" ? "브라우저 값 그대로" : "없음"}(기대 서버 값)`
        )
      if (!String(got.headers["x-forwarded-proto"] ?? "").startsWith("https"))
        fail(
          `GET /api/products: x-forwarded-proto ${got.headers["x-forwarded-proto"]}(기대 https — 백엔드 Secure 쿠키 판단)`
        )
      // 옛 rewrite(Next httpxy — changeOrigin)가 실어 보내던 것: Host는 백엔드 · x-forwarded-host · x-forwarded-for(백엔드 로그 · 쿠키 판단)
      if (got.headers.host !== hostPort)
        fail(`GET /api/products: Host ${got.headers.host}(기대 ${hostPort})`)
      for (const k of ["x-forwarded-host", "x-forwarded-for"])
        if (!got.headers[k]) fail(`GET /api/products: ${k} 없음`)
      if (got.headers["user-agent"] !== "check-proxy")
        fail(`GET /api/products: user-agent ${got.headers["user-agent"]}`)
    }
    forwardedCount++
  }
  {
    const res = await raw(server.base, "/api/missing/x")
    noLeak("GET /api/missing/x", res)
    if (res.status !== 404 || !res.body.includes('"backend":true'))
      fail(`GET /api/missing/x: ${res.status} — 백엔드 404가 그대로 와야`)
    forwardedCount++
  }
  {
    const res = await raw(server.base, "/api/gz", {
      headers: { "accept-encoding": "gzip" },
    })
    noLeak("GET /api/gz", res)
    let body = res.body
    if (res.headers["content-encoding"] === "gzip")
      body = gunzipSync(res.buf).toString()
    try {
      if (JSON.parse(body).gz !== true) throw new Error("gz 아님")
    } catch (e) {
      fail(
        `GET /api/gz: 본문이 풀리지 않았다(content-encoding ${res.headers["content-encoding"] ?? "없음"} · ${e.message})`
      )
    }
    forwardedCount++
  }
  {
    // 계약의 파일 상한(10MB)보다 조금 큰 올림도 끝까지 간다(next.config proxyClientMaxBodySize 20mb)
    const big = randomBytes(11 * 1024 * 1024)
    const res = await raw(server.base, "/api/uploads", {
      method: "POST",
      headers: {
        "content-type": "application/octet-stream",
        "content-length": String(big.length),
        "idempotency-key": "k-1",
      },
      body: big,
    })
    noLeak("POST /api/uploads", res)
    const got = reached("/api/uploads").at(-1)
    const sha = createHash("sha256").update(big).digest("hex")
    if (!got || got.method !== "POST" || got.sha !== sha)
      fail(
        `POST /api/uploads: 본문이 그대로 가지 않았다(${got ? `${got.method} ${got.size}바이트` : "닿지 않음"} · 기대 ${big.length}바이트)`
      )
    else if (got.headers["idempotency-key"] !== "k-1")
      fail(
        `POST /api/uploads: Idempotency-Key ${got.headers["idempotency-key"]}`
      )
    if (res.status !== 200)
      fail(`POST /api/uploads: ${res.status}(기대 백엔드 200)`)
    forwardedCount++
  }

  // 2. D26/R14 — 한글 id는 백엔드로
  for (const path of [
    "/api/products/%EC%95%88",
    "/api/quotes/%EA%B2%AC%EC%A0%81-1",
    "/api/products/%ec%95%88%ed%95%98",
  ]) {
    const before = seen.length
    const res = await raw(server.base, path)
    noLeak(`GET ${path}`, res)
    const got = seen.slice(before)
    if (
      got.length !== 1 ||
      decodeURIComponent(got[0].url) !== decodeURIComponent(path)
    )
      fail(
        `GET ${path}: 백엔드에 ${got.length ? `「${got[0].url}」로` : "닿지 않음"}(기대 그 경로 그대로 — 한글 id 상품 · 견적 D26/R14) · 응답 ${res.status}`
      )
    forwardedCount++
  }

  // 막을 것 — 풀면 어드민 · 시험 약속(일반 빌드) · 경로 넘기 · 인코딩된 / · 이중 인코딩 · 제어 문자
  for (const path of [
    "/api/admin/session",
    "/api/admin",
    "/api/%61dmin/session",
    "/api/%41dmin/session",
    "/api/ADMIN/session",
    "/api/admin%2Fsession",
    "/api/admin%2fsession",
    "/api/%2561dmin/session",
    "/api/products/%2e%2e/admin/session",
    "/api/products/%2E%2E/%2E%2E/api/admin/session",
    "/api/products/..%2Fadmin",
    "/api/products%2F..%2Fadmin",
    "/api/products/%252e%252e/admin",
    "/api/products/%00",
    "/api/products/%E0%A4%A",
    "/api/review/reset",
    "/api/%72eview/reset",
    "/api/review%2Freset",
    "/api/products/%5C..%5Cadmin",
  ]) {
    const before = seen.length
    const res = await raw(server.base, path, { method: "POST" })
    const got = seen.slice(before)
    if (got.length)
      fail(
        `POST ${path}: 백엔드에 닿았다(「${got[0].url}」) — 막아야(어드민 · 시험 약속 · 경로 넘기 · 인코딩 우회)`
      )
    if (res.status === 200)
      fail(`POST ${path}: 200 — 목 파일 라우트의 거절(404 등)이어야`)
    blockedCount++
  }

  // 3. 넘긴 응답의 압축 머리글(Vercel 데모 실측: 백엔드 br 응답에 content-encoding이 남아 브라우저가 이미 풀린 본문을 다시 풀다 실패) —
  //    next start는 Proxy 응답의 content-encoding · content-length를 스스로 걸러 다시 붙여 위 1(서버 경유)로는 드러나지 않는다(실측: 거르는 줄을
  //    빼도 1은 초록). Vercel은 그대로 내보낸다 → proxy()를 함수째로 불러(scripts/lib/alias-hooks.mjs) 돌려준 Response를 본다:
  //    백엔드가 gzip · br로 보낸 답에 content-encoding · content-length가 남지 않고 본문은 풀린 JSON
  register("./lib/alias-hooks.mjs", import.meta.url)
  const { proxy } = await import("../proxy.ts")
  const { NextRequest } = await import("next/server")
  for (const [path, key] of [
    ["/api/gz", "gz"],
    ["/api/br", "br"],
  ]) {
    const res = await proxy(
      new NextRequest(`http://localhost${path}`, {
        headers: { "accept-encoding": "gzip, deflate, br" },
      })
    )
    const enc = res.headers.get("content-encoding")
    const len = res.headers.get("content-length")
    const text = await res.text()
    let ok = false
    try {
      ok = JSON.parse(text)[key] === true
    } catch {
      ok = false
    }
    if (enc || len || !ok)
      fail(
        `proxy() ${path}(백엔드 ${key === "gz" ? "gzip" : "br"}): 넘긴 응답에 content-encoding 「${enc ?? "없음"}」 · content-length 「${len ?? "없음"}」 · 풀린 본문 ${ok} — 압축 머리글은 빼고 풀린 본문만(Vercel은 걸러 주지 않는다)`
      )
    forwardedCount++
  }
} catch (e) {
  fail(`실행 오류: ${e.message.split("\n")[0]}`)
} finally {
  server.stop()
  backend.close()
}

if (failures.length) {
  console.error(
    `같은 출처 연결 검사 실패 ${failures.length}건${failures.some((f) => f.includes("/api/review/")) ? " (검토 빌드 뒤에 돌렸는가 — 검토 빌드는 시험 약속 /api/review/*를 일부러 넘겨 그 두 줄이 빨강이 된다 · pnpm build 뒤에 돈다)" : ""}\n- ${failures.slice(0, 40).join("\n- ")}`
  )
  process.exit(1)
}
console.log(
  `같은 출처 연결 검사 통과 — 넘김 ${forwardedCount}건(머리글에 백엔드 주소 없음 · 상태 · 본문 · 쿠키 · gzip · 11MB 그대로 · 한글 id 포함) · 막음 ${blockedCount}건(어드민 · 시험 약속 · .. · %2F · 이중 인코딩 · 제어 문자) · proxy() 압축 머리글 없음(gzip · br)`
)
