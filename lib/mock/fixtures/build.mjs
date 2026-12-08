// 목 데이터 만들기 — 계약(contract/openapi.yaml)의 상태 · 거절이 모두 나오게 짠다
// 실행: pnpm fixtures:build → data.json. 점검: pnpm check:fixtures(가격 · 보이는 상품을 따로 계산해 계약의 값이 모두 나오는지 센다)
// 업종은 포장재 · 산업 소모품 도매(docs/화면-정리.md A29 — 규격마다 따로 품번 · 옵션 없음). 상품 줄은 W0 시안 D3의 견본에서 왔다
// 회사 · 사람 · 상품 · 가격 · 번호는 모두 지어낸 값이다(실제 업체 · 실제 단가 아님). 이메일은 예약 도메인 example.com(RFC 2606)
// 단위 1: 계정 · 분류 · 상품 · 가격 · 배너 · 설정 / 단위 2: 주문 · 견적 · 장바구니 · 견적함 · 공지 · FAQ · 문의
import { createHash } from "node:crypto"
import { writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

// 운영 설정값(M13) — 화면 안내 문구 · 거절 문구의 숫자가 여기서 온다
const settings = {
  transferDeadlineDays: 3, // A10 · A40
  depositAccount: {
    bank: "견본은행",
    number: "000-000000-00000",
    holder: "대런패키징",
  },
  returnPeriodDays: 7, // A32
  quoteValidDays: 30, // 견적서 유효기한 기본 일수(어드민 MA06 · CC-08 — 검토 도구 「견적서 보내기」도 이 값)
  vatRate: 0.1, // A26 · A38
  documents: [
    { doc: "terms", version: "2026-10-01", title: "이용약관" },
    { doc: "privacy", version: "2026-10-01", title: "개인정보 처리방침" },
  ],
}

// 등급 = 이용 권한만(A18 · Q2 기본값) — 가격은 정하지 않는다(A5)
const grades = [
  {
    id: "A",
    name: "A 등급",
    permissions: { quote: true, card: true, transfer: true },
  },
  {
    id: "B",
    name: "B 등급",
    permissions: { quote: true, card: false, transfer: true },
  },
  {
    id: "C",
    name: "C 등급",
    permissions: { quote: false, card: false, transfer: true },
  },
]

// 사업자등록번호 — 앞 9자리 + 검증 숫자(가중치 1,3,7,1,3,7,1,3,5 — 널리 쓰이는 규칙 · 공식 출처는 확인하지 않음(추정)).
// 지어낸 번호이고 앞 세 자리 999는 세무서 번호로 쓰지 않는 자리로 골랐다(추정 — 실제 번호와 겹치지 않게)
export function bizNo(first9) {
  const d = first9.split("").map(Number)
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5]
  let sum = d.reduce((a, n, i) => a + n * w[i], 0)
  sum += Math.floor((d[8] * 5) / 10)
  return first9 + ((10 - (sum % 10)) % 10)
}

// 계정 여섯 — 이야기(story)가 곧 화면 상태다. 검토 막대의 「사용자」 목록에 short가 보인다
//   offer: 판매 가능 상품(A4) — { all: true, except: [상품 id] } 또는 { categories: [분류 id] }
//   contractPrices: 거래처 상품별 공급가(A5 첫째) · discountRate: 거래처 할인율(A5 둘째)
//   company.zip: 우편번호(계약 1.10.0 · 정책 ⑪) — 적지 않은 계정은 1.10.0 전에 가입한 옛 계정(null — 다온)
//   정지(suspended — 계약 1.10.0 · 8-①) · 탈퇴(withdrawn) 계정 하나씩 — 로그인 화면의 403 글 · 정지 안내 화면(검토 막대 시험 로그인)을 보려고
const accounts = [
  {
    id: "acc-hanbit",
    email: "hanbit@example.com",
    status: "approved",
    rejectReason: null,
    grade: "A",
    company: {
      name: "한빛물산",
      bizNo: bizNo("999810123"),
      ceo: "이한빛",
      address: "경기도 김포시 견본로 12",
      phone: "031-000-0001",
      zip: "10010",
    },
    manager: {
      name: "김하나",
      phone: "010-0000-0001",
      email: "hanbit@example.com",
    },
    discountRate: 0.075,
    offer: { all: true, except: ["gl-0810"] },
    contractPrices: {
      "bx-0101": 21600,
      "bx-0210": 27900,
      "ml-0201": 16200,
      "tp-0301": 38000,
      "cs-0401": 8900,
      "fm-0501": 49000,
      "bd-0701": 21000,
      "gl-0801": 14500,
    },
    short: "A 등급 · 견적 · 카드 · 무통장 · 할인 7.5% · 상품별 공급가 8",
    story:
      "가장 넓은 거래처 — 공급가 · 할인가 · 기본가가 섞여 보이고 절단 방지 장갑 하나만 닫혔다",
  },
  {
    id: "acc-dawon",
    email: "dawon@example.com",
    status: "approved",
    rejectReason: null,
    grade: "C",
    company: {
      name: "다온유통",
      bizNo: bizNo("999820456"),
      ceo: "박다온",
      address: "인천광역시 서구 견본대로 340",
      phone: "032-000-0002",
    },
    manager: {
      name: "최두리",
      phone: "010-0000-0002",
      email: "dawon@example.com",
    },
    discountRate: 0,
    offer: { categories: ["box", "mailer", "tape"] },
    contractPrices: { "tp-0301": 39000 },
    short: "C 등급 · 무통장만 · 견적 없음 · 박스 · 봉투 · 테이프만",
    story:
      "좁은 거래처 — 세 분류만 열렸고 할인율이 없어 기본가가 많다. 견적 · 카드 권한이 없다",
  },
  {
    id: "acc-saebom",
    email: "saebom@example.com",
    status: "pending",
    rejectReason: null,
    grade: null,
    company: {
      name: "새봄포장",
      bizNo: bizNo("999830789"),
      ceo: "정새봄",
      address: "경기도 화성시 견본길 7",
      phone: "031-000-0003",
      zip: "18450",
    },
    manager: {
      name: "정새봄",
      phone: "010-0000-0003",
      email: "saebom@example.com",
    },
    discountRate: 0,
    offer: { categories: [] },
    contractPrices: {},
    short: "승인 대기",
    story: "가입했고 승인 전 — 상품은 보이고 가격 · 담기는 없다(A1 · A2)",
  },
  {
    id: "acc-mirae",
    email: "mirae@example.com",
    status: "rejected",
    rejectReason:
      "사업자등록증 파일의 번호를 읽을 수 없습니다. 선명한 파일로 다시 첨부해 주십시오.",
    grade: null,
    company: {
      name: "미래소재",
      bizNo: bizNo("999840012"),
      ceo: "한미래",
      address: "충청남도 천안시 견본로 88",
      phone: "041-000-0004",
      zip: "31100",
    },
    manager: {
      name: "한미래",
      phone: "010-0000-0004",
      email: "mirae@example.com",
    },
    discountRate: 0,
    offer: { categories: [] },
    contractPrices: {},
    short: "반려 — 다시 신청",
    story: "반려됐다 — 사유를 보고 고쳐 다시 신청한다(A2)",
  },
  {
    id: "acc-gaon",
    email: "gaon@example.com",
    status: "suspended",
    rejectReason: null,
    grade: "B",
    company: {
      name: "가온상회",
      bizNo: bizNo("999860678"),
      ceo: "윤가온",
      address: "경기도 부천시 견본로 45",
      phone: "032-000-0006",
      zip: "14530",
    },
    manager: {
      name: "윤가온",
      phone: "010-0000-0006",
      email: "gaon@example.com",
    },
    discountRate: 0,
    offer: { all: true, except: [] },
    contractPrices: {},
    // 정지 사유 · 시각(어드민 거래처 상세 suspension — 사용자 웹 응답에는 싣지 않는다)
    suspension: {
      reason: "대금 연체 — 미수금 정리 뒤 해제합니다.",
      at: -3,
    },
    short: "정지 — 로그인 403 · 정지 안내",
    story:
      "승인됐다가 담당자가 거래를 정지했다 — 로그인은 403(비밀번호가 맞을 때만) · 세션이 있으면 모든 화면에 정지 안내(1.10.0)",
  },
  {
    id: "acc-sora",
    email: "sora@example.com",
    status: "withdrawn",
    rejectReason: null,
    grade: null,
    company: {
      name: "소라포장",
      bizNo: bizNo("999870901"),
      ceo: "서소라",
      address: "부산광역시 강서구 견본로 9",
      phone: "051-000-0007",
      zip: "46700",
    },
    manager: {
      name: "서소라",
      phone: "010-0000-0007",
      email: "sora@example.com",
    },
    discountRate: 0,
    offer: { categories: [] },
    contractPrices: {},
    short: "탈퇴 — 로그인 403 · 같은 이메일로 다시 가입",
    story:
      "탈퇴했다 — 로그인은 403 「탈퇴한 계정이에요」(비밀번호가 맞을 때만 · 정책 ⑫) · 같은 이메일 · 사업자번호로 다시 가입할 수 있다(결정 ⑨)",
  },
]

const categories = [
  { id: "box", name: "골판지 박스", icon: "box" },
  { id: "mailer", name: "택배 봉투", icon: "mailer" },
  { id: "tape", name: "포장 테이프", icon: "tape" },
  { id: "cushion", name: "완충재", icon: "cushion" },
  { id: "film", name: "랩 · 스트레치 필름", icon: "film" },
  { id: "label", name: "라벨 · 스티커", icon: "label" },
  { id: "band", name: "결속 · 밴드", icon: "band" },
  { id: "glove", name: "작업 장갑", icon: "glove" },
]

// [품번, 이름, 분류, 규격, 재질, 묶음 낱개 수, 낱개 이름, MOQ, 주문 단위, 기본가, 재고 수(묶음), 적음 기준, 표시, 반품 불가, 판매 중지]
// 재고는 숫자로 두고 화면에는 있음 · 적음 · 없음만(A21): 0 → 없음 · 적음 기준 이하 → 적음
// 한 줄 한 상품(표처럼 읽는다)
// prettier-ignore
const ROWS = [
  ["BX-0101", "택배 박스 1호", "box", "220 × 190 × 90mm", "골판지 B골", 50, "개", 2, 1, 24000, 400, 40, "pick"],
  ["BX-0103", "택배 박스 3호", "box", "340 × 250 × 210mm", "골판지 B골", 30, "개", 2, 1, 27000, 260, 40],
  ["BX-0105", "택배 박스 5호", "box", "410 × 310 × 280mm", "골판지 BB골", 20, "개", 1, 1, 29000, 12, 20],
  ["BX-0210", "무지 정사각 박스 200", "box", "200 × 200 × 200mm", "골판지 E골", 40, "개", 5, 5, 31000, 300, 50, "new"],
  ["BX-0399", "친환경 재생지 크라프트 택배 박스 5호(가로 410 × 세로 310 × 높이 280mm · 이중골 BB · 무지)", "box", "410 × 310 × 280mm", "재생 골판지 BB골", 20, "개", 2, 2, 33000, 120, 20, "new"],
  ["ML-0201", "HD 택배 봉투 회색", "mailer", "250 × 350mm · 50μ", "HDPE", 100, "장", 5, 5, 18000, 500, 50, "pick"],
  ["ML-0203", "HD 택배 봉투 흑색", "mailer", "350 × 450mm · 60μ", "HDPE", 100, "장", 5, 5, 23000, 210, 50],
  ["ML-0310", "에어캡 안전 봉투", "mailer", "200 × 250mm", "에어캡 + 크라프트지", 100, "장", 2, 1, 32000, 0, 10],
  ["TP-0301", "OPP 투명 테이프 48mm", "tape", "48mm × 80m · 45μ", "OPP", 50, "개", 1, 1, 42000, 800, 60, "both"],
  ["TP-0305", "크라프트 종이 테이프", "tape", "50mm × 50m", "크라프트지", 50, "개", 1, 1, 56000, 90, 30, "new"],
  ["TP-0320", "취급주의 인쇄 테이프", "tape", "48mm × 50m", "OPP · 1도 인쇄", 50, "개", 2, 2, 49000, 16, 20],
  ["CS-0401", "에어캡 롤 0.2T", "cushion", "500mm × 50m", "LDPE", 1, "롤", 10, 5, 9850, 900, 100, "pick"],
  ["CS-0402", "에어캡 롤 0.4T", "cushion", "1000mm × 50m", "LDPE 이중", 1, "롤", 5, 5, 21000, 300, 50],
  ["CS-0410", "종이 완충재 허니컴", "cushion", "500mm × 100m", "크라프트지", 1, "롤", 2, 1, 38000, 140, 20, "new"],
  ["FM-0501", "스트레치 필름 수동용", "film", "500mm × 300m · 20μ", "LLDPE", 6, "롤", 1, 1, 54000, 220, 30, "pick"],
  ["FM-0502", "스트레치 필름 기계용", "film", "500mm × 1500m · 23μ", "LLDPE", 1, "롤", 4, 2, 47000, 10, 16],
  ["LB-0601", "물류 라벨 100 × 150", "label", "100 × 150mm · 감열", "감열지", 10, "롤", 1, 1, 26000, 180, 20],
  ["LB-0620", "취급주의 스티커", "label", "70 × 30mm · 1000매", "아트지", 10, "롤", 1, 1, 19000, 150, 20, "new"],
  ["LB-0640", "주소 인쇄 라벨 A4 18칸", "label", "A4 · 18칸 · 100매", "모조지", 5, "권", 1, 1, 21000, 75, 10],
  ["BD-0701", "PP 밴드 15mm", "band", "15mm × 1000m", "PP", 1, "롤", 5, 5, 23000, 260, 40],
  ["BD-0705", "케이블 타이 300mm", "band", "4.8 × 300mm · 100개입", "나일론 66", 10, "봉", 2, 2, 15750, 400, 40],
  ["GL-0801", "코팅 작업 장갑 NBR", "glove", "M · L · 10켤레", "폴리에스터 + NBR", 10, "봉", 5, 5, 16000, 600, 50, "both", true],
  ["GL-0802", "면 작업 장갑", "glove", "프리 · 10켤레", "면 · 폴리", 10, "봉", 10, 10, 9000, 0, 20, null, true],
  ["GL-0810", "절단 방지 장갑 5등급", "glove", "L · 1켤레", "HPPE", 12, "켤레", 1, 1, 64000, 8, 10, "new", true],
  ["TP-0299", "OPP 투명 테이프 48mm(구형)", "tape", "48mm × 80m · 40μ", "OPP", 50, "개", 1, 1, 39000, 0, 10, null, false, true],
  ["TP-0330", "로고 인쇄 테이프 48mm(다온유통 인쇄)", "tape", "48mm × 50m", "OPP · 2도 인쇄", 50, "개", 4, 2, 61000, 120, 20],
]

const products = ROWS.map(
  ([
    sku,
    name,
    categoryId,
    spec,
    material,
    per,
    unit,
    moq,
    step,
    listPrice,
    stockQty,
    lowStock,
    flags = null,
    nonReturnable = false,
    discontinued = false,
  ]) => ({
    id: sku.toLowerCase(),
    sku,
    name,
    categoryId,
    spec,
    material,
    description: `${name} — ${spec} · ${material}. 묶음 하나에 ${per}${unit}.`,
    pack: { per, unit },
    moq,
    step,
    listPrice,
    stockQty,
    lowStock,
    isNew: flags === "new" || flags === "both",
    isPick: flags === "pick" || flags === "both",
    returnable: !nonReturnable,
    discontinued,
  })
)

// 공개 대상(계약 1.10.0 ProductAudience · 요청서 2 · 결정 ③ ④) — 상품 id → 고른 거래처. 적지 않은 상품은 전체(all — 기본값이라 칸을 싣지 않는다)
// tp-0330 거래처 전용 인쇄 테이프 — 다온만 본다(손님 · 승인 전 · 한빛에게는 숨김 · 주소로 열면 404 PRODUCT_NOT_OFFERED)
const AUDIENCE = { "tp-0330": ["acc-dawon"] }
for (const p of products)
  if (AUDIENCE[p.id]) {
    p.audience = "selected"
    p.audienceAccountIds = AUDIENCE[p.id]
  }

// 상품 사진(계약 1.4.0 · 백엔드 docs/adr 이미지 결정) — 상품 id → 사진마다 모양(square 1:1 · wide 3:2 · tall 2:3 — 정사각 틀 안 object-contain을 보려고 섞는다)
// 덮는 상태: 0장(나머지 상품) · 1장 · 여러 장 · 5장(상한) · 판매 중지 상품에 사진(tp-0299) · 파일이 없는 키(ml-0310 첫째 — 불러오기 실패 → 자리표시)
// 키는 품번 · 순번에서 정해진 값(i_ + base32 26자 — 계약 ProductImage.key 꼴). 견본 파일은 public/mock-images/p/<키>/{small,large}.jpg —
// scripts/mock-images.mjs가 그린다(pnpm fixtures:images). 어드민 · 백엔드 시드가 data.json과 이 파일들을 바이트 그대로 사본으로 쓴다
const PHOTOS = {
  "bx-0101": ["square", "wide", "tall"],
  "bx-0103": ["wide"],
  "bx-0399": ["wide"],
  "ml-0201": ["tall"],
  "ml-0310": ["missing", "square"],
  "tp-0301": ["square", "wide", "square", "tall", "square"],
  "tp-0299": ["square"],
  "cs-0401": ["square"],
  "fm-0501": ["wide", "square"],
  "fm-0502": ["square", "wide"],
}
const B32 = "abcdefghijklmnopqrstuvwxyz234567"
export function imageKey(productId, n) {
  const bytes = createHash("sha256").update(`${productId}/${n}`).digest()
  let bits = ""
  for (const b of bytes) bits += b.toString(2).padStart(8, "0")
  let out = ""
  for (let i = 0; i < 26; i++)
    out += B32[parseInt(bits.slice(i * 5, i * 5 + 5), 2)]
  return `i_${out}`
}
/** 견본 그림 명세 — 키마다 상품 · 순번 · 모양. missing이면 파일을 만들지 않는다(불러오기 실패 상태) */
export const IMAGE_SPECS = Object.entries(PHOTOS).flatMap(
  ([productId, shapes]) =>
    shapes.map((shape, i) => ({
      key: imageKey(productId, i + 1),
      productId,
      index: i + 1,
      count: shapes.length,
      shape: shape === "missing" ? "square" : shape,
      missing: shape === "missing",
    }))
)
// 대표 사진(계약 1.5.0 — 순서와 따로 · 사용자 결정 2026-10-27): 상품 id → 대표의 순번. 적지 않은 상품은 첫째(첫 사진이 자동 대표)
// tp-0301 5장 → 셋째 — 상세 캐러셀이 대표에서 열리고(3 → 4 → 5 → 1 → 2) 요약 image가 첫째가 아님을 보는 상품
const COVER_AT = { "tp-0301": 3 }
for (const p of products) {
  p.images = IMAGE_SPECS.filter((x) => x.productId === p.id).map((x) => x.key)
  p.cover = p.images.length ? p.images[(COVER_AT[p.id] ?? 1) - 1] : null
}

// 홈 배너 · 기획전(R35 · A33 — 노출만). 주소는 사이트 안
// visible — 노출(어드민 배너 M10 · CC-31). 사용자 웹 listBanners는 노출한 것만 이 순서로
const banners = [
  {
    id: "bn-1",
    title: "택배 박스 · 봉투 한 번에 담기",
    sub: "목록에서 수량을 넣고 한꺼번에 장바구니로",
    href: "/products?category=box",
    visible: true,
  },
  {
    id: "bn-2",
    title: "이번 달 신상품",
    sub: "종이 테이프 · 허니컴 완충재 · 재생지 박스",
    href: "/products?tab=new",
    visible: true,
  },
  {
    id: "bn-3",
    title: "자주 찾는 추천 상품",
    sub: null,
    href: "/products?tab=pick",
    visible: true,
  },
  // 숨긴 배너 — 지난 기획전(어드민 M10에서 노출을 끈 것). 사용자 웹 응답에서 빠지는지 판정 표가 잰다
  {
    id: "bn-4",
    title: "9월 완충재 기획전(지남)",
    sub: "에어캡 · 에어 쿠션 묶음 할인",
    href: "/products?category=cushion",
    visible: false,
  },
]

// ── 주문 · 견적 · 장바구니 · 고객 지원(W1 단위 2) ─────────────────
// 시각은 「목 서버가 처음 뜬 때(또는 처음으로 돌린 때)부터 며칠」 — 음수가 과거(lib/mock/store.ts가 그때 시각으로 바꾼다).
// 그래서 실제 날짜가 흘러도 이야기(기한 직전 · 기한 지남 · 반품 기한 안/밖)가 그대로다
const P = new Map(products.map((p) => [p.id, p]))

/** 주문 금액(A38) — 공급가 합 · 부가세는 합계 × 10%에서 원 미만 버림 · 배송비 0(A28) */
export function totalsOf(lines) {
  const subtotal = lines.reduce((a, l) => a + l.packPrice * l.quantity, 0)
  const vat = Math.floor((subtotal * 10) / 100)
  return { subtotal, vat, shipping: 0, total: subtotal + vat }
}

const shipTo = (accountId) => {
  const a = accounts.find((x) => x.id === accountId)
  return {
    receiver: a.manager.name,
    phone: a.manager.phone,
    zip: accountId === "acc-hanbit" ? "10010" : "22020",
    address: a.company.address,
    detail: accountId === "acc-hanbit" ? "물류동 1층" : null,
  }
}

/** 주문 줄 — [상품 id, 묶음 수, 그때 묶음 단가]. 품번 · 이름 · 규격 · 묶음 · 반품 가능은 상품에서 얼린다(A37) */
const linesOf = (rows) =>
  rows.map(([productId, quantity, packPrice]) => {
    const p = P.get(productId)
    return {
      productId,
      sku: p.sku,
      name: p.name,
      spec: p.spec,
      pack: p.pack,
      packPrice,
      quantity,
      lineTotal: packPrice * quantity,
      returnable: p.returnable,
    }
  })

const REFUND = {
  bank: "견본은행",
  number: "111-222222-33333",
  holder: "한빛물산",
}

// 주문 — 상태 전이(A41)의 아홉 상태 · 결제 상태 여섯이 모두 나온다. history는 [상태, 날]
// 단가가 지금 공급가와 다른 줄(R22 — 고정된 단가): or-06의 택배 박스 1호 22,000(지금 21,600)
// prettier-ignore
const ORDERS = [
  { id: "or-01", accountId: "acc-hanbit", method: "transfer", payment: "pending", at: -0.1,
    lines: [["bx-0101", 4, 21600], ["tp-0301", 2, 38000]], history: [["awaiting_payment", -0.1]], memo: "오전 하차 부탁드립니다" },
  { id: "or-02", accountId: "acc-hanbit", method: "transfer", payment: "pending", at: -4.5,
    lines: [["ml-0203", 5, 21275]], history: [["awaiting_payment", -4.5]], story: "입금 기한 지남 — 기한 작업을 돌리면 자동 취소" },
  { id: "or-03", accountId: "acc-hanbit", method: "card", payment: "failed", at: -0.05, failReason: "카드 한도를 넘었습니다(목)",
    lines: [["fm-0501", 2, 49000]], history: [["awaiting_payment", -0.05]] },
  { id: "or-04", accountId: "acc-hanbit", method: "transfer", payment: "paid", at: -1.5, paidAt: -1,
    lines: [["cs-0401", 20, 8900], ["cs-0402", 5, 19425]], history: [["awaiting_payment", -1.5], ["paid", -1]] },
  { id: "or-05", accountId: "acc-hanbit", method: "card", payment: "paid", at: -2.5, paidAt: -2.5,
    lines: [["lb-0601", 3, 24050]], history: [["awaiting_payment", -2.5], ["paid", -2.5], ["preparing", -2]] },
  { id: "or-06", accountId: "acc-hanbit", method: "transfer", payment: "paid", at: -6, paidAt: -5.5, shipped: -2,
    shipment: { carrier: "CJ대한통운", trackingNo: "000011112222" },
    lines: [["bx-0101", 10, 22000], ["bx-0103", 6, 24975]],
    history: [["awaiting_payment", -6], ["paid", -5.5], ["preparing", -5], ["shipped", -2]], story: "반품 기한 안 · 단가가 지금과 다름" },
  { id: "or-07", accountId: "acc-hanbit", method: "card", payment: "paid", at: -20, paidAt: -20, shipped: -15,
    shipment: { carrier: "한진택배", trackingNo: "000033334444" },
    lines: [["tp-0305", 2, 51800]], history: [["awaiting_payment", -20], ["paid", -20], ["preparing", -19], ["shipped", -15]], story: "반품 기한 지남" },
  { id: "or-08", accountId: "acc-hanbit", method: "transfer", payment: "canceled", at: -8,
    lines: [["bd-0701", 5, 21000]], history: [["awaiting_payment", -8], ["canceled", -7.9]] },
  { id: "or-09", accountId: "acc-hanbit", method: "transfer", payment: "canceled", at: -12,
    lines: [["lb-0620", 2, 17575]], history: [["awaiting_payment", -12], ["auto_canceled", -8]] },
  { id: "or-10", accountId: "acc-hanbit", method: "transfer", payment: "paid", at: -3, paidAt: -2.8,
    claim: { kind: "cancel", reason: "발주 수량을 잘못 넣었습니다", refundAccount: REFUND, at: -1 },
    lines: [["bx-0210", 10, 27900]], history: [["awaiting_payment", -3], ["paid", -2.8], ["cancel_requested", -1]] },
  { id: "or-11", accountId: "acc-hanbit", method: "card", payment: "paid", at: -10, paidAt: -10, shipped: -6,
    shipment: { carrier: "롯데택배", trackingNo: "000055556666" },
    claim: { kind: "return", reason: "박스 규격이 주문과 다르게 왔습니다", refundAccount: null, at: -4 },
    lines: [["bx-0105", 4, 26825]], history: [["awaiting_payment", -10], ["paid", -10], ["preparing", -9], ["shipped", -6], ["return_requested", -4]] },
  { id: "or-12", accountId: "acc-hanbit", method: "transfer", payment: "refund_pending", at: -16, paidAt: -15.5, shipped: -13,
    shipment: { carrier: "CJ대한통운", trackingNo: "000077778888" },
    claim: { kind: "return", reason: "인쇄 상태 불량", refundAccount: REFUND, at: -10 },
    lines: [["tp-0320", 4, 45325]], history: [["awaiting_payment", -16], ["paid", -15.5], ["preparing", -15], ["shipped", -13], ["return_requested", -10], ["returned", -7]] },
  { id: "or-13", accountId: "acc-hanbit", method: "card", payment: "refunded", at: -25, paidAt: -25, shipped: -22,
    shipment: { carrier: "한진택배", trackingNo: "000013131313" },
    claim: { kind: "return", reason: "주문과 다른 색상이 왔습니다", refundAccount: null, at: -20 },
    lines: [["ml-0201", 10, 16200]],
    history: [["awaiting_payment", -25], ["paid", -25], ["preparing", -24], ["shipped", -22], ["return_requested", -20], ["returned", -18]], story: "반품 완료 → 환불 완료(카드)" },
  { id: "or-14", accountId: "acc-hanbit", method: "transfer", payment: "paid", at: -5, paidAt: -4.8, shipped: -3,
    shipment: { carrier: "우체국택배", trackingNo: "000099990000" },
    lines: [["gl-0801", 10, 14500], ["bd-0705", 4, 14568]],
    history: [["awaiting_payment", -5], ["paid", -4.8], ["preparing", -4.5], ["shipped", -3]], story: "반품 불가 품목(코팅 작업 장갑)이 든 주문" },
  { id: "or-15", accountId: "acc-hanbit", method: "transfer", payment: "paid", at: -1.2, paidAt: -0.8, quoteId: "qt-03",
    lines: [["cs-0410", 10, 33000], ["fm-0502", 8, 41000]], history: [["awaiting_payment", -1.2], ["paid", -0.8]], story: "견적에서 전환 — 견적 단가로 고정(A9)" },
  { id: "or-21", accountId: "acc-dawon", method: "transfer", payment: "paid", at: -9, paidAt: -8.5, shipped: -7,
    shipment: { carrier: "CJ대한통운", trackingNo: "000012121212" },
    lines: [["bx-0103", 10, 27000], ["tp-0301", 3, 39000]], history: [["awaiting_payment", -9], ["paid", -8.5], ["preparing", -8], ["shipped", -7]] },
]

const orders = ORDERS.map((o) => {
  const lines = linesOf(o.lines)
  return {
    id: o.id,
    accountId: o.accountId,
    status: o.history.at(-1)[0],
    at: o.at,
    lines,
    totals: totalsOf(lines),
    shipping: shipTo(o.accountId),
    memo: o.memo ?? null,
    priceSource: o.quoteId ? "quote" : "cart",
    quoteId: o.quoteId ?? null,
    payment: {
      method: o.method,
      status: o.payment,
      paidAt: o.paidAt ?? null,
      failReason: o.failReason ?? null,
    },
    shipment: o.shipment ? { ...o.shipment, at: o.shipped } : null,
    claim: o.claim ?? null,
    history: o.history,
    agreements: [
      { doc: "terms", version: "2026-10-01" },
      { doc: "privacy", version: "2026-10-01" },
    ],
    story: o.story ?? null,
  }
})

// 견적 — 요청됨 · 도착 · 전환됨 · 기한 지남(조회 때 계산 — validUntil이 과거인 도착 견적) · 거절 · 거둠(계약 1.10.0)
// qt-05: 견적 품목 하나가 그 뒤 판매 중지(tp-0299) → 전환하면 LINE_UNAVAILABLE
// qt-06: 담당자가 거절(사유) · qt-07: 다시 보낸 견적서(2차 — 앞 판 단가 prev · 담당자 답) · qt-08: 거래처가 요청을 거둠(계약 1.10.0 9-① · 9-② · 9-③ · 왕복-16)
// offered: 마지막 견적서를 보낸 날(요청 뒤) · revision: 보낸 횟수(단가가 있으면 1 이상)
// prettier-ignore
const quotes = [
  { id: "qt-01", accountId: "acc-hanbit", status: "requested", at: -0.5, memo: "월 2회 정기 납품 단가 문의", validUntil: null, orderId: null,
    lines: [["bx-0103", 40, null], ["bx-0105", 20, null]] },
  { id: "qt-02", accountId: "acc-hanbit", status: "offered", at: -3, offered: -2, memo: "완충재 대량 단가", validUntil: 5, orderId: null,
    lines: [["cs-0402", 50, 18000], ["cs-0410", 20, 32500]] },
  { id: "qt-03", accountId: "acc-hanbit", status: "converted", at: -4, offered: -3.5, memo: null, validUntil: 3, orderId: "or-15",
    lines: [["cs-0410", 10, 33000], ["fm-0502", 8, 41000]] },
  { id: "qt-04", accountId: "acc-hanbit", status: "offered", at: -12, offered: -11, memo: "라벨 단가", validUntil: -1, orderId: null,
    lines: [["lb-0601", 20, 23000]] },
  { id: "qt-05", accountId: "acc-hanbit", status: "offered", at: -2, offered: -1.5, memo: "테이프 묶음", validUntil: 10, orderId: null,
    lines: [["tp-0301", 20, 36000], ["tp-0299", 10, 35000]] },
  { id: "qt-06", accountId: "acc-hanbit", status: "rejected", at: -6, memo: "장갑 정기 납품 단가", validUntil: null, orderId: null,
    rejectReason: "면 작업 장갑은 다음 달 입고 일정이 정해지지 않아 지금은 견적을 드리기 어렵습니다. 코팅 작업 장갑으로 다시 요청해 주시면 바로 보내 드리겠습니다.",
    lines: [["gl-0802", 100, null]] },
  { id: "qt-07", accountId: "acc-hanbit", status: "offered", at: -7, offered: -1, revision: 2, memo: "밴드 · 필름 월 단가 — 수량을 늘리면 얼마인지", validUntil: 12, orderId: null,
    reply: "말씀하신 수량 기준으로 다시 맞췄습니다. 지난 견적서보다 밴드 · 필름 모두 내렸고, 다음 달부터 같은 단가로 이어 드릴 수 있습니다.",
    lines: [["bd-0701", 30, 6500, 6900], ["fm-0501", 10, 28000, 29500]] },
  { id: "qt-08", accountId: "acc-hanbit", status: "withdrawn", at: -9, memo: "라벨 소량 단가", validUntil: null, orderId: null,
    lines: [["lb-0640", 5, null]] },
].map(({ offered = null, revision, reply = null, rejectReason = null, ...q }) => {
  const priced = q.lines.every((l) => l[2] != null)
  // 앞 판 합계 — 앞 판 단가(줄 넷째 값)가 있을 때만 · 부가세 끝수 버림(lib/mock/commerce.ts totalsOf와 같은 규칙)
  const prev = q.lines.every((l) => l[3] != null)
    ? q.lines.reduce((a, l) => a + l[3] * l[1], 0)
    : null
  return {
    ...q,
    reply,
    rejectReason,
    revision: revision ?? (priced ? 1 : 0),
    offered,
    previousTotal: prev == null ? null : prev + Math.floor(prev * settings.vatRate),
    lines: q.lines.map(([productId, quantity, quotedPackPrice]) => ({ productId, quantity, quotedPackPrice })),
  }
})

// 장바구니(A30 — 서버에 저장) — 한빛: 그대로 · 담은 뒤 가격 바뀜 · 재고 모자람 · 판매 중지(주문 불가). 다온: 비었음
// pricedAt은 담을 때 묶음 가격(null이면 지금 가격으로 담음)
const carts = {
  "acc-hanbit": [
    { productId: "bx-0103", quantity: 4, pricedAt: null },
    { productId: "cs-0402", quantity: 5, pricedAt: 19800 },
    { productId: "ml-0310", quantity: 2, pricedAt: null },
    { productId: "tp-0299", quantity: 1, pricedAt: 36075 },
  ],
}

// 견적함 — 재고가 없어도 담긴다(Q8)
const quoteBaskets = {
  "acc-hanbit": [
    { productId: "fm-0502", quantity: 4 },
    { productId: "ml-0310", quantity: 2 },
  ],
}

// 공지 14건(고정 2) — 한 쪽(12)을 넘는다
const NOTICE_TITLES = [
  "추석 연휴 출고 일정 안내",
  "무통장 입금 기한 안내",
  "택배 박스 1호 규격 변경 안내",
  "거래처 전용 주문 사이트를 열었습니다",
  "재생지 박스 신상품 입고",
  "스트레치 필름 기계용 재고 안내",
  "고객센터 운영 시간 변경",
  "세금계산서 정보 입력 안내",
  "작업 장갑 반품 불가 안내",
  "에어캡 롤 단가 조정 안내",
  "연말 정산용 거래 내역 안내",
  "주문 마감 시각 안내(준비 중)",
  "개인정보 처리방침 개정 안내",
  "견적 요청 사용법",
]
const notices = NOTICE_TITLES.map((title, i) => ({
  id: `nt-${String(i + 1).padStart(2, "0")}`,
  title,
  body: `${title} — 견본 공지 본문입니다. 목 데이터의 공지 ${i + 1}번입니다.`,
  at: -(i * 3 + 1),
  pinned: i < 2,
}))

// prettier-ignore
const faqs = [
  ["주문", "여러 상품을 한꺼번에 담을 수 있습니까?", "상품 목록에서 수량을 넣고 「선택 상품 담기」를 누르면 한꺼번에 장바구니로 들어갑니다."],
  ["주문", "최소 주문 수량은 어디서 확인합니까?", "상품마다 목록과 상세에 최소 주문 수량과 주문 단위가 보입니다."],
  ["결제", "무통장 입금 기한은 언제까지입니까?", "주문한 날부터 정해진 날수가 지난 날 자정까지입니다. 기한이 지나면 주문이 자동으로 취소됩니다."],
  ["결제", "카드 결제가 실패했습니다.", "주문 상세에서 다시 결제할 수 있습니다. 주문은 결제 대기로 남아 있습니다."],
  ["배송", "송장 번호는 어디서 확인합니까?", "마이페이지 배송 현황 · 주문 상세에서 택배사와 송장 번호를 봅니다."],
  ["반품", "반품은 언제까지 신청합니까?", "출고일부터 7일 안에 주문 상세에서 신청합니다. 반품 불가로 표시된 품목은 받지 않습니다."],
  ["반품", "교환할 수 있습니까?", "교환은 따로 받지 않습니다. 반품한 뒤 다시 주문해 주십시오."],
  ["회원", "가입 승인은 얼마나 걸립니까?", "담당자가 사업자 정보를 확인한 뒤 승인합니다. 결과는 이메일로 알립니다."],
].map(([category, question, answer], i) => ({ id: `fq-${i + 1}`, category, question, answer }))

// prettier-ignore
const inquiries = [
  { id: "iq-01", accountId: "acc-hanbit", subject: "택배 박스 5호 입고 예정", body: "재고가 적은데 다음 입고가 언제인지 알려 주십시오.",
    productId: "bx-0105", orderId: null, at: -1, answer: null, answeredAt: null, answerEditedAt: null },
  { id: "iq-02", accountId: "acc-hanbit", subject: "송장 조회가 안 됩니다", body: "주문한 박스의 송장이 조회되지 않습니다.",
    productId: null, orderId: "or-06", at: -1.8, answer: "택배사 전산 반영까지 하루 정도 걸립니다. 내일 다시 확인해 주십시오.", answeredAt: -1.5, answerEditedAt: -1.2 },
]

// 세금계산서 발행용 정보(A17 · U18) — 한빛만 적어 두었다(다온은 「아직 안 적음」을 본다)
// 값은 어드민 목 taxInfo에 맞춤(합침 — 업태는 한국표준산업분류 대분류 이름 「도매 및 소매업」 · CHANGELOG.md UW-04)
const taxInfos = {
  "acc-hanbit": {
    companyName: "한빛물산",
    bizNo: accounts[0].company.bizNo,
    ceo: "이한빛",
    businessType: "도매 및 소매업",
    businessItem: "포장재 · 산업용 소모품",
    email: "tax@hanbit.example.com",
  },
}

// 가입 신청 기록(어드민 M02 — CC-13) — 신청 때(처음으로 돌린 때부터 며칠) · 사업자등록증 파일(이름 · 크기 · 형식) · 지난 반려 사유.
// 값은 어드민 목 signups 그대로(어드민은 이 칸을 공유 목 데이터에서 읽는다)
const signups = {
  "acc-hanbit": {
    appliedAt: -210,
    bizCert: {
      name: "사업자등록증_한빛물산.pdf",
      size: 312448,
      contentType: "application/pdf",
    },
    previousRejectReason: null,
  },
  "acc-dawon": {
    appliedAt: -95,
    bizCert: {
      name: "사업자등록증_다온유통.jpg",
      size: 845210,
      contentType: "image/jpeg",
    },
    previousRejectReason: null,
  },
  "acc-saebom": {
    appliedAt: -1.3,
    bizCert: {
      name: "사업자등록증_새봄포장.pdf",
      size: 284512,
      contentType: "application/pdf",
    },
    previousRejectReason: null,
  },
  "acc-gaon": {
    appliedAt: -150,
    bizCert: {
      name: "사업자등록증_가온상회.png",
      size: 402118,
      contentType: "image/png",
    },
    previousRejectReason: null,
  },
  "acc-sora": {
    appliedAt: -60,
    bizCert: {
      name: "사업자등록증_소라포장.jpg",
      size: 655300,
      contentType: "image/jpeg",
    },
    previousRejectReason: null,
  },
  "acc-mirae": {
    appliedAt: -4.6,
    bizCert: {
      name: "사업자등록증_미래소재.jpg",
      size: 1203877,
      contentType: "image/jpeg",
    },
    previousRejectReason: null,
  },
}

export function build() {
  return {
    settings,
    grades,
    accounts,
    taxInfos,
    signups,
    categories,
    products,
    banners,
    orders,
    quotes,
    carts,
    quoteBaskets,
    notices,
    faqs,
    inquiries,
  }
}

export const serialize = (data) => JSON.stringify(data, null, 2) + "\n"

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = fileURLToPath(new URL("./data.json", import.meta.url))
  const data = build()
  writeFileSync(out, serialize(data))
  console.log(
    `목 데이터 → ${out} — 계정 ${data.accounts.length} · 분류 ${data.categories.length} · 상품 ${data.products.length} · 배너 ${data.banners.length} · 주문 ${data.orders.length} · 견적 ${data.quotes.length} · 공지 ${data.notices.length}`
  )
}
