// 응답 ↔ 계약 대조 — 판정 표가 받은 응답이 계약의 그 연산이 적은 응답인지 본다(W3 · 2026-10-25)
//   ① 상태 코드가 그 연산의 responses에 있다 ② 본문 형식(application/json · application/problem+json · 본문 없음)이 같다
//   ③ 본문이 그 응답의 스키마에 맞는다(JSON Schema 2020-12 — OpenAPI 3.1 · ajv) — 형식(date-time · email · date …)까지
// 판정 표가 「기대한 값」만 보면 기대에 적지 않은 칸 · 적지 않은 코드가 계약과 달라도 지나간다 — 백엔드가 같은 표를 돌릴 때(W4b 1단계) 그 차이가 처음 드러난다
// 쓰는 곳: scripts/check-flow.mjs(판정 표 · 같은 키 다시 보내기 — 응답마다)
import { readFileSync } from "node:fs"

import Ajv2020 from "ajv/dist/2020.js"
import addFormats from "ajv-formats"
import yaml from "js-yaml"

const pointer = (...parts) =>
  "#/" +
  parts.map((p) => String(p).replace(/~/g, "~0").replace(/\//g, "~1")).join("/")

export function contractChecker(file = "contract/openapi.yaml") {
  const doc = yaml.load(readFileSync(file, "utf8"))
  const ajv = new Ajv2020({
    strict: false, // OpenAPI의 example · 설명 칸을 모르는 낱말로 막지 않는다
    validateSchema: false, // 계약 문서 전체는 스키마가 아니다(paths · info …) — 참조한 스키마만 컴파일한다
    allErrors: true,
  })
  addFormats(ajv)
  ajv.addFormat("binary", true)
  ajv.addSchema(doc, "contract")

  const ops = []
  for (const [p, item] of Object.entries(doc.paths))
    for (const [method, op] of Object.entries(item)) {
      if (!op || typeof op !== "object" || !op.responses) continue
      ops.push({
        method: method.toUpperCase(),
        path: p,
        op,
        re: new RegExp("^/api" + p.replace(/\{[^}]+\}/g, "[^/]+") + "$"),
      })
    }
  const compiled = new Map()
  const validatorFor = (ref) => {
    if (!compiled.has(ref))
      compiled.set(ref, ajv.compile({ $ref: "contract" + ref }))
    return compiled.get(ref)
  }
  // 응답 객체 — components/responses의 $ref는 응답 객체라(스키마가 아니라) 손으로 푼다. 스키마 위치는 JSON 포인터로 돌려준다
  const responseOf = (o, status) => {
    let res = o.op.responses[String(status)]
    let at = pointer(
      "paths",
      o.path,
      o.method.toLowerCase(),
      "responses",
      status
    )
    if (!res) return null
    while (res.$ref) {
      at = res.$ref
      res = res.$ref
        .slice(2)
        .split("/")
        .reduce((x, k) => x[k.replace(/~1/g, "/").replace(/~0/g, "~")], doc)
    }
    return { res, at }
  }

  // 머리 설명의 공통 응답 — 연산마다 적지 않는다(계약 1.10.0 · components/responses/Suspended): 거래처 세션이 필요한 연산
  // (security가 [] · [{}, …](손님도 됨)이 아닌 연산 · getMe · logout 빼고)의 403 ACCOUNT_SUSPENDED(정지된 거래처)
  const SUSPENDED_EXEMPT = new Set(["getMe", "logout"])
  const needsSession = (o) =>
    !SUSPENDED_EXEMPT.has(o.op.operationId) &&
    !(
      Array.isArray(o.op.security) &&
      (o.op.security.length === 0 ||
        o.op.security.some((s) => !Object.keys(s).length))
    )
  const commonOf = (o, status, body) =>
    status === 403 &&
    body?.code === "ACCOUNT_SUSPENDED" &&
    needsSession(o) &&
    doc.components?.responses?.Suspended
      ? {
          res: doc.components.responses.Suspended,
          at: "#/components/responses/Suspended",
        }
      : null

  /** 계약에 없는 주소면 null(주소 대조가 따로 센다) · 있으면 어긋난 것 목록(빈 배열 = 맞음) */
  return function check(method, url, status, contentType, body) {
    const p = new URL(url, "http://x").pathname
    const o = ops.find((x) => x.method === method && x.re.test(p))
    if (!o) return null
    const found = responseOf(o, status) ?? commonOf(o, status, body)
    if (!found)
      return [
        `${o.op.operationId} — 상태 ${status}가 계약 응답(${Object.keys(o.op.responses).join(" · ")})에 없다`,
      ]
    const media = Object.keys(found.res.content ?? {})
    const got = (contentType ?? "").split(";")[0].trim()
    if (!media.length)
      return body === null || body === undefined
        ? []
        : [`${o.op.operationId} ${status} — 계약은 본문이 없는데 본문이 왔다`]
    const want =
      media.find((m) => m === got) ?? (media.includes("*/*") ? "*/*" : null)
    if (!want)
      return [
        `${o.op.operationId} ${status} — 본문 형식 ${got || "(없음)"} · 계약 ${media.join(" · ")}`,
      ]
    if (!/json$/.test(want)) return []
    const schemaAt =
      found.at +
      "/content/" +
      want.replace(/~/g, "~0").replace(/\//g, "~1") +
      "/schema"
    const validate = validatorFor(schemaAt)
    if (validate(body)) return []
    return validate.errors
      .slice(0, 4)
      .map(
        (e) =>
          `${o.op.operationId} ${status} — 본문${e.instancePath || ""} ${e.message}${e.params?.allowedValues ? ` ${JSON.stringify(e.params.allowedValues)}` : ""}`
      )
  }
}
