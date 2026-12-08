// 화면 용어 검사 — 고객 화면 문구(app · components · lib의 문자열 · JSX 글)에 옛 용어가 다시 들어오지 않는가(2026-10-31 화면 용어 점검)
//   2026-10-31 판정: 「만든 때 · 고친 때」 같은 말 대신 일반적인 쇼핑몰 · B2B 주문몰 용어. 옛 말 → 쓸 말을 아래 표 한 곳에 둔다(표의 근거 docs/용어-점검.md)
//   주석 줄 · 줄 끝 주석은 보지 않는다(코드 설명은 그대로 둬도 된다). 한국어는 문자열 · JSX 글에만 있으므로 주석을 뺀 줄 전체를 본다
//   개발자 칸(시험 약속 · 검토 막대 · 목 시계 · 목 데이터)은 일반 빌드에서 꺼지므로 보지 않는다
// 사용: `pnpm check:terms`(빌드 없이)
import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..")

/** [옛 말(정규식), 쓸 말] */
const TERMS = [
  [/고치기|고쳐|고친|고칩|고쳤/, "수정"],
  [/새로 고(침|쳐|친)/, "새로고침"],
  [/(?<!검색어 )지우기|지워|지웠|지울/, "삭제 · 초기화"],
  [
    /거르기|걸린 조건|조건 풀기|모두 풀기/,
    "필터 · 적용된 필터 · 필터 해제 · 모두 해제",
  ],
  [/(^|[\s\d"`'(>{}])쪽/, "페이지"],
  [/고르기|골라|고르세요|고르십시오|고릅니다|고른 /, "선택"],
  [
    /비밀번호 바꾸기|바꿨어요|바꿨습니다|지금 비밀번호/,
    "비밀번호 변경 · 변경했어요 · 현재 비밀번호",
  ],
  [/다시 해 /, "다시 시도해 주세요"],
  [
    /남긴 때|남긴 문의|문의를 남겼|문의 남기기/,
    "작성일 · 문의 내역 · 접수 · 문의하기",
  ],
  [/적어 주세요|적어 주십시오|적지 않았/, "입력해 주세요 · 입력하지 않았"],
  [/쓸 수/, "이용할 수 · 사용할 수(링크)"],
  [/빼기|빼 주세요|빼 주십시오|빼고|빼야|빼거나/, "삭제"],
  [/분류/, "카테고리"],
  [/붙인|붙이지/, "관련 · 연결"],
  [/올리면|올리지 못|올릴 수|올려 주세요|올려 주십시오/, "첨부"],
  [/판매가 끝|판매하지 않아요|판매 안 함/, "판매 중지"],
  [
    /담당자 답(?!변)|(?<![응대])답 없음|찾는 답(?!변)/,
    "담당자 답변 · 답변 없음(6차 #12)",
  ],
  [/열리지 않/, "공개되지 않은 · 미공개"],
  [/주문으로 바꿀|주문으로 바꾼|바꾼 주문/, "주문으로 전환"],
  [/견적 요청에 담기/, "견적함에 담기"],
  [/두 칸이 같지/, "비밀번호가 일치하지 않아요"],
  [/그대로 두기/, "닫기"],
  [/처음으로/, "홈으로"],
  [/결제 창/, "결제창"],
  [/단추/, "버튼"],
  [/화면 어둡게|화면 밝게/, "다크 모드 · 라이트 모드"],
  [/요청 키/, "고객 화면에 내부 용어를 쓰지 않는다"],
  // 판단 가(2026-11-13 — docs/용어-점검.md ③의 「결제 대기 하나로」를 바꿈): 주문 한 건은 결제 수단에 따라(orderStatusLabel) ·
  //   함께 부르는 이름표(ORDER_STATUS_LABEL · 홈 칸)는 「입금 · 결제 대기」 — 이름표 자리에 「결제 대기」 하나만 다시 들어오지 않게
  [
    /awaiting_payment: "결제 대기"|label: "결제 대기"/,
    "입금 · 결제 대기 · 한 건은 orderStatusLabel(무통장 입금 대기 · 카드 결제 대기)",
  ],
  //   진행 중 주문을 늘어놓는 글(탈퇴 안내 · 거절 HAS_ACTIVE_ORDERS)도 무통장 · 카드를 함께 부르므로 「입금 · 결제 대기 · 결제 완료 …」(1.10.0 후속 W4)
  [
    /(?<!입금 · )결제 대기 · 결제 완료/,
    "입금 · 결제 대기 · 결제 완료(진행 중 주문 — 두 수단을 함께 부름)",
  ],
  // 판단 나(2026-11-13 — 같은 문서 ③의 「홈 칸 그대로」를 바꿈): 홈 내 거래 칸 이름표 「배송 중」 → 「출고 완료」(배송 현황 화면 글은 그대로)
  [/label: "배송 중"/, "출고 완료(홈 내 거래 칸 — 출고된 주문을 센다)"],
  [
    /요청됨|견적서 도착|주문으로 전환됨|유효기한 지남/,
    "견적 요청 · 견적서 발행 · 주문 전환 · 기한 만료(어드민 레포과 같은 말)",
  ],
]

/** 개발자 칸 — 일반 빌드에서 꺼진다(check:review-off — 시험 약속 app/api/review는 404) */
const SKIP = [
  /^app\/\(review\)\//,
  /^app\/api\/review\//,
  /^components\/review\//,
  /^lib\/mock\/fixtures\//,
]

const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".d.ts")) files.push(p)
  }
}
for (const d of ["app", "components", "lib"]) walk(path.join(root, d))
const seen = files.filter(
  (f) => !SKIP.some((re) => re.test(path.relative(root, f)))
)

const failures = []
for (const file of seen) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      const t = line.trim()
      if (/^(\/\/|\*|\/\*|\{\/\*)/.test(t)) return
      const code = line.replace(/\s\/\/\s.*$/, "") // 줄 끝 주석(주소의 // 는 남긴다)
      for (const [old, use] of TERMS)
        if (old.test(code))
          failures.push(
            `${path.relative(root, file)}:${i + 1} 「${code.trim().slice(0, 60)}」 — ${use}`
          )
    })
}

if (failures.length) {
  console.error(`화면 용어 검사 실패 ${failures.length}건`)
  for (const f of failures) console.error(`- ${f}`)
  process.exit(1)
}
console.log(
  `화면 용어 검사 통과 — 파일 ${seen.length}(개발자 칸 ${files.length - seen.length} 뺌) · 옛 용어 ${TERMS.length}묶음 없음`
)
