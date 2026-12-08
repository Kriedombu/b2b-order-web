// 화면 글 한곳(6차 고침 ② 문구 모으기 · 2026-11-14 — 문체는 합니다체)
// - 구조: 화면 · 부품마다 객체 하나(이름 = 파일 경로 — 예: myOrdersIdPage = app/(site)/my/orders/[id]/page.tsx) + 세 곳 넘게 같이 쓰는 글은 common
// - 값 바꿔 끼우기는 함수(인자 순서 = 글 안의 차례). 다른 언어 판은 같은 키로 이 파일을 하나 더 두면 된다(라이브러리 없음)
// - 문체: 합니다체(「~했습니다」 · 「~해 주십시오」 · 「~할 수 있습니다」) — pnpm check:copy가 해요체를 막는다
// - 여기 없는 글: 거절 글(lib/api/messages.ts — 백엔드 src/messages.ts가 바이트 사본) · 사이트 값(lib/site.ts — 규칙 6) · 연결 끊김 글(lib/api/client.ts) · 목 API(lib/mock — 서버 몫) · 개발자 칸(검토 막대)
// - 키 이름은 글 첫머리의 로마자(옮길 때 만든 이름) — 뜻을 바꾸면 키는 그대로 두고 값만 고친다
// - 화면은 이름 있는 묶음을 따로 들인다(import { cartCartView as tx } …) — 클라이언트 묶음에 필요한 묶음만 실린다. ko(모두)는 검사 스크립트 · 번역용
// Node가 바로 읽는다(검사 스크립트 scripts/flow/*.mjs — 타입 제거) — 지울 수 있는 문법만

export const common = {
  jangbaguni: "장바구니",
  rogeuin: "로그인",
  jamsiDwiDasiSidohae:
    "잠시 뒤 다시 시도해 주십시오. 계속 안 되면 고객센터에 알려 주십시오.",
  jumunseo: "주문서",
  sangpumBoreoGagi: "상품 보러 가기",
  jaegogaMojarapnida: "재고가 모자랍니다",
  panmaeJungjidoen: "판매 중지된 상품입니다",
  dasiSido: "다시 시도",
  homeuro: "홈으로",
  jamsiDwiDasiSidohae2: "잠시 뒤 다시 시도해 주십시오.",
  jeonche: "전체",
  munuihagi: "문의하기",
  hom: "홈",
  gongjisahang: "공지사항",
  maipeiji: "마이페이지",
  jumunNaeyeok: "주문 내역",
  gyeonjeokNaeyeok: "견적 내역",
  naeMunui: "내 문의",
  gyeonjeokham: "견적함",
  gyeoljeNaeyeok: "결제 내역",
  baesongHyeonhwang: "배송 현황",
  gaipSangtae: "가입 상태",
  gyejeongJeongbo: "계정 정보",
  gogaeksenteo: "고객센터",
  georaecheoGaip: "거래처 가입",
  bimilbeonhoByeongyeong: "비밀번호 변경",
  sangho: "상호",
  saeopjadeungrokbeonho: "사업자등록번호",
  daepyoja: "대표자",
  munui: "문의",
  jumun: "주문",
  sangpum: "상품",
  eopeum: "없음",
  sangtae: "상태",
  jumuneunGeoraecheo: "주문은 거래처 계정으로 봅니다.",
  georaecheoSeungini: "거래처 승인이 끝나면 주문할 수 있습니다.",
  jumun2: "주문 ",
  gae: "개",
  juso: "주소",
  saeChang: "(새 창)",
  gonggeupgaHapgye: "공급가 합계",
  bugase10: "부가세(10%)",
  baesongbi: "배송비",
  gyeoljeGeumaek: "결제 금액",
  chwiso: "취소",
  damdangjaDongjak: "담당자 동작",
  banpum: "반품",
  pummok: "품목",
  banpumBulga: "반품 불가",
  suryang: "수량",
  mukeum: "묶음",
  geumaek: "금액",
  jumunbeonho: "주문번호",
  gyeolje: "결제",
  segeumgyesanseoJeongbo: "세금계산서 정보",
  mutongjangIpgeum: "무통장 입금",
  kadeu: "카드",
  hoewonTaltoe: "회원 탈퇴",
  gyeoljeSudan: "결제 수단",
  georaecheoSeungini2: "거래처 승인이 끝나면 견적을 요청할 수 있습니다.",
  sinsangpum: "신상품",
  bimilbeonhoJaeseoljeong: "비밀번호 재설정",
  jeoncheSangpumBogi: "전체 상품 보기",
  banpumBulgaPummok: "반품 불가 품목",
  bulreooneunJung: "불러오는 중",
  gaipSangtaeBogi: "가입 상태 보기",
  jumuneulBulreooji:
    "주문을 불러오지 못했습니다. 로그인했는지 확인한 뒤 다시 열어 주십시오.",
  kadeuGyeolje: "카드 결제",
  jumuneuroDolagagi: "주문으로 돌아가기",
  imeileulHwakinhaeJusipsio: "이메일을 확인해 주십시오",
  n8jaIsangIpryeokhaeJusipsio: "8자 이상 입력해 주십시오",
  bimilbeonhogaIlchihaji: "비밀번호가 일치하지 않습니다",
  n8jaIsang: "8자 이상",
  yeonrakcheo: "연락처",
  datgi: "닫기",
  changDatgi: "창 닫기",
  bogi: " 보기",
  sakje: "삭제",
  gyeonjeokhameDamgi: "견적함에 담기",
  jaegoEopeum: "재고 없음",
  mukeum2: "묶음 · ",
  mukeumDanwi: "묶음 단위",
} as const

export const appCartPage = {
  jangbagunireulBulreooneun: "장바구니를 불러오는 중입니다",
  rogeuinhamyeon: "로그인하면 장바구니를 이용할 수 있습니다",
  jangbagunineunGeoraecheo:
    "장바구니는 거래처 계정에 저장됩니다 — 다른 기기에서도 그대로 보입니다.",
  georaecheoSeungini:
    "거래처 승인이 끝나면 거래처 가격으로 담고 주문할 수 있습니다.",
  jangbagunireulBulreooji: "장바구니를 불러오지 못했습니다",
  sangpumJumunDanwi: "상품 주문 단위",
} as const

export const appCheckoutPage = {
  jumunseoreulBulreooneun: "주문서를 불러오는 중입니다",
  rogeuinhamyeonJumunhalSu: "로그인하면 주문할 수 있습니다",
  jumuneunGeoraecheo: "주문은 거래처 계정으로만 받습니다.",
  gaipSeunginDwieJumunhalSu: "가입 승인 뒤에 주문할 수 있습니다",
  georaecheoSeungini:
    "거래처 승인이 끝나면 거래처 가격으로 주문할 수 있습니다.",
  jumunseoGyeonjeokJeonhwan: "주문서 — 견적 전환",
  jumunseoreulBulreooji: "주문서를 불러오지 못했습니다",
  iGyeonjeokeunJumuneuro: (v: unknown) =>
    `이 견적은 주문으로 전환할 수 없습니다 — ${String(v)}`,
  gyeonjeokseoBogi: "견적서 보기",
  gyeonjeokseoUiPummok: (number: unknown) =>
    `견적서 ${String(number)}의 품목 · 수량 · 견적 단가 그대로 주문합니다. 배송지와 결제 수단만 선택합니다.`,
  jumunhalSuEopneunPummoki: (stuck: unknown) =>
    `주문할 수 없는 품목이 ${String(stuck)}개 있습니다`,
  gyeonjeokDwieJaegoga:
    "견적 뒤에 재고가 모자라거나 판매가 중지되었습니다. 견적서로 돌아가 담당자에게 문의해 주십시오.",
  gyeonjeokseoro: "견적서로",
  gyeoljereulMachijiAneun: "결제를 마치지 않은 주문이 있습니다",
  jumunIKadeuGyeoljeDaegi: (number: unknown, won: unknown) =>
    `주문 ${String(number)}(${String(won)})이 카드 결제 대기 중입니다. 장바구니는 주문할 때 비워졌습니다. 주문에서 결제를 이어서 해 주십시오.`,
  gyeoljeIeoseoHagi: "결제 이어서 하기",
  jumunhalSangpumi: "주문할 상품이 없습니다",
  jangbagunigaBieotseupnida:
    "장바구니가 비었습니다. 상품을 담은 뒤 주문서를 열어 주십시오.",
  jumunhalSuEopneunSangpumi: (stuck: unknown) =>
    `주문할 수 없는 상품이 ${String(stuck)}개 있습니다`,
  jaegogaMojarageonaPanmae:
    "재고가 모자라거나 판매 중지되었거나 수량이 주문 기준에 맞지 않는 상품을 장바구니에서 삭제하거나 수정한 후 주문해 주십시오.",
  jangbagunieseoSujeong: "장바구니에서 수정",
  mukeum: (sku: unknown, packLabel: unknown, quantity: unknown, v: unknown) =>
    `${String(sku)} · ${String(packLabel)} · ${String(quantity)}묶음${String(v)}`,
  dameulTtaeEseoGagyeoki: (won: unknown) =>
    `담을 때 ${String(won)}에서 가격이 바뀌었습니다 — 현재 가격으로 주문합니다`,
  jumunhalSuEopneun: "주문할 수 없는 상품입니다",
  suryangiJumunGijuneMatji: (moq: unknown, step: unknown) =>
    `수량이 주문 기준에 맞지 않습니다 — 최소 ${String(moq)}묶음 · ${String(step)}묶음 단위(장바구니에서 수량 수정)`,
  mukeumGyeonjeokDanga: (
    sku: unknown,
    packLabel: unknown,
    quantity: unknown,
    won: unknown
  ) =>
    `${String(sku)} · ${String(packLabel)} · ${String(quantity)}묶음 × ${String(won)}(견적 단가)`,
  damdangjagaAjik:
    "담당자가 아직 견적서를 보내지 않았습니다. 견적서가 오면 메일로 알려 드립니다.",
  imiJumuneuroJeonhwandoen:
    "이미 주문으로 전환된 견적입니다. 견적서 하나는 한 번만 주문으로 전환할 수 있습니다.",
  yuhyogihaniJinaGeuDangaro:
    "유효기한이 지나 그 단가로 주문할 수 없습니다. 같은 품목으로 견적을 다시 요청해 주십시오.",
  gyeonjeokseoreulDasi: "견적서를 다시 확인해 주십시오.",
} as const

export const appCheckoutPayIdFailPage = {
  gyeoljeHwakin: "결제 확인",
  gyeoljechangeul: "결제창을 닫았습니다",
  kadeuGyeoljegaDoeji: "카드 결제가 되지 않았습니다",
} as const

export const appCheckoutPayIdPage = {
  gyeoljechangSiheom: "결제창(시험)",
  siheomGyeoljechangSiljero: "시험 결제창 — 실제로 결제되지 않습니다",
  mutongjangJumuniraKadeu:
    "무통장 주문이라 카드 결제창이 없습니다. 아래 계좌로 입금해 주십시오.",
  oeGeon: (firstLineName: unknown, v: unknown) =>
    `${String(firstLineName)} 외 ${String(v)}건`,
  chwisoreulYocheonghan: "취소를 요청한 주문입니다.",
  chwisodoenJumunipnida: "취소된 주문입니다.",
  gyeoljeGihaniJina:
    "결제 기한이 지나 결제할 수 없습니다. 곧 자동으로 취소됩니다.",
  hwanbulhanJumunipnida: "환불한 주문입니다.",
  imiGyeoljehanJumunipnida: "이미 결제한 주문입니다.",
} as const

export const appCheckoutPayIdSuccessPage = {
  gyeoljeHwakin: "결제 확인",
  gyeoljeJeongbogaIJumungwa:
    "결제 정보가 이 주문과 달라 결제를 마치지 않았습니다. 돈은 빠져나가지 않습니다.",
  jumuneuroDolagaDasi: "주문으로 돌아가 다시 결제하기",
} as const

export const appError = {
  peijireulPyosihaji: "페이지를 표시하지 못했습니다",
  jamsiMunjega:
    "잠시 문제가 생겼습니다. 다시 시도하거나 홈으로 돌아가 주십시오. 계속되면 고객센터에 알려 주십시오.",
} as const

export const appFaqPage = {
  jajuMutneunJilmun: "자주 묻는 질문",
  jajuMutneunJilmuneul: "자주 묻는 질문을 불러오는 중입니다",
  jajuMutneunJilmuneul2: "자주 묻는 질문을 불러오지 못했습니다",
  jilmunKategori: "질문 카테고리",
  jajuMutneunJilmuniAjik: "자주 묻는 질문이 아직 없습니다",
  gunggeumhanJeomeunMunuiro: "궁금한 점은 문의로 남겨 주십시오.",
  chatneunDapiEopseupnikka: "찾는 답변이 없습니까?",
  georaecheoGyejeongeuro:
    "· 거래처 계정으로 남기면 마이페이지 내 문의에서 답변을 봅니다.",
  chulgoIljeongUnyeong: "출고 일정 · 운영 안내는",
  eseoHwakinhasipsio: "에서 확인하십시오.",
} as const

export const appSupportPage = {
  gogaeksenteo: "고객센터",
  mueoseulDowadeurilkkayo: "어떤 도움이 필요하십니까?",
  dowadeurilkkayoText:
    "자주 묻는 질문에서 먼저 찾아보시고, 답이 없으면 1:1 문의로 남겨 주십시오. 답변은 내 문의 내역에서 봅니다.",
  ilDaeIlMunuihagi: "1:1 문의하기",
  naeMunuiNaeyeok: "내 문의 내역",
  faqGeomsaek: "자주 묻는 질문 검색",
  faqGeomsaekPlaceholder: "궁금한 말로 검색(예: 반품 · 입금 기한)",
  faqKategori: "자주 묻는 질문 카테고리",
  faqTop: "자주 묻는 질문",
  jeoncheBogi: "전체 보기",
  geomsaekGyeolgwa: (q: unknown, n: unknown) =>
    `「${String(q)}」 검색 결과 ${String(n)}개`,
  geomsaekGyeolgwaEopseum: (q: unknown) =>
    `「${String(q)}」에 맞는 질문이 없습니다.`,
  faqBulreooji: "자주 묻는 질문을 불러오지 못했습니다",
  chatneunDapiEopseumyeon:
    "찾는 답변이 없으면 1:1 문의하기로 물어봐 주십시오. 담당자가 확인해 답변합니다.",
  gongji: "공지사항",
  gongjiBulreooji: "공지사항을 불러오지 못했습니다",
  gongjiEopseum: "공지사항이 없습니다.",
  deoBogi: "더 보기",
  gogaeksenteoAnnae: "고객센터 안내",
  gogaeksenteoAnnaeText:
    "거래가 정지된 계정은 로그인할 수 없습니다. 정지 사유 · 해제는 전화나 이메일로 문의해 주십시오.",
  gojeong: "고정",
} as const

export const appGlobalError = {
  munjegaSaenggyeotseupnida: "문제가 생겼습니다",
  saiteureulYeolji: "사이트를 열지 못했습니다",
  jamsiMunjega:
    "잠시 문제가 생겼습니다. 다시 시도하거나 홈으로 돌아가 주십시오.",
} as const

export const appLayout = {
  georaeJeongjiAnnae: "거래 정지 안내",
  seunginDaegi: "승인 대기",
  banryeo: "반려",
  jeongji: "정지",
  nim: (name: unknown) => `${String(name)} 님`,
  georaecheo: "거래처",
  taltoe: "탈퇴",
  geomtoDogu: "검토 도구",
  sangpumMokrok: "상품 목록",
  sangseTaekbaeBakseu1ho: "상세(택배 박스 1호)",
  jumunWanryoMutongjangDaegi: "주문 완료(무통장 대기)",
  jumunWanryoKadeuSilpae: "주문 완료(카드 실패)",
  gyeonjeokseoDochak: "견적서(도착)",
  jumunSangseChulgo: "주문 상세(출고)",
  gaip: "가입",
  segeumgyesanseo: "세금계산서",
  munuiDapbyeonWanryo: "문의(답변 완료)",
} as const

export const appLoginPage = {
  georaecheoGyejeongeuro:
    "거래처 계정으로 로그인하면 거래처 가격으로 주문 · 견적을 이용할 수 있습니다.",
  rogeuinhaetseupnida: " 로그인했습니다.",
  maipeijiro: "마이페이지로",
  ijeonPeijiro: "이전 페이지로",
  bimilbeonhoChatgi: "비밀번호 찾기",
  gaiphanImeiliGieoknaji:
    "가입한 이메일이 기억나지 않으면 고객센터로 전화해 주십시오 —",
} as const

export const appMyAccountPage = {
  gyejeongJeongboreul: "계정 정보를",
  naeJeongbo: "내 정보",
  rogeuinImeil: "로그인 이메일",
  rogeuinImeileun: "로그인 이메일은",
  roMunuihaeBakkulSu: "로 문의해 바꿀 수 있습니다.",
  hoesaSaeopjaJeongbo: "회사(사업자) 정보",
  sincheongil: "신청일",
  girokEopeum: "기록 없음",
  sangho:
    "상호 · 사업자등록번호 · 대표자는 승인에 쓴 정보라 화면에서 바꾸지 않습니다. 바꾸려면",
  roAlryeoJusipsio: "로 알려 주십시오 — 담당자가 확인한 후 수정합니다.",
  hoesaYeonrakcheo: "회사 연락처",
  damdangjaJeongbo: "담당자 정보",
} as const

export const appMyInquiriesIdPage = {
  rogeuinhamyeonMunuireulBol: "로그인하면 문의를 볼 수 있습니다",
  munuineunGeoraecheo: "문의는 거래처 계정으로 봅니다.",
  munuireulBulreooji: "문의를 불러오지 못했습니다",
  munuiga: "문의가 접수되었습니다",
  dapbyeoniDeungrokdoemyeonI: "답변이 등록되면 이 화면에 보입니다.",
  dapbyeonWanryo: "답변 완료",
  dapbyeonDaegi: "답변 대기",
  jakseongil: "작성일 ",
  sangpum: "· 상품",
  jumun: "· 주문",
  munuiNaeyong: "문의 내용",
  dapbyeon: "답변",
  dapbyeonSujeongdoem: "답변 수정됨 · ",
  damdangjagaHwakinhago:
    "담당자가 확인하고 있습니다. 답변이 등록되면 이 화면에 보입니다.",
  naeMunuiMokrok: "내 문의 목록",
} as const

export const appMyInquiriesNewPage = {
  jumun: (number: unknown) => `주문 ${String(number)}`,
  rogeuinhamyeonMunuireul: "로그인하면 문의를 남길 수 있습니다",
  dapbyeoneunMaipeijiNae:
    "답변은 마이페이지 내 문의에서 확인할 수 있습니다. 가입 전이면 고객센터 전화로 물어 주십시오.",
  gyeonjeok: "견적 ",
  uiNaeyongeulJemokNaeyonge:
    "의 내용을 제목 · 내용에 입력해 두었습니다. 수정해서 보내도 됩니다.",
  gwanryeon: "관련 ",
  yeongyeolAnHam: "연결 안 함",
  munui: (label: unknown) => `${String(label)} 문의`,
  gyeonjeokMunui: (number: unknown) => `견적 ${String(number)} 문의`,
  gyeonjeokJumunhalSuEopneun: (number: unknown, length: unknown) =>
    `견적 ${String(number)} — 주문할 수 없는 품목 ${String(length)}개`,
  gyeonjeokUiPummokJung: (number: unknown) =>
    `견적 ${String(number)}의 품목 중 지금 주문할 수 없는 품목이 있습니다.`,
  mukeum: (name: unknown, sku: unknown, quantity: unknown, v: unknown) =>
    `- ${String(name)}(${String(sku)}) ${String(quantity)}묶음 — ${String(v)}`,
  wonhaneunCheoriPilyohan: "원하는 처리(필요한 항목만 남겨 주십시오):",
  ipgoYejeongilAnnae: "- 입고 예정일 안내",
  daecheSangpumJean: "- 대체 상품 제안",
  iPummokeulSakjehageona: "- 이 품목을 삭제하거나 수량을 수정한 견적서",
} as const

export const appMyInquiriesPage = {
  munuireulBulreooneun: "문의를 불러오는 중입니다",
  rogeuinhamyeonMunuireul: "로그인하면 문의를 남기고 볼 수 있습니다",
  munuineunGeoraecheo:
    "문의는 거래처 계정으로 남깁니다(승인 대기 중에도 됩니다).",
  munuireulBulreooji: "문의를 불러오지 못했습니다",
  munuiNaeyeokiEopseupnida: "문의 내역이 없습니다",
  sangpumJumunGaipe:
    "상품 · 주문 · 가입에 궁금한 점을 남기면 담당자가 답변합니다.",
  geonJung: (total: unknown, from: unknown, v: unknown) =>
    `${String(from)}–${String(v)} / ${Number(total).toLocaleString("ko-KR")}건`,
  jemok: "제목",
  gwanryeonHangmok: "관련 항목",
  jakseongil: "작성일",
  dapbyeonWanryo: "답변 완료",
  dapbyeonDaegi: "답변 대기",
} as const

export const appMyOrdersIdPage = {
  jumun: (number: unknown) => `주문 ${String(number)}`,
  jumuneulBulreooneun: "주문을 불러오는 중입니다",
  rogeuinhamyeonJumuneulBol: "로그인하면 주문을 볼 수 있습니다",
  jumuneulBulreooji: "주문을 불러오지 못했습니다",
  georaecheoJeonhwaYocheong: "거래처 전화 요청(담당 김하나)으로 취소했습니다",
  georaeMyeongseseo: "거래 명세서",
  inswae: (doc: unknown) => `${String(doc)} 인쇄`,
  jumunPummok: "주문 품목 ",
  danganeunJumunhanTtae:
    "단가는 주문한 때 고정된 값입니다 — 현재 공급가가 바뀌어도 이 주문 금액은 그대로입니다.",
  gyeonjeokseoeseo: "견적서에서 전환한 주문(",
  gyeonjeokseoBogi: "견적서 보기",
  jumunPummok2: "주문 품목",
  baesong: "배송",
  batneunBun: "받는 분",
  memo: "메모",
  chulgo: "출고",
  songjangbeonho: "송장번호",
  songjangbeonhoBoksa: (trackingNo: unknown) =>
    `송장번호 ${String(trackingNo)} 복사`,
  songjangbeonhoreul: "송장번호를",
  baesongJohoe: " 배송 조회",
  baesongjireul: "배송지를 바꾸려면 출고 전에 취소 뒤 다시 주문해 주십시오.",
  damdangjaChwiso: "담당자 취소",
  chwisoYocheong: "취소 요청",
  banpumYocheong: "반품 요청",
  damdangjagaJumuneul:
    "담당자가 주문을 취소했습니다. 궁금한 점은 고객센터로 문의해 주십시오.",
  yocheong: "요청",
  sayu: "사유",
  hwanbulGyejwa: "환불 계좌",
  boaneulWihaeGyejwa: "보안을 위해 계좌 번호는 끝 4자리만 보입니다",
  jinhaengIryeok: "진행 이력",
  damdangjaJeongjeong: " (담당자 정정)",
  iJumunMunuihagi: "이 주문 문의하기",
  jumunNaeyeokeuro: "주문 내역으로",
  songjangJeongboSujeong: "송장 정보 수정",
  yocheongGeojeolDolagam: (josa: unknown) =>
    `요청 거절 — ${String(josa)} 돌아감`,
  yocheongGeodumDolagam: (josa: unknown) =>
    `요청 거둠 — ${String(josa)} 돌아감`,
  hwanbulWanryo: "환불 완료",
  yocheongi: (word: unknown) => `${String(word)} 요청이 거절되었습니다`,
  yocheongeul: (word: unknown) => `${String(word)} 요청을 거두었습니다`,
  geojeol: "거절",
  geodunTtae: "거둔 때",
  pilyohamyeonDasi: (word: unknown) =>
    `필요하면 다시 ${String(word)} 요청할 수 있습니다.`,
  gunggeumhanJeomeunI: "궁금한 점은 이 주문으로 문의해 주십시오.",
  imiChulgoJunbireulMachyeo:
    "이미 출고 준비를 마쳐 취소할 수 없습니다. 받으신 뒤 반품으로 요청해 주십시오.",
  banpumhalSuEopneun: "반품할 수 없는 주문입니다",
  banpumBulgaPummokiDeuleo:
    "반품 불가 품목이 들어 있어 이 주문은 반품을 신청할 수 없습니다. 문제가 있으면 이 주문으로 문의해 주십시오.",
  banpumeun: "반품은 ",
  kkajiSincheonghalSu: "까지 신청할 수 있습니다",
  chulgoilrobuteoIl: (returnDays: unknown) =>
    `(출고일로부터 ${String(returnDays)}일)`,
  gyohwaneunBatjiAnseupnida: ". 교환은 받지 않습니다.",
  banpumSincheongGihani:
    "반품 신청 기한이 지났습니다. 문제가 있으면 이 주문으로 문의해 주십시오.",
  hwakjeongDanga: "확정 단가",
} as const

export const appMyOrdersPage = {
  gyeonjeokJumun: "견적 주문",
  gyeonjeokJumunLabel: (number: unknown) =>
    `견적 주문 — 주문 ${String(number)}의 견적 보기`,
  jumunNaeyeokeulBulreooneun: "주문 내역을 불러오는 중입니다",
  rogeuinhamyeonJumun: "로그인하면 주문 내역을 볼 수 있습니다",
  jumunNaeyeokeulBulreooji: "주문 내역을 불러오지 못했습니다",
  giganeulHwakinhageonaJamsi: "기간을 확인하거나 잠시 뒤 다시 시도해 주십시오.",
  chatneunJumuniEopseupnida: "찾는 주문이 없습니다",
  jumunbeonhoPummokIreum: "주문번호 · 품목 이름 · 품번을 다시 확인해 주십시오.",
  geomsaekeoJiugi: "검색어 지우기",
  jogeoneMatneunJumuni: "조건에 맞는 주문이 없습니다",
  sangtaenaGiganeulBakkwo: "상태나 기간을 바꿔 보십시오.",
  pilteoChogihwa: "필터 초기화",
  ajikJumuniEopseupnida: "아직 주문이 없습니다",
  sangpumeulJangbagunieDama: "상품을 장바구니에 담아 주문해 주십시오.",
  geonJung: (total: unknown, first: unknown, last: unknown) =>
    `${String(first)}–${String(last)} / ${Number(total).toLocaleString("ko-KR")}건`,
  jumunChatgi: "주문 찾기",
  jumunbeonhoPummokIreum2: "주문번호 · 품목 이름 · 품번",
  chatgi: "찾기",
  jumunSangtae: "주문 상태",
  chatgiGigan: "찾기 · 기간",
  jumunGigan: "주문 기간",
  sijakil: "시작일",
  jongryoil: "종료일",
  giganJeokyong: "기간 적용",
  giganChogihwa: "기간 초기화",
  sijakiliJongryoilboda:
    "시작일이 종료일보다 늦습니다. 시작일을 종료일과 같거나 앞선 날로 바꿔 주십시오.",
  oeGae: (v: unknown) => ` 외 ${String(v)}개`,
  jaejumun: "재주문",
} as const

export const appMyPage = {
  maipeijireul: "마이페이지를",
  maipeijireulBulreooneun: "마이페이지를 불러오는 중입니다",
  damdangja: "담당자 ",
  iyongGwonhan: "이용 권한",
  gyeonjeokYocheong: "견적 요청 ",
  ganeung: "가능",
  bulga: "불가",
  choegeunJumun: "최근 주문",
  jumunNaeyeokJeonche: "주문 내역 전체",
  oeGae: (v: unknown) => ` 외 ${String(v)}개`,
  ajikJumuniEopseupnida: "아직 주문이 없습니다.",
  choegeunJumuneulBulreooji: "최근 주문을 불러오지 못했습니다.",
  barogagi: "바로가기",
} as const

export const appMyPaymentsPage = {
  gyeoljeNaeyeokeul: "결제 내역을",
  gyeoljeNaeyeokeul2: "결제 내역을 불러오는 중입니다",
  gyeoljeNaeyeokeulBulreooji: "결제 내역을 불러오지 못했습니다",
  mutongjangIpgeumeun:
    "무통장 입금은 담당자가 입금을 확인하면 「결제 완료」가 됩니다. 환불은 무통장이면 입력하신 계좌로, 카드면 카드 취소로 돌아갑니다.",
  ajikGyeoljegaEopseupnida: "아직 결제가 없습니다",
  jumunhamyeonGyeolje: "주문하면 결제 수단과 상태가 여기에 쌓입니다.",
  geonJung: (total: unknown, from: unknown, v: unknown) =>
    `${String(from)}–${String(v)} / ${Number(total).toLocaleString("ko-KR")}건`,
  ilsi: "일시",
} as const

export const appMyQuotesIdPage = {
  naeryeogatseupnida: "내려갔습니다",
  ollagatseupnida: "올라갔습니다",
  gyeonjeok: (number: unknown) => `견적 ${String(number)}`,
  gyeonjeok2: "견적",
  gyeonjeokeulBulreooneun: "견적을 불러오는 중입니다",
  rogeuinhamyeonGyeonjeokeul: "로그인하면 견적을 볼 수 있습니다",
  gyeonjeokeunGeoraecheo: "견적은 거래처 계정으로 봅니다.",
  gyeonjeokeulBulreooji: "견적을 불러오지 못했습니다",
  gyeonjeokseo: "견적서",
  gyeonjeok3: "견적 ",
  yocheong: "요청 ",
  gyeonjeokseoBalhaeng: (kstDateTime: unknown) =>
    ` · 견적서 발행 ${String(kstDateTime)}`,
  chaGyeonjeokseo: "차 견적서",
  yuhyogihanKkaji: (untilLabel: unknown) =>
    ` · 유효기한 ${String(untilLabel)}까지`,
  jumuneuroJeonhwan: "주문으로 전환",
  gyeonjeokseoInswae: "견적서 인쇄",
  pummok: "품목 ",
  gyeonjeokPummok: "견적 품목",
  yocheongMemo: "요청 메모",
  memoEopeum: "메모 없음",
  damdangjaDap: "담당자 답변",
  gyeonjeokHapgye: "견적 합계",
  gyeonjeokseogaOmyeon:
    "견적서가 오면 품목별 견적 단가와 합계가 여기에 보입니다.",
  gyeonjeokNaeyeokeuro: "견적 내역으로",
  jinanGyeonjeokseoHapgye: "지난 견적서 합계",
  jinanGyeonjeokseowa: "지난 견적서와 합계가 같습니다",
  jinanGyeonjeokseoboda: (won: unknown, v: unknown) =>
    `지난 견적서보다 ${String(won)} ${String(v)}`,
  naeryeogatseupnida2: "내려갔습니다",
  olragatseupnida: "올라갔습니다",
  jumunhalSuEopneunPummoki: "주문할 수 없는 품목이 ",
  gaeIteoJigeumeunJumuneuro: "개 있어 지금은 주문으로 전환할 수 없습니다",
  gyeonjeokDwieJaegoga:
    "견적 뒤에 재고가 모자라거나 판매가 중지되었습니다. 입고 예정 · 대체 상품 · 수량을 수정한 견적서는 담당자에게 문의해 주십시오. 견적함에 다시 담아 새로 요청해도 됩니다.",
  damdangjaegeMunuihagi: "담당자에게 문의하기",
  damdangjaga: "담당자가 견적서를 쓰고 있습니다",
  gyeonjeokseogaOmyeonI:
    "견적서가 오면 이 화면과 담당자 이메일로 알려 드립니다.",
  jaegogaMojaranPummokeun:
    " 재고가 모자란 품목은 견적서가 온 뒤에도 모자라면 주문으로 전환할 수 없습니다 — 입고 일정은 담당자에게 문의해 주십시오.",
  gyeonjeokseogaWatseupnida: "견적서가 왔습니다",
  yuhyogihan: "유효기한",
  aneJumuneuroJeonhwan:
    " 안에 「주문으로 전환」하면 이 견적 단가 · 수량 그대로 주문합니다. 이 견적으로 낸 주문을 취소했다면 유효기한 안에서 같은 견적으로 다시 주문할 수 있습니다.",
  jumuneuroJeonhwandoen: "주문으로 전환된 견적입니다",
  geuJumunBogi: "그 주문 보기",
  damdangjagaGyeonjeokeul: "담당자가 견적을 거절했습니다",
  geojeolSayu: "거절 사유",
  gyeonjeokhameuroIdong: "견적함으로 이동",
  yocheongeulGeodun: "요청을 거둔 견적입니다",
  damdangjaneunI:
    "담당자는 이 견적서를 쓰지 않습니다. 같은 품목이 필요하면 견적함에 담아 다시 요청해 주십시오.",
  yuhyogihaniJinan: "유효기한이 지난 견적입니다",
  iDangaroneunJumunhalSu:
    "이 단가로는 주문할 수 없습니다. 같은 품목을 견적함에 담아 다시 요청해 주십시오.",
  hyeonjaeJaegogaMojarapnida: "현재 재고가 모자랍니다 — 담당자가 확인합니다",
  gyeonjeokDanga: "견적 단가",
  hyeonjaeGonggeupga: "현재 공급가",
  panmaeJungji: "판매 중지",
  gyeonjeoki: "견적이 ",
  nateum: "낮음",
  nopeum: "높음",
  ijeonGyeonjeok: "이전 견적 ",
  dasiYocheonghanGyeonjeok: "다시 요청한 견적 ",
  ijeonDaumGyeonjeok: "이어진 견적",
  gyeonjeokseoGirok: "견적서 기록",
  gyeonjeokseoGirokDescription:
    "담당자가 견적서를 보낼 때마다 한 판씩 남습니다. 최근 판부터 보입니다.",
  cha: (no: unknown) => `${String(no)}차`,
  jigeumGyeonjeokseo: "지금 견적서",
  bonaenNal: "보낸 날",
  bonaenNalMoreum: "기록 없음",
  hapgye: "합계",
  dap: "답변",
  dapEopeum: "답변 없음",
  jinanGyeonjeokseoImnida: "지난 견적서입니다. 이 단가로는 주문할 수 없습니다.",
  pummokbyeolDanga: "품목별 단가 보기",
  pummokbyeolDangaPyo: (no: unknown) => `${String(no)}차 견적서 품목별 단가`,
  pummokEopeum: "(지금 없는 품목)",
} as const

export const appMyQuotesPage = {
  gyeonjeokNaeyeokeul: "견적 내역을 불러오는 중입니다",
  rogeuinhamyeonGyeonjeok: "로그인하면 견적 내역을 볼 수 있습니다",
  gyeonjeokeunGeoraecheo: "견적은 거래처 계정으로 요청하고 봅니다.",
  gyeonjeokNaeyeokeul2: "견적 내역을 불러오지 못했습니다",
  gyeonjeokeul: "견적을 요청했습니다",
  damdangjaga:
    "담당자가 견적서를 보내면 이 목록과 담당자 이메일로 알려 드립니다.",
  gyeonjeokiEopseupnida: (v: unknown) => `「${String(v)}」 견적이 없습니다`,
  ajikYocheonghanGyeonjeoki: "아직 요청한 견적이 없습니다",
  sangpumeulGyeonjeokhame: "상품을 견적함에 담고 견적을 요청해 주십시오.",
  iDeunggeupeunGyeonjeok: "이 등급은 견적 요청을 이용할 수 없습니다.",
  jeoncheBogi: "전체 보기",
  gyeonjeokhameuro: "견적함으로",
  geonJung: (total: unknown, from: unknown, to: unknown) =>
    `${String(from)}–${String(to)} / ${Number(total).toLocaleString("ko-KR")}건`,
  gyeonjeokSangtae: "견적 상태",
  gyeonjeokbeonho: "견적번호",
  singyu: "신규",
  yocheong: "요청",
  oeGae: (v: unknown) => ` 외 ${String(v)}개`,
  cha: "차",
  gyeonjeokHapgye: "견적 합계",
  gyeonjeokDaegi: "견적 대기",
  yuhyogihan: "유효기한",
  kkaji: "까지",
  ajikEopeum: "아직 없음",
} as const

export const appMyShippingPage = {
  baesongHyeonhwangeul: "배송 현황을",
  baesongHyeonhwangeul2: "배송 현황을 불러오는 중입니다",
  baesongHyeonhwangeul3: "배송 현황을 불러오지 못했습니다",
  chulgoJunbiJung: "출고 준비 중 ",
  geon: "건",
  oeGae: (v: unknown) => ` 외 ${String(v)}개`,
  chulgoreulJunbihago:
    "출고를 준비하고 있습니다 — 택배사 · 송장번호는 출고되면 보입니다",
  chulgodoenJumun: "출고된 주문",
  taekbaeJohoeneunTaekbaesa:
    "택배 조회는 택배사 페이지에서 송장번호로 합니다. 받은 뒤 문제가 있으면 반품 기한 안에 주문 상세에서 반품을 요청해 주십시오.",
  chulgo: "출고 ",
  banpumhalSuEopneunJumun: " · 반품할 수 없는 주문(반품 불가 품목 포함)",
  banpumSincheongKkaji: (untilLabel: unknown) =>
    ` · 반품 신청 ${String(untilLabel)}까지`,
  baesongJohoe: " 배송 조회",
  geonJung: (total: unknown, from: unknown, v: unknown) =>
    `${String(from)}–${String(v)} / ${Number(total).toLocaleString("ko-KR")}건`,
  chulgodoenJumuneunAjik:
    "출고된 주문은 아직 없습니다. 출고되면 택배사 · 송장번호가 여기에 보입니다.",
  baesongJunginJumuni: "배송 중인 주문이 없습니다",
  chulgodoemyeonTaekbaesa:
    "출고되면 택배사 · 송장번호가 여기에 보입니다. 진행 중인 주문은 주문 내역에서 봅니다.",
  jumunNaeyeokBogi: "주문 내역 보기",
} as const

export const appMyStatusPage = {
  rogeuinhamyeonGaip: "로그인하면 가입 상태를 볼 수 있습니다",
  gaipSincheonghanImeilro: "가입 신청한 이메일로 로그인해 주십시오.",
  seungindoen: "승인된 거래처입니다",
  georaecheoGagyeokeuroJumun:
    " — 거래처 가격으로 주문 · 견적을 이용할 수 있습니다.",
  maipeijiro: "마이페이지로",
} as const

export const appMyTaxInfoPage = {
  segeumgyesanseoJeongboreul: "세금계산서 정보를",
  segeumgyesanseoJeongboreul2: "세금계산서 정보를 불러오지 못했습니다",
  ajikSegeumgyesanseo: "아직 세금계산서 정보를 입력하지 않았습니다",
  hoesaJeongboroKaneulChaewo:
    "회사 정보로 칸을 채워 두었습니다. 업태 · 종목과 세금계산서 수신 이메일을 입력해 저장해 주십시오.",
  segeumgyesanseoBalhaengeun:
    "세금계산서 발행은 담당자가 합니다(자동 발행은 다음 단계).",
} as const

export const appMyWithdrawPage = {
  rogeuinhamyeonTaltoehalSu: "로그인하면 탈퇴할 수 있습니다",
  taltoehalGyejeongeuro: "탈퇴할 계정으로 로그인해 주십시오.",
  taltoehamyeonGateunImeilro:
    "탈퇴하면 같은 이메일로 로그인할 수 없고, 장바구니 · 견적함은 삭제됩니다.",
  jinhaengJunginJumunIpgeum:
    "진행 중인 주문(입금 · 결제 대기 · 결제 완료 · 출고 준비 · 취소 · 반품 요청)이나 처리 중인 환불이 있으면 끝난 뒤에 탈퇴할 수 있습니다.",
  dasiGeoraeharyeomyeonSaero:
    "다시 거래하려면 새로 가입하고 승인을 받아야 합니다.",
} as const

export const appNotFound = {
  peijireulChateulSu: "페이지를 찾을 수 없습니다",
} as const

export const appNoticesIdPage = {
  gongji: "공지",
  gongjireulBulreooji: "공지를 불러오지 못했습니다",
  gongjisahangMokrok: "공지사항 목록",
} as const

export const appNoticesPage = {
  gongjireulBulreooneun: "공지를 불러오는 중입니다",
  gongjireulBulreooji: "공지를 불러오지 못했습니다",
  jungyo: "중요",
  geonJung: (total: unknown, from: unknown, v: unknown) =>
    `${String(from)}–${String(v)} / ${Number(total).toLocaleString("ko-KR")}건`,
  gongjigaEopseupnida: "공지가 없습니다",
  saeSosikiSaenggimyeon: "새 소식이 생기면 여기에 올립니다.",
  jajuMutneunJilmunBogi: "자주 묻는 질문 보기",
} as const

export const appOpengraphImage = {
  georaecheoJeonyongJumun: "거래처 전용 주문 · 견적",
  georaecheoGagyeokGyeonjeok:
    "거래처 가격 · 견적 요청 · 무통장 입금 · 카드 결제",
} as const

export const appOrdersIdCompletePage = {
  jumunWanryo: "주문 완료",
  jumuneulBulreooneun: "주문을 불러오는 중입니다",
  rogeuinhamyeonJumuneulBol: "로그인하면 주문을 볼 수 있습니다",
  jumuneulBulreooji: "주문을 불러오지 못했습니다",
  jumuneunJeopsudoeeoteulSu:
    "주문은 접수되었을 수 있습니다. 잠시 뒤 다시 열거나 주문 내역에서 확인해 주십시오.",
  jumunNaeyong: "주문 내용",
  jumunilsi: "주문일시",
  oeGae: (v: unknown) => ` 외 ${String(v)}개`,
  gonggeupga: "(공급가 ",
  bugase: " + 부가세 ",
  baesongji: "배송지",
  memo: "메모",
  daeumeHalIl: "다음에 할 일",
  jumunSangseBogi: "주문 상세 보기",
  syopingGyesokhagi: "쇼핑 계속하기",
  jinhaengSanghwang:
    "진행 상황 · 취소는 주문 상세에서 봅니다. 상태가 바뀌면 담당자 메일로도 알려 드립니다.",
  jumungwaGyeoljega: "주문과 결제가 끝났습니다",
  jumuneulBatatseupnida: "주문을 받았습니다 — 입금을 기다립니다",
  jumuneulBatatseupnidaKadeu: "주문을 받았습니다 — 카드 결제가 남았습니다",
  iJumuneunHyeonjae: (v: unknown) =>
    `이 주문은 현재 「${String(v)}」 상태입니다`,
  jumunbeonho: "주문번호 ",
  hwakinMeileulDamdangja: " · 확인 메일을 담당자 이메일로 보냈습니다",
} as const

export const appPage = {
  geomtoyongHwamyeonOryu: "검토용 화면 오류(?state=crash)",
  homeulBulreooji: "홈을 불러오지 못했습니다",
  saeroDeuleoonSangpumi: "새로 들어온 상품이 없습니다",
  jeoncheSangpumeseoPilyohan: "전체 상품에서 필요한 품목을 찾아 주십시오.",
  chucheonSangpum: "추천 상품",
  chucheonSangpumi: "추천 상품이 없습니다",
  georaecheoJumunHom: " 거래처 주문 — 홈",
  taltoehaetseupnida: "탈퇴했습니다. 그동안 거래해 주셔서 감사합니다.",
} as const

export const appPasswordResetPage = {
  saeBimilbeonhoSeoljeong: "새 비밀번호 설정",
  saeBimilbeonhoreulDuBeon:
    "새 비밀번호를 두 번 입력해 주십시오. 변경하면 다른 기기에서도 로그아웃됩니다.",
  gaiphanImeileul:
    "가입한 이메일을 입력하면 재설정 링크를 메일로 보내 드립니다.",
  rogeuineuro: "로그인으로",
} as const

export const appPrivacyPage = {
  gaeinjeongboCheoribangchim: "개인정보 처리방침",
} as const

export const appProductsIdPage = {
  sangpumeulBulreooneun: "상품을 불러오는 중입니다",
  sangpumeulBulreooji: "상품을 불러오지 못했습니다",
  sangpumeulBolSuEopseupnida: "상품을 볼 수 없습니다",
  iSangpumMunuihagi: "이 상품 문의하기",
  pumbeon: "품번",
  gyugyeok: "규격",
  jaejil: "재질",
  choesoJumun: "최소 주문",
  mukeum: (num: unknown) => `${String(num)}묶음`,
  jumunDanwi: "주문 단위",
  ganeungChulgoilrobuteoIl: (returnPeriodDays: unknown) =>
    `가능 — 출고일로부터 ${String(returnPeriodDays)}일 이내`,
  ganeung: "가능",
  sangseSeolmyeong: "상세 설명",
  sangpumJeongbo: "상품 정보",
  baesongBanpum: "배송 · 반품",
  jeoncheSangpum: "전체 상품",
  hyeonjaePanmaehajiAnneun: "현재 판매하지 않는 상품입니다",
  gateunKategoriuiDareun: "같은 카테고리의 다른 상품을 찾아 주십시오.",
  sangpumBogi: (name: unknown) => `${String(name)} 상품 보기`,
  chucheon: "추천",
  sangpumJeongboBarogagi: "상품 정보 바로가기",
  baesongbineunBatji:
    "배송비는 받지 않습니다. 가격은 공급가(부가세 별도)이고 부가세는 주문서에서 합산합니다.",
  mutongjangIpgeumeun: "무통장 입금은 주문일로부터 ",
  ilHuJajeong2400Kkaji:
    "일 후 자정(24:00)까지 — 지나면 주문이 자동으로 취소됩니다.",
  banpumeunChulgoilrobuteoIl: (returnPeriodDays: unknown) =>
    `반품은 출고일로부터 ${String(returnPeriodDays)}일 이내에 주문 상세에서 신청합니다. 교환은 받지 않습니다(반품 뒤 다시 주문).`,
  iSangpumeunBanpumBulga:
    "이 상품은 반품 불가 품목입니다. 이 상품이 든 주문은 반품을 신청할 수 없습니다.",
  gyugyeokNapgiDaeryang:
    "규격 · 납기 · 대량 주문은 문의로 남겨 주십시오. 답변은 마이페이지 내 문의에서 확인할 수 있습니다.",
  gateunKategoriSangpum: "같은 카테고리 상품",
} as const

export const appProductsPage = {
  chucheonsun: "추천순",
  sinsangpumsun: "신상품순",
  gagyeokNateunSun: "가격 낮은 순",
  gagyeokNopeunSun: "가격 높은 순",
  pumbeonsun: "품번순",
  chucheonSangpum: "추천 상품",
  sangpumIreumeSseuinMalro:
    "상품 이름에 쓰인 말로 바꿔 검색해 보십시오(예: 상자 → 박스 · 뽁뽁이 → 에어캡).",
  geomsaekGyeolgwa: (q: unknown) => `「${String(q)}」 검색 결과`,
  jeoncheSangpum: "전체 상품",
  geomsaekeo: (q: unknown) => `검색어: ${String(q)}`,
  geomsaekeoKan: (q: unknown, field: unknown) =>
    `검색어(${String(field)}): ${String(q)}`,
  kategori: (name: unknown) => `카테고리: ${String(name)}`,
  jaegoIteumman: "재고 있음만",
  sangpumMokrokeul: "상품 목록을 불러오는 중입니다",
  sangpumMokrokeulBulreooji: "상품 목록을 불러오지 못했습니다",
  eopneunKategoriipnida: "없는 카테고리입니다",
  jusogaBakkwieotgeonaI:
    "주소가 바뀌었거나 이 거래처에 공개되지 않은 카테고리입니다.",
  eMatneunSangpumi: (q: unknown) => `「${String(q)}」에 맞는 상품이 없습니다`,
  pummyeongPumbeon:
    "품명 · 품번 · 규격으로 다시 검색하거나 필터를 해제해 보십시오.",
  jogeoneMatneunSangpumi: "조건에 맞는 상품이 없습니다",
  pilteoreulHaejehageona: "필터를 해제하거나 다른 카테고리를 선택해 보십시오.",
  gaeJung: (total: unknown, from: unknown, to: unknown) =>
    `${String(from)}–${String(to)} / ${Number(total).toLocaleString("ko-KR")}개`,
  pilteo: "필터",
  gae: (total: unknown) => `${String(total)}개`,
  gaeBogi: (total: unknown) => `${String(total)}개 보기`,
} as const

export const appQuoteBasketPage = {
  gyeonjeokhameulBulreooneun: "견적함을 불러오는 중입니다",
  rogeuinhamyeonGyeonjeokeul: "로그인하면 견적을 요청할 수 있습니다",
  gyeonjeokhameunGeoraecheo: "견적함은 거래처 계정에 저장됩니다.",
  iDeunggeupeunGyeonjeok: "이 등급은 견적 요청을 이용할 수 없습니다",
  georaecheoGagyeokeuroBaro:
    "거래처 가격으로 바로 주문해 주십시오. 대량 · 정기 납품은 문의로 남겨 주시면 담당자가 연락드립니다.",
  gyeonjeokhameulBulreooji: "견적함을 불러오지 못했습니다",
  dameunPummokSuryangeuro:
    "담은 품목 · 수량으로 견적을 요청합니다. 담당자가 품목별 견적 단가와 유효기한을 적은 견적서를 보내 드립니다.",
} as const

export const appSignupPage = {
  saeopjaJeongbowa:
    "사업자 정보와 사업자등록증을 첨부하면 담당자가 확인한 뒤 승인합니다. 승인되면 거래처 가격으로 주문 · 견적을 이용할 수 있고, 결과는 메일로 알려 드립니다.",
  rogeuinhaetseupnida: " 로그인했습니다.",
  gaipHwamyeoneulBulreooji: "가입 화면을 불러오지 못했습니다",
  imiGaiphasyeotseupnikka: "이미 가입하셨습니까?",
} as const

export const appTermsPage = {
  iyongyakgwan: "이용약관",
} as const

export const componentsAccountAuthForms = {
  gaiphagi: "가입하기",
  bimilbeonhoreulIpryeokhae: "비밀번호를 입력해 주십시오",
  bunDwiDasiSidohaeJusipsio: (wait: unknown) =>
    `${String(wait)}분 뒤 다시 시도해 주십시오. 비밀번호가 기억나지 않으면 재설정해 주십시오.`,
  imeil: "이메일",
  bimilbeonho: "비밀번호",
  meileulHwakinhaeJusipsio: "메일을 확인해 주십시오",
  gaipdoenImeilimyeon:
    "가입된 이메일이면 비밀번호 재설정 링크를 보냈습니다. 링크는 30분 동안 한 번 사용할 수 있습니다. 메일이 오지 않으면 스팸함을 보거나 다시 요청해 주십시오.",
  bimilbeonhoJaeseoljeong: "비밀번호 재설정 요청",
  gaiphanImeil: "가입한 이메일",
  jaeseoljeongRingkeuBatgi: "재설정 링크 받기",
  bimilbeonhoreul: "비밀번호를 변경했습니다",
  dareunGigieseodoModu:
    "다른 기기에서도 모두 로그아웃되었습니다. 새 비밀번호로 로그인해 주십시오.",
  saeBimilbeonho: "새 비밀번호",
  jaeseoljeongRingkeuDasi: "재설정 링크 다시 받기",
  saeBimilbeonhoHwakin: "새 비밀번호 확인",
} as const

export const componentsAccountAccountSections = {
  ireum: "이름",
  yeonrakcheo: "연락처",
  alrimBateulImeil: "알림 받을 이메일",
  hoesaJeonhwa: "회사 전화",
  upyeonbeonho: "우편번호",
  saeopjangJuso: "사업장 주소",
  eopeum: "없음",
  bimilbeonho: "비밀번호",
  bimilbeonhoGarim: "보안을 위해 표시하지 않습니다",
} as const

export const componentsAccountSettingsForms = {
  bimilbeonhoHwakin: "비밀번호 확인",
  gyejeongJeongboreul:
    "계정 정보를 보호하기 위해 현재 비밀번호를 한 번 더 입력해 주십시오.",
  hyeonjaeBimilbeonhoreul: "현재 비밀번호를 입력해 주십시오",
  bunDwiDasiSidohaeJusipsio: (wait: unknown) =>
    `${String(wait)}분 뒤 다시 시도해 주십시오. 비밀번호가 기억나지 않으면 재설정해 주십시오.`,
  hyeonjaeBimilbeonho: "현재 비밀번호",
  hwakin: "확인",
  damdangjaJeongboreul: "담당자 정보를 저장했습니다",
  damdangjaJeongbo: "담당자 정보",
  ireumeulIpryeokhaeJusipsio: "이름을 입력해 주십시오",
  yeonrakcheoreulIpryeokhae: "연락처를 입력해 주십시오",
  ireum: "이름",
  alrimBateulImeil: "알림 받을 이메일",
  jumunGyeonjeokAlrimeul: "주문 · 견적 알림을 받습니다",
  damdangjaJeongboJeojang: "담당자 정보 저장",
  hoesaYeonrakcheoreul: "회사 연락처를 저장했습니다",
  hoesaYeonrakcheo: "회사 연락처",
  hoesaJeonhwa: "회사 전화",
  imiDeuleoonJumunui:
    "이미 들어온 주문의 배송지와 세금계산서 정보는 바뀌지 않습니다.",
  hoesaYeonrakcheoJeojang: "회사 연락처 저장",
  bimilbeonhoreul: "비밀번호를 변경했습니다",
  bimilbeonhoreulBakkumyeon:
    "비밀번호를 바꾸면 지금 이 기기만 로그인이 남고, 다른 기기에서는 로그아웃됩니다.",
  saeBimilbeonho: "새 비밀번호",
  saeBimilbeonhoHwakin: "새 비밀번호 확인",
  segeumgyesanseoJeongboreul: "세금계산서 정보를 저장했습니다",
  sanghoreulIpryeokhae: "상호를 입력해 주십시오",
  saeopjadeungrokbeonhoSutja: "사업자등록번호 숫자 10자리를 입력해 주십시오",
  daepyojareulIpryeokhae: "대표자를 입력해 주십시오",
  eoptaereulIpryeokhae: "업태를 입력해 주십시오",
  jongmokeulIpryeokhae: "종목을 입력해 주십시오",
  susinImeileulHwakinhae: "수신 이메일을 확인해 주십시오",
  segeumgyesanseoSusinImeil: "세금계산서 수신 이메일",
  eoptae: "업태",
  yeDosomae: "예: 도소매",
  jongmok: "종목",
  yePojangjae: "예: 포장재",
  segeumgyesanseoJeongbo: "세금계산서 정보 저장",
  jinhaengJunginJumunGeon: (count: unknown, v: unknown) =>
    `진행 중인 주문 ${String(count)}건 — ${String(v)}`,
  bimilbeonhoreulIpryeokhae: "비밀번호를 입력해 주십시오",
  jumunNaeyeokBogi: "주문 내역 보기",
  gyeoljeNaeyeokBogi: "결제 내역 보기",
  taltoehagi: "탈퇴하기",
  jeongmal: "정말 탈퇴하시겠습니까?",
  gyejeongeulTaltoehapnida: " 계정을 탈퇴합니다.",
  hanBeonHamyeonDoedolrilSu:
    "한 번 하면 되돌릴 수 없습니다. 같은 이메일로 로그인할 수 없습니다.",
  jangbaguniGyeonjeokhameun:
    "장바구니 · 견적함은 삭제됩니다. 지난 주문 기록의 보관은 개인정보 처리방침을 따릅니다.",
  taltoeDwiGaeinjeongboneun:
    "탈퇴 뒤 개인정보는 개인정보 처리방침의 보유 기간이 지나면 파기합니다.",
  taltoehaneunJung: "탈퇴하는 중",
  taltoe: "탈퇴",
  rogeuauthaji: "로그아웃하지 못했습니다",
  rogeuautBeoteuneulDasi: (v: unknown) =>
    `${String(v)} 로그아웃 버튼을 다시 눌러 주십시오.`,
  rogeuaut: "로그아웃",
} as const

export const componentsAccountSignupCancel = {
  gaipSincheongeul:
    "가입 신청을 취소했습니다. 같은 이메일 · 사업자등록번호로 다시 가입할 수 있습니다.",
  gaipSincheongChwiso: "가입 신청 취소",
  georaecheoroGaiphaji:
    "거래처로 가입하지 않으려면 신청을 취소할 수 있습니다. 취소하면 로그아웃되고, 같은 이메일 · 사업자등록번호로 다시 가입할 수 있습니다.",
  gaipSincheongeul2: "가입 신청을 취소하시겠습니까?",
  uiGeoraecheoGaip: "의 거래처 가입 신청을 취소합니다.",
  hanBeonHamyeonDoedolrilSu:
    "한 번 하면 되돌릴 수 없습니다. 지금 로그인도 끝납니다.",
  gateunImeil:
    "같은 이메일 · 사업자등록번호로 다시 가입할 수 있습니다(처음부터 다시 신청).",
  chwisohaneunJung: "취소하는 중",
  sincheongChwiso: "신청 취소",
} as const

export const componentsAccountSignupForm = {
  sutja10jariHaipeunPoham: "숫자 10자리(하이픈 포함 가능)",
  hoesaJeonhwa: "회사 전화",
  sanghoreulIpryeokhae: "상호를 입력해 주십시오",
  saeopjadeungrokbeonhoga:
    "사업자등록번호가 올바르지 않습니다. 사업자등록증의 10자리를 확인해 주십시오.",
  daepyojareulIpryeokhae: "대표자를 입력해 주십시오",
  hoesaJeonhwareulIpryeokhae: "회사 전화를 입력해 주십시오",
  saeopjadeungrokjeung: "사업자등록증 파일을 선택해 주십시오",
  damdangjaIreumeul: "담당자 이름을 입력해 주십시오",
  damdangjaYeonrakcheoreul: "담당자 연락처를 입력해 주십시오",
  damdangjaImeileulHwakinhae: "담당자 이메일을 확인해 주십시오",
  pilsuYakgwaneModuDonguihae: "필수 약관에 모두 동의해 주십시오",
  rogeuinJeongbo: "로그인 정보",
  imeilRogeuinAidi: "이메일(로그인 아이디)",
  bimilbeonho: "비밀번호",
  bimilbeonhoHwakin: "비밀번호 확인",
  saeopjaJeongbo: "사업자 정보",
  saeopjadeungrokjeung2: "사업자등록증",
  jpgPng4mbkkajiDamdangjaga:
    "JPG · PNG · 4MB까지. 담당자가 확인한 뒤 승인합니다.",
  damdangja: "담당자",
  ireum: "이름",
  imeil: "이메일",
  jumunSeunginAlrimeul: "주문 · 승인 알림을 받습니다",
  yakgwanDongui: "약관 동의",
  beojeonEDonguihapnidaPilsu: " 버전)에 동의합니다(필수)",
  gaipSincheong: "가입 신청",
  sujeonghan: "수정한 사업자등록증 파일을 선택해 주십시오",
  jaesincheong: "재신청",
  saeopjadeungrokjeungSae: "사업자등록증(새 파일)",
  jpgPng4mbkkaji: "JPG · PNG · 4MB까지",
} as const

export const componentsAccountSignupStatus = {
  gaipiBanryeodoeeotseupnida: "가입이 반려되었습니다",
  sayu: "사유: ",
  damdangjaegeMunuihae: "담당자에게 문의해 주십시오.",
  sujeongHuJaesincheong: "수정 후 재신청",
  sayueMatgeSaeopjaJeongbo:
    "사유에 맞게 사업자 정보 · 사업자등록증을 수정해 다시 보내면 담당자가 다시 확인합니다.",
  seunginDaegiGaip: "승인 대기 — 가입 신청을 확인하고 있습니다",
  damdangjagaSaeopja:
    "담당자가 사업자 정보와 사업자등록증을 확인한 뒤 승인합니다. 결과는",
  roMeileulBonaepnida: "로 메일을 보냅니다.",
  damdangja: "담당자",
  seunginJeonedoSangpumgwa:
    "승인 전에도 상품과 규격은 볼 수 있습니다(가격 · 주문은 승인 뒤).",
  sangpumBogi: "상품 보기",
} as const

export const componentsBackToTop = {
  maenWiro: "맨 위로",
} as const

export const componentsCartCartView = {
  dasiDamjiMothaetseupnida: "다시 담지 못했습니다",
  gaePummokeulGyeonjeokhame: (length: unknown) =>
    `${String(length)}개 품목을 견적함에 담았습니다`,
  gyeonjeokhamBogi: "견적함 보기",
  sangpumeul: (name: unknown) => `『${String(name)}』 상품을 삭제했습니다.`,
  doedolrigi: "되돌리기",
  jangbagunigaBieotseupnida: "장바구니가 비었습니다",
  sangpumMokrokinaSangseeseo:
    "상품 목록이나 상세에서 수량을 넣고 담아 주십시오.",
  mukeum: (won: unknown) => `${String(won)} / 묶음`,
  suryangMukeum: (name: unknown) => `『${String(name)}』 수량(묶음)`,
  suryangJuligi: (name: unknown) => `『${String(name)}』 수량 줄이기`,
  suryangNeulrigi: (name: unknown) => `『${String(name)}』 수량 늘리기`,
  geumaek: "금액 ",
  sakje: (name: unknown) => `『${String(name)}』 삭제`,
  jumunGeumaek: "주문 금액",
  bugase: "부가세",
  hapgye: "합계",
  panmaeJungjiMigonggae:
    "판매 중지 · 미공개 상품은 합계에서 제외됩니다. 가격은 주문할 때 한 번 더 확인합니다.",
  jumunhalSuEopneunSangpumi: "주문할 수 없는 상품이 ",
  gaeItseupnida: "개 있습니다",
  jaegogaMojarageonaPanmae:
    "재고가 모자라거나 판매 중지된 상품을 삭제해야 주문서를 작성할 수 있습니다.",
  jumunBulgaSangpumSakje: "주문 불가 상품 삭제",
  suryangeulBakkwoyaHaneun: "수량을 바꿔야 하는 상품이 ",
  choesoJumunSuryanginaJumun:
    "최소 주문 수량이나 주문 단위가 바뀌었습니다. 표시된 상품의 수량을 바꾸면 주문서를 작성할 수 있습니다.",
  jumunseoJakseong: "주문서 작성",
  iDeunggeupeunGyeonjeok: "이 등급은 견적 요청을 이용할 수 없습니다",
  gyeonjeokhameDamatseupnida: "견적함에 담았습니다(장바구니는 그대로) ·",
  gagyeokiBakkwieotseupnida: "가격이 바뀌었습니다 — 담을 때 ",
  hyeonjae: " → 현재 ",
  jaegogaMojarapnida: "재고가 모자랍니다 — 수량을 줄이거나 삭제해 주십시오",
  suryangiJumunGijuneMatji: "수량이 주문 기준에 맞지 않습니다 — 최소 ",
  mukeum2: "묶음 ·",
  mukeumDanwiroSuryangeul: "묶음 단위로 수량을 바꿔 주십시오",
  jumunhalSuEopneun: "주문할 수 없는 상품입니다(판매 중지 · 거래처 미공개)",
} as const

export const componentsCartStates = {
  jangbaguniJohoeSilpae: "장바구니 조회 실패",
  binJangbaguni: "빈 장바구니",
} as const

export const componentsCheckoutCheckoutForm = {
  batneunBuneulIpryeokhae: "받는 분을 입력해 주십시오",
  yeonrakcheoreulIpryeokhae: "연락처를 입력해 주십시오",
  jusoreulIpryeokhaeJusipsio: "주소를 입력해 주십시오",
  jakkajiIpryeokhalSu: (v: unknown) => `${String(v)}자까지 입력할 수 있습니다`,
  jumunNaeyongeulHwakinhago: "주문 내용을 확인하고 동의해 주십시오",
  pilsuYakgwanEModuDonguihae: (v: unknown) =>
    `필수 약관(${String(v)})에 모두 동의해 주십시오`,
  jumunSangpum: "주문 상품 ",
  baesongji: "배송지",
  jinanJumunuiBaesongjireul:
    "지난 주문의 배송지를 채웠습니다. 바뀐 부분만 수정해 주십시오.",
  hoesaJusowaDamdangjaro:
    "회사 주소와 담당자로 채웠습니다. 우편번호를 입력하고 바뀐 부분만 수정해 주십시오.",
  batneunBun: "받는 분",
  upyeonbeonho: "우편번호",
  sutja5jari: "숫자 5자리",
  sangseJuso: "상세 주소",
  baesongMemo: "배송 메모",
  n200jakkajiBaljubeonhoga: "200자까지 · 발주번호가 있으면 여기에",
  jumunilrobuteoIlHuJajeong: (deadlineDays: unknown) =>
    `주문일로부터 ${String(deadlineDays)}일 후 자정(24:00)까지 입금 — 지나면 주문이 자동으로 취소됩니다.`,
  iDeunggeupeunMutongjang: "이 등급은 무통장 입금을 이용할 수 없습니다",
  ipgeumGyejwa: "입금 계좌",
  yegeumju: "(예금주 ",
  jumunhamyeonIpgeum:
    "주문하면 입금 금액과 기한, 입금자명에 적을 주문번호를 안내해 드립니다.",
  jumunhanDwi:
    "주문한 뒤 결제창에서 결제합니다. 창을 닫거나 실패하면 주문은 결제 대기로 남고 같은 기한 안에 다시 결제할 수 있습니다.",
  iDeunggeupeunKadeu: "이 등급은 카드 결제를 이용할 수 없습니다",
  yakgwanDongui: "약관 동의",
  jumunSangpumGeumaek:
    "주문 상품 · 금액 · 배송지를 확인했고 아래 필수 약관에 모두 동의합니다",
  beojeonEDonguihapnidaPilsu: " 버전)에 동의합니다(필수)",
  jumunhagoKadeuGyeolje: "주문하고 카드 결제",
  jumunhagi: "주문하기",
  jumunharyeomyeon: "주문하려면 브라우저에서 자바스크립트를 켜 주십시오.",
  gagyeokeunJumunhaneun:
    "가격은 주문하는 순간 한 번 더 확인합니다. 화면과 다르면 주문을 멈추고 새 금액을 보여 드립니다.",
  seontaek: " (선택)",
  yeMulryudongDwitmuneuroWa: "예: 물류동 뒷문으로 와 주십시오",
  deunggeupeunDamdangjaege: "등급은 담당자에게 문의 ",
  gagyeokiBakkwieoJumuneul: "가격이 바뀌어 주문을 멈췄습니다",
  gyeoljeGeumaekeun: (won: unknown) =>
    `결제 금액은 ${String(won)} 그대로지만 단가가 바뀐 품목이 있습니다.`,
  gyeoljeGeumaeki: (won: unknown, josa: unknown) =>
    `결제 금액이 ${String(won)} → ${String(josa)} 바뀌었습니다.`,
  dangagaBakkwinPummok: "단가가 바뀐 품목: ",
  saeGeumaekeulHwakinhago: "새 금액을 확인하고 다시 주문해 주십시오.",
  bakkwinPummok: "바뀐 품목:",
  saeroDamginPummokGae: (added: unknown) => `새로 담긴 품목 ${String(added)}개`,
  haedangSangpum: "해당 상품: ",
} as const

export const componentsCheckoutMockPayWindow = {
  gyeoljeSeonggong: "결제 성공",
  gyeoljeSilpaeKadeusa: "결제 실패(카드사 거절)",
  gyeoljechangDatgi: "결제창 닫기",
  kadeusagaGyeoljereul: "카드사가 결제를 거절했습니다(시험)",
} as const

export const componentsCheckoutPayCardButton = {
  kadeuroGyeoljehagi: "카드로 결제하기",
} as const

export const componentsCheckoutPayReturn = {
  gyeoljeGyeolgwareul: "결제 결과를 확인하는 중",
  gyeoljeGyeolgwareul2: "결제 결과를 확인하는 중입니다.",
} as const

export const componentsCheckoutStates = {
  jumunseoJohoeSilpae: "주문서 조회 실패",
  jumunJohoeSilpae: "주문 조회 실패",
} as const

export const componentsCheckoutTossPayWindow = {
  kkajiGyeoljehalSu: (deadline: unknown) =>
    ` · ${String(deadline)}까지 결제할 수 있습니다.`,
  gyeoljereulJunbihaji:
    "결제를 준비하지 못했습니다(결제 설정이 비어 있습니다).",
  gyeoljeDaegiroNama: (josa: unknown, v: unknown) =>
    `${String(josa)} 결제 대기로 남아 있습니다${String(v)}`,
  jumun: (orderNumber: unknown) => `주문 ${String(orderNumber)}`,
  kkajiGyeoljehalSu2: (deadline: unknown) =>
    ` · ${String(deadline)}까지 결제할 수 있습니다.`,
  gyeoljechangeul: (waiting: unknown) =>
    `결제창을 닫았습니다. ${String(waiting)}`,
  gyeoljechangi: "결제창이 닫혔습니다.",
  gyeoljechangeulJeojeolro: (waiting: unknown) =>
    `결제창을 저절로 다시 열지 않았습니다. ${String(waiting)} 결제하려면 「결제창 다시 열기」를 눌러 주십시오.`,
  gyeoljechangeulBulreooji:
    "결제창을 불러오지 못했습니다. 새로고침해 주십시오.",
  gyeoljechangeulYeoneunJung: "결제창을 여는 중",
  toseupeimeoncheu: "토스페이먼츠 결제창에서 결제를 마쳐 주십시오.",
  toseupeimeoncheu2: "토스페이먼츠 결제창을 여는 중입니다.",
  gyeoljegaKkeutnaji: "결제가 끝나지 않았습니다",
  saerogochim: "새로고침",
  gyeoljechangDasiYeolgi: "결제창 다시 열기",
} as const

export const componentsCommandCommandPanel = {
  myeongryeong: "명령",
  opsyeon: "옵션",
  cheorihajiMothaetseupnida: "처리하지 못했습니다",
  dasiSeontaek: "다시 선택",
} as const

export const componentsCommandIrreversibleCommand = {
  hanBeonHamyeonDoedolrilSu: "한 번 하면 되돌릴 수 없습니다.",
  geusaiDareunSaramiMeonjeo: "그사이 다른 사람이 먼저 할 수 있습니다.",
  cheorihajiMothaetseupnida: "처리하지 못했습니다",
} as const

export const componentsHomeHomeSections = {
  gongji: "공지",
  pyeolchigi: "펼치기",
  jeopgi: "접기",
  gongjiPyeolchigi: "공지 펼치기",
  gongjiJeopgi: "공지 접기",
  jungyo: "중요",
  gongjisahangModuBogi: "공지사항 모두 보기",
  baeneo: "배너",
  jinhaengJungGyeonjeok: "진행 중 견적",
  ipgeumGyeoljeDaegi: "입금 · 결제 대기",
  chulgoWanryo: "출고 완료",
  georaecheoGaipAnnae: "거래처 가입 안내",
  georaecheoroGaiphamyeon:
    "거래처로 가입하면 정해진 가격으로 주문할 수 있습니다",
  saeopjadeungrokjeungeul:
    "사업자등록증을 첨부하면 담당자가 확인한 뒤 승인합니다",
  gaipiBanryeodoeeotseupnida: "가입이 반려되었습니다",
  gaipSincheongeulHwakinhago: "가입 신청을 확인하고 있습니다",
  banryeoSayureulHwakinhago: "반려 사유를 확인하고 수정 후 재신청해 주십시오",
  seungindoemyeonGeoraecheo:
    "승인되면 거래처 가격으로 주문 · 견적을 이용할 수 있습니다",
  georaeHyeonhwang: " — 거래 현황",
  georaeHyeonhwangeul: "거래 현황을 불러오지 못했습니다.",
  saerogochim: "새로고침",
  kategori: "카테고리",
  moduBogi: (title: unknown) => `${String(title)} 모두 보기`,
  jumunilrobuteoIlHuJajeong: (transferDeadlineDays: unknown) =>
    `주문일로부터 ${String(transferDeadlineDays)}일 후 자정(24:00)까지 — 지나면 주문이 자동으로 취소됩니다`,
  gagyeok: "가격",
  mokrokSangseGagyeokeun: (v: unknown) =>
    `목록 · 상세 가격은 공급가(부가세 별도) — 부가세 ${String(v)}%는 주문서에서 합산합니다`,
  chulgoilrobuteoIlInaee: (returnPeriodDays: unknown) =>
    `출고일로부터 ${String(returnPeriodDays)}일 이내에 주문 상세에서 신청 — 반품 불가로 표시된 품목은 받지 않습니다`,
  jumunAnnae: "주문 안내",
  homeulBulreooneun: "홈을 불러오는 중입니다",
} as const

export const componentsHomeStates = {
  sangpumJohoeSilpaeJeonche: "상품 조회 실패(전체 오류)",
  georaeHyeonhwangmanSilpae: "거래 현황만 실패",
  baeneoEopeum: "배너 없음",
  baeneoHana: "배너 하나",
  sinsangpumEopeum: "신상품 없음",
  hwamyeonOryu500HwamyeonU28: "화면 오류(500 화면 — U28)",
} as const

export const componentsKitActiveFilters = {
  jeokyongdoenPilteo: "적용된 필터",
  moduHaeje: "모두 해제",
  pilteoHaeje: " 필터 해제",
} as const

export const componentsKitAddressFields = {
  upyeonbeonho: "우편번호",
  sutja5jari: "숫자 5자리",
  saeopjangJuso: "사업장 주소",
  sangseJuso: "상세 주소",
  dongCheungHo: "동 · 층 · 호",
  saeopjangJusoreul: "사업장 주소를 입력해 주십시오",
  upyeonbeonhoChatgiroChaewojim: "우편번호 찾기로 채워집니다",
  jusoneunModuJakkajiipnida: (ADDRESS_MAX: unknown) =>
    `주소는 모두 ${String(ADDRESS_MAX)}자까지입니다. 상세 주소를 줄여 주십시오.`,
} as const

export const componentsKitBankField = {
  gita: "기타: ",
  eunhaengeulSeontaekhae: "은행을 선택해 주십시오",
  eunhaengIreumeulIpryeokhae: "은행 이름을 입력해 주십시오",
  eunhaengSeontaek: "은행 선택",
  eunhaeng: "은행",
  gitaJikjeopIpryeok: "기타(직접 입력)",
  eunhaengIreum: "은행 이름",
} as const

export const componentsKitCopyButton = {
  boksa: "복사",
  boksahaetseupnida: (what: unknown) => `${String(what)} 복사했습니다`,
  boksahajiMothaetseupnida:
    "복사하지 못했습니다. 번호를 직접 선택해 복사해 주십시오.",
} as const

export const componentsKitFileField = {
  pailSeontaek: "파일 선택",
  seontaekdoenPailEopeum: "선택된 파일 없음",
  pailmanCheombuhalSu: (v: unknown, name: unknown) =>
    `${String(v)} 파일만 첨부할 수 있습니다 — 「${String(name)}」`,
  bodaKeunPaileunCheombuhal: (
    formatBytes: unknown,
    name: unknown,
    formatBytes2: unknown
  ) =>
    `${String(formatBytes)}보다 큰 파일은 첨부할 수 없습니다 — 「${String(name)}」 ${String(formatBytes2)}`,
  paileulSeontaekhaeJusipsio: "파일을 선택해 주십시오",
  paileulDasiSeontaekhae: "파일을 다시 선택해 주십시오",
  byeongyeong: "변경",
  seontaekhanPailSakje: (label: unknown) =>
    `선택한 파일 삭제 — ${String(label)}`,
} as const

export const componentsKitFilterDrawer = {
  pilteo: "필터",
  gyeolgwaBogi: "결과 보기",
  jeokyongdoenPilteo: ", 적용된 필터 ",
  datgi: (label: unknown) => `${String(label)} 닫기`,
} as const

export const componentsKitFormField = {
  seontaek: " (선택)",
} as const

export const componentsKitListFilters = {
  mokrokeulBulreooneunJung: "목록을 불러오는 중",
  jeongryeol: "정렬",
} as const

export const componentsKitPageCrumbs = {
  hyeonjaeWichi: "현재 위치",
} as const

export const componentsKitPageLinks = {
  peijiIdong: "페이지 이동",
  ijeon: "이전",
  peiji: " 페이지",
  daeum: "다음",
  jeonche: "전체 ",
  peijiJung: "페이지 중 ",
  peiji2: "페이지",
} as const

export const componentsKitPhone = {
  n0euroSijakhaneun:
    "0으로 시작하는 전화번호를 입력해 주십시오. 하이픈(-)을 포함하지 않고 입력하셔도 정상적으로 접수됩니다.",
  upyeonbeonhoChatgiRo:
    "「우편번호 찾기」로 우편번호를 넣어 주십시오(숫자 5자리).",
} as const

export const componentsKitPlaceholder = {
  imijiJari: "이미지 자리",
} as const

export const componentsKitLeaveGuard = {
  iHwamyeoneulTteonasigetseupnikka: "이 화면을 떠나시겠습니까?",
  ipryeokhanNaeyongi: "입력한 내용이 사라집니다.",
  tteonagi: "떠나기",
  gyesokIpryeok: "계속 입력",
} as const

export const componentsKitPostcodeButton = {
  nulreoseoUpyeonbeonho: "눌러서 우편번호 찾기",
  upyeonbeonhoChatgireul:
    "우편번호 찾기를 불러오지 못했습니다. 우편번호와 주소를 직접 입력해 주십시오.",
  upyeonbeonhoChatgi: "우편번호 찾기",
} as const

export const componentsKitPrintButton = {
  inswae: "인쇄",
} as const

export const componentsKitPrintParties = {
  gonggeupja: "공급자",
  batneunHoesa: "받는 회사",
} as const

export const componentsKitRail = {
  seulraideu: "슬라이드",
  ijeon: (name: unknown) => `${String(name)} 이전`,
  daeum: (name: unknown) => `${String(name)} 다음`,
  peiji: (name: unknown) => `${String(name)} 페이지`,
  peijiBogi: (v: unknown) => `${String(v)}페이지 보기`,
} as const

export const componentsKitSaveShare = {
  rogeuinhamyeonIyonghalSu: "로그인하면 이용할 수 있습니다",
  jeojang: "저장",
  jeojanghanGeoteunNae: "저장한 것은 내 저장함에 모입니다.",
  rogeuinhamyeonHalSu: (label: unknown) =>
    `로그인하면 ${String(label)}할 수 있습니다`,
  gongyu: "공유",
  jusoreulBoksahaetseupnida: "주소를 복사했습니다",
  wonhaneunGoteButyeoNeoteo: "원하는 곳에 붙여 넣어 공유하십시오.",
  jusoreulBoksahaji: "주소를 복사하지 못했습니다",
  iJusoreulJikjeopBoksahae: (href: unknown) =>
    `이 주소를 직접 복사해 주십시오: ${String(href)}`,
} as const

export const componentsKitSearchForm = {
  geomsaek: "검색",
  geomsaekeoJiugi: "검색어 지우기",
  geomsaekKan: "검색 칸",
} as const

export const componentsProductsProductSearch = {
  jeonche: "전체",
  pummyeong: "품명",
  pumbeon: "품번",
  gyugyeok: "규격",
  sangpumGeomsaekMokrok: "목록 안 상품 검색",
  pummyeongPumbeonGyugyeok: "품명 · 품번 · 규격으로 검색",
  geomsaekKan: "검색 칸",
  gaeChatatseupnida: (n: unknown) => `${String(n)}개 상품이 맞습니다`,
} as const

export const componentsKitDetailSection = {
  sujeong: "수정",
  sujeongLabel: (title: unknown) => `${String(title)} 수정`,
} as const

export const componentsKitSessionLost = {
  rogeuiniKkeungyeotseupnida: "로그인이 끊겼습니다",
  dasiRogeuinhamyeonJigeum: "다시 로그인하면 지금 화면으로 돌아옵니다. ",
} as const

export const componentsKitToaster = {
  alrim: "알림",
  cheorihaneunJung: "처리하는 중",
  alrimDatgi: "알림 닫기",
} as const

export const componentsKitUndoList = {
  silhaengChwiso: "실행 취소",
  labelHangmokeul: "「{label}」 항목을 삭제했습니다.",
} as const

export const componentsLegalDocumentPage = {
  beojeonGaipJumunhalTtaeI:
    " 버전 · 가입 · 주문할 때 이 버전에 동의한 기록이 남습니다",
  eulBulreooji: (title: unknown) => `${String(title)}을 불러오지 못했습니다`,
  gyeonbonYakgwanJari:
    "견본 약관 자리 — 본문은 운영하는 회사가 정한 문서로 채웁니다",
  // 데모(lib/demo.ts) — 가상 회사라 약관이 없다
  demoBonmunJari: (name: unknown) =>
    `데모 약관 자리 — ${String(name)}는 가상 회사라 실제 약관이 없습니다`,
  demoBonmun:
    " 데모 사이트라 본문을 싣지 않습니다. 가입 · 주문할 때 동의한 판은 기록되지만 매시 정각에 처음 모습으로 돌아갑니다.",
  bonmuneunUnyeonghaneun:
    " 본문은 운영하는 회사가 정한 문서를 그대로 싣습니다. 판이 바뀌면 운영 설정의 판도 함께 바꿔, 새로 가입 · 주문하는 거래처가 새 판에 동의하게 합니다.",
  gunggeumhanJeomeun: "궁금한 점은",
  jajuMutneunJilmun: "자주 묻는 질문",
  eseoChatgeonaMunuiro: "에서 찾거나 문의로 남겨 주십시오.",
} as const

export const componentsMyGuard = {
  jeongjiSayuHaejeMunuineun: "정지 사유 · 해제 문의는",
  eseoYeonrakcheoreul:
    "에서 연락처를 확인해 주십시오. 진행 중이던 주문의 출고 · 환불은 그대로 처리됩니다.",
  rogeuinhamyeonBolSu: (what: unknown) =>
    `로그인하면 ${String(what)} 볼 수 있습니다`,
  maipeijineunGeoraecheo: "마이페이지는 거래처 계정으로 봅니다.",
  georaecheoSeungini: "거래처 승인이 끝나면 주문 · 견적을 이용할 수 있습니다.",
  gaipSeunginDwieIyonghalSu: "가입 승인 뒤에 이용할 수 있습니다",
  gaipiBanryeodoeeotseupnida: "가입이 반려되었습니다",
  banryeoSayureulHwakinhago: "반려 사유를 확인하고 다시 신청해 주십시오.",
} as const

export const componentsMyStates = {
  georaeHyeonhwangJohoe: "거래 현황 조회 실패",
  gyeoljeNaeyeokJohoeSilpae: "결제 내역 조회 실패",
  gyeoljeEopeum: "결제 없음",
  baesongHyeonhwangJohoe: "배송 현황 조회 실패",
  baesongJunginJumunEopeum: "배송 중인 주문 없음",
} as const

export const componentsNavProgress = {
  peijireulBulreooneun: "페이지를 불러오는 중입니다",
} as const

export const componentsNotFoundBody = {
  peijireulChateulSu: "페이지를 찾을 수 없습니다",
  jusogaBakkwieotgeona: "주소가 바뀌었거나 없어진 페이지입니다.",
} as const

export const componentsOrderFormat = {
  nyeonWolIl: (year: unknown, month: unknown, day: unknown, weekday: unknown) =>
    `${String(year)}년 ${String(month)}월 ${String(day)}일 (${String(weekday)})`,
  gyeoljeDaegi: "결제 대기",
  gyeoljeWanryo: "결제 완료",
  gyeoljeSilpae: "결제 실패",
  gyeoljeChwiso: "결제 취소",
  hwanbulDaegi: "환불 대기",
  hwanbulWanryo: "환불 완료",
  ipgeumGyeoljeDaegi: "입금 · 결제 대기",
  chulgoJunbi: "출고 준비",
  chulgoWanryo: "출고 완료",
  jadongChwiso: "자동 취소",
  chwisoYocheong: "취소 요청",
  banpumYocheong: "반품 요청",
  banpumWanryo: "반품 완료",
  ipgeumDaegi: "입금 대기",
  gyeonjeokYocheong: "견적 요청",
  gyeonjeokseoBalhaeng: "견적서 발행",
  jumunJeonhwan: "주문 전환",
  gihanManryo: "기한 만료",
  gyeonjeokGeojeol: "견적 거절",
  yocheongChwiso: "요청 취소",
} as const

export const componentsOrdersOrderActions = {
  jumunBeonho: (number: unknown) => `주문 ${String(number)}`,
  jumunChwiso: "주문 취소",
  jumunChwiso2: (number: unknown) => `주문 취소(${String(number)})`,
  jumuneul: "주문을 취소하시겠습니까?",
  chwisohapnidaGyeolje: (josa: unknown, won: unknown) =>
    `${String(josa)} 취소합니다(결제 금액 ${String(won)}). 입금 전이라 바로 취소되고 재고는 돌아갑니다.`,
  jumun: (number: unknown) => `주문 ${String(number)}`,
  geusaiIpgeumi:
    "그사이 입금이 확인되면 바로 취소 대신 취소 요청으로 해야 합니다.",
  chwisohaneunJung: "취소하는 중",
  jumuneulChwisohaetseupnida: "주문을 취소했습니다",
  jaegogaDolagatgoHwakin: "재고가 돌아갔고, 확인 메일을 보냈습니다.",
  sayureul2jaIsangIpryeokhae: "사유를 2자 이상 입력해 주십시오",
  gyejwabeonhoreulSutjawaRo6: "계좌번호를 숫자와 -로 6~20자 입력해 주십시오",
  yegeumjureulIpryeokhae: "예금주를 입력해 주십시오",
  yocheonghaetseupnida: (josa: unknown) => `${String(josa)} 요청했습니다`,
  damdangjagaHwakinhanDwi: "담당자가 확인한 뒤 처리하고 메일로 알려 드립니다.",
  jumunYocheong: (number: unknown, word: unknown) =>
    `주문 ${String(number)} ${String(word)} 요청`,
  yocheong: " 요청",
  yocheonghasigetseupnikka: " 요청하시겠습니까?",
  jeonchereul: " 전체를",
  chwisoYocheonghapnida:
    "취소 요청합니다. 출고 전이면 담당자가 취소하고 환불합니다.",
  banpumYocheonghapnida:
    "반품 요청합니다. 담당자가 회수 방법을 안내하고, 받은 뒤 환불합니다.",
  damdangjagaCheorihagi:
    "담당자가 처리하기 전에는 「요청 거두기」로 거둘 수 있습니다.",
  dansunByeonsimBanpumui:
    "단순 변심 반품의 택배비는 거래처 부담 · 상품 대금은 전액 환불합니다.",
  sayu: " 사유",
  n2300ja: "2~300자",
  hwanbulGyejwaMutongjang: "환불 계좌(무통장 주문 — 담당자가 이체합니다)",
  yegeumju: "예금주",
  gyejwabeonho: "계좌번호",
  yocheonghaneunJung: "요청하는 중",
  yocheong2: (word: unknown) => `${String(word)} 요청`,
  yocheongGeodugi: "요청 거두기",
  jumunYocheongGeodugi: (number: unknown, word: unknown) =>
    `주문 ${String(number)} ${String(word)} 요청 거두기`,
  yocheongeul: (word: unknown) => `${String(word)} 요청을 거두시겠습니까?`,
  jumunUiYocheongeul: (number: unknown, word: unknown) =>
    `주문 ${String(number)}의 ${String(word)} 요청을 거둡니다. 주문은 요청하기 전 상태로 돌아갑니다.`,
  geodunDwiedoPilyohamyeon: "거둔 뒤에도 필요하면 다시 요청할 수 있습니다.",
  geusaiDamdangjagaMeonjeo: "그사이 담당자가 먼저 처리하면 거둘 수 없습니다.",
  geoduneunJung: "거두는 중",
  yocheongeul2: (word: unknown) => `${String(word)} 요청을 거두었습니다`,
  jumuniYocheonghagiJeon:
    "주문이 요청하기 전 상태로 돌아갔습니다. 필요하면 다시 요청할 수 있습니다.",
  hyeonjaeBimilbeonhoreul: "현재 비밀번호를 입력해 주십시오",
  hwanbulGyejwareul: "환불 계좌를 변경했습니다",
  damdangjagaIGyejwaro: "담당자가 이 계좌로 환불합니다.",
  jumunHwanbulGyejwa: (number: unknown) =>
    `주문 ${String(number)} 환불 계좌 변경`,
  hwanbulGyejwaByeongyeong: "환불 계좌 변경",
  hwanbulGyejwareul2: "환불 계좌를 변경하시겠습니까?",
  uiHwanbulGyejwareul:
    "의 환불 계좌를 바꿉니다. 담당자가 환불을 마치기 전까지만 바꿀 수 있습니다. 본인 확인을 위해 현재 비밀번호를 입력해 주십시오.",
  saeHwanbulGyejwa: "새 환불 계좌",
  hyeonjaeBimilbeonho: "현재 비밀번호",
  byeongyeonghaneunJung: "변경하는 중",
  jinanJumunbodaDangaga: (repriced: unknown) =>
    `지난 주문보다 단가가 바뀐 품목 ${String(repriced)}개 — 장바구니에서 지금 단가를 확인해 주십시오.`,
  jeoneDamaDunPummokGaedo: (prior: unknown) =>
    `전에 담아 둔 품목 ${String(prior)}개도 함께 있습니다.`,
  jumunUiPummokeul: (number: unknown) =>
    `주문 ${String(number)}의 품목을 장바구니에 담았습니다`,
  jumunUiPummokJungGaereul: (number: unknown, length: unknown) =>
    `주문 ${String(number)}의 품목 중 ${String(length)}개를 담지 못했습니다`,
  jumunUiPummokeulHanado: (number: unknown) =>
    `주문 ${String(number)}의 품목을 하나도 담지 못했습니다`,
  gagyeokeunJigeumGeoraecheo:
    "가격은 지금 거래처 가격입니다. 장바구니에서 확인하고 주문해 주십시오.",
  damjiMothanPummokNameoji: (reasons: unknown, done: unknown) =>
    `담지 못한 품목: ${String(reasons)}. 나머지 ${String(done)}개 품목은 현재 가격으로 장바구니에 담았습니다.`,
  damjiMothanPummok: (reasons: unknown) =>
    `담지 못한 품목: ${String(reasons)}.`,
  jangbaguniBogi: "장바구니 보기",
  jumunJaejumun: (number: unknown) => `주문 ${String(number)} 재주문`,
  jaejumun: "재주문",
} as const

export const componentsOrdersPaymentBox = {
  ipgeumAnnae: "입금 안내",
  ipgeumGyejwa: "입금 계좌",
  yegeumju: "예금주 ",
  ipgeumGeumaek: "입금 금액",
  ipgeumGihan: "입금 기한",
  kkaji: "까지",
  ipgeumjamyeongeJumunbeonho: "입금자명에 주문번호(",
  reulIpryeokhaeJusipsio: ")를 입력해 주십시오.",
  gihaniJinamyeonJumuni:
    "기한이 지나면 주문이 자동으로 취소됩니다. 금액을 나눠 입금하면 받지 않습니다. 입금을 담당자가 확인하면 「결제 완료」로 바뀝니다.",
  gyeoljegaDoejiAnatseupnida: "결제가 되지 않았습니다",
  kadeusagaGyeoljereul: "카드사가 결제를 거절했습니다",
  dareunKadeuroDasi: " — 다른 카드로 다시 결제할 수 있습니다.",
  gyeoljeGeumaek: "결제 금액 ",
  kkajiGyeoljehajiAneumyeon: "까지 결제하지 않으면 주문이 자동으로 취소됩니다",
  gyeoljeGihaniJina:
    "결제 기한이 지나 결제할 수 없습니다. 곧 자동으로 취소됩니다.",
  gyeoljeHwanbul: "결제 · 환불",
  kadeuYeongsujeungBogi: "카드 영수증 보기",
  gyeoljeDaehaengsaga: "결제 대행사가 발급한 카드 매출 전표입니다.",
  hwanbulGeumaek: "환불 금액",
  hwanbulIlsi: "환불 일시",
} as const

export const componentsOrdersStates = {
  jumunNaeyeokJohoeSilpae: "주문 내역 조회 실패",
  jumunEopeum: "주문 없음",
  jumunJohoeSilpae: "주문 조회 실패",
  damdangjaChwiso: "담당자 취소",
  yocheongGeojeol: "요청 거절",
  songjangSujeong: "송장 수정",
} as const

export const componentsPresetsDB3AccountMenu = {
  gyejeongMenyu: (label: unknown) => `${String(label)} — 계정 메뉴`,
  gyejeongMenyu2: "계정 메뉴",
  gyejeong: "계정",
  hwamyeonModeu: "화면 모드",
  raiteuModeu: "라이트 모드",
  dakeuModeu: "다크 모드",
  rogeuaut: "로그아웃",
  rogeuauthaji: "로그아웃하지 못했습니다",
  menyueseoDasiRogeuauthae: (v: unknown) =>
    `${String(v)} 메뉴에서 다시 로그아웃해 주십시오.`,
} as const

export const componentsPresetsDB3Shell = {
  gae: (count: unknown) => ` ${String(count)}개`,
  saeopjaJeongbo: "사업자 정보",
  hadanMenyu: "하단 메뉴",
} as const

export const componentsPresetsPresetShell = {
  peurisetDaejangLibPresets: (id: unknown) =>
    `프리셋 대장(lib/presets/registry.json)에 없는 id「${String(id)}」 — lib/site.ts의 preset을 확인한다`,
} as const

export const componentsPresetsVariants = {
  peurisetUiByeonhyeongI: (preset: unknown, part: unknown, name: unknown) =>
    `프리셋「${String(preset)}」의 ${String(part)} 변형「${String(name)}」이 없다 — components/presets/variants.tsx`,
  meorigeul: "머리글",
  badakgeul: "바닥글",
} as const

export const componentsProductCartPicker = {
  hapgye: "합계",
  bugaseByeoldo: "(부가세 별도)",
  jangbaguniesoHyeonjaeGagyeok: "장바구니에서 현재 가격으로 다시 계산합니다.",
  taekbaeBakseu1ho: "택배 박스 1호",
  mujiJeongsagakBakseu200: "무지 정사각 박스 200",
  oppTumyeongTeipeu48mm: "OPP 투명 테이프 48mm(구형)",
  mokrokeseoPpaeryeomyeon:
    "목록에서 빼려면 담기 막대의 「품목 제거」를 눌러 주십시오",
  suryangMukeum: (name: unknown) => `『${String(name)}』 수량(묶음)`,
  suryangJuligiChoesoJumun: (name: unknown, moq: unknown) =>
    `『${String(name)}』 수량 줄이기 — 최소 주문 수량 ${String(moq)}묶음이라 더 줄일 수 없습니다`,
  suryangJuligi: (name: unknown) => `『${String(name)}』 수량 줄이기`,
  suryangNeulrigi: (name: unknown) => `『${String(name)}』 수량 늘리기`,
  choeso: "최소 ",
  gaePummokeulJangbagunie: (done: unknown) =>
    `${String(done)}개 품목을 장바구니에 담았습니다`,
  gaePummokeunDamji: (length: unknown) =>
    `${String(length)}개 품목은 담지 못했습니다 — 아래에서 사유를 확인하십시오. `,
  jangbaguniBogi: "장바구니 보기",
  gaePummokeulGyeonjeokhame: (length: unknown) =>
    `${String(length)}개 품목을 견적함에 담았습니다`,
  gyeonjeokhamBogi: "견적함 보기",
  damjiMothanPummoki: "담지 못한 품목이 있습니다",
  gaePummok: "개 품목 · ",
  seontaekhanPummokJeopgi: " — 선택한 품목 접기",
  seontaekhanPummokBogi: " — 선택한 품목 보기",
  jeoncheBiugi: "전체 비우기",
  seontaekhanPummok: "선택한 품목",
  seontaekhanSuryangJuligi: (name: unknown, moq: unknown) =>
    `『${String(name)}』 선택한 수량 줄이기 — 최소 주문 수량 ${String(moq)}묶음이라 더 줄일 수 없습니다`,
  seontaekhanSuryangJuligi2: (name: unknown) =>
    `『${String(name)}』 선택한 수량 줄이기`,
  seontaekhanSuryangNeulrigi: (name: unknown) =>
    `『${String(name)}』 선택한 수량 늘리기`,
  pummokJegeo: (name: unknown) => `『${String(name)}』 품목 제거`,
  pummokJegeo2: "품목 제거",
  jegeo: "제거",
  damgiJeonHwakin: (n: unknown) =>
    `담기 전에 확인할 품목이 ${String(n)}개 있습니다`,
  jaegoJeokeumHwakin: "재고 적음 — 담을 때 재고를 확인합니다",
  jaegoEopseumGyeonjeokham:
    "재고가 없습니다 — 장바구니에는 담을 수 없고 견적함에는 담을 수 있습니다",
  gyeonjeokhameunHanPummok:
    "견적함은 한 품목이라도 걸리면 아무것도 담지 않습니다. 걸린 품목을 제거하고 다시 담아 주십시오.",
  gaePummok2: "개 품목",
  damjiMothanPummok: "담지 못한 품목 ",
  gaeJegeo: "개 제거",
  jangbagunieDamgi: "장바구니에 담기",
  dameulMokrok: "담을 목록 ",
  gaePummokeulModu: "개 품목을 모두 비우시겠습니까?",
  biugi: "비우기",
} as const

export const componentsProductDetailBuy = {
  mukeumeulEDamatseupnida: (name: unknown, qty: unknown, label: unknown) =>
    `『${String(name)}』 ${String(qty)}묶음을 ${String(label)}에 담았습니다`,
  bogi: (label: unknown) => `${String(label)} 보기`,
  damjiMothaetseupnida: "담지 못했습니다",
  suryangMukeum: "수량(묶음)",
  suryangJuligi: "수량 줄이기",
  suryangNeulrigi: "수량 늘리기",
  hapgyeBugaseByeoldo: "합계(부가세 별도)",
  choeso: "최소 ",
  jangbaguniDamgi: "장바구니 담기",
  iDeunggeupeunGyeonjeok: "이 등급은 견적 요청을 이용할 수 없습니다",
  eDamatseupnida: "에 담았습니다 ·",
  jaegogaEopeo: "재고가 없어 장바구니에는 담을 수 없습니다.",
  gyeonjeokeuroNapgireul: "견적으로 납기를 문의할 수 있습니다.",
} as const

export const componentsProductFormat = {
  won: (v: unknown) => `${String(v)}원`,
  n1mukeum: (per: unknown, unit: unknown) =>
    `1묶음 ${String(per)}${String(unit)}`,
  jaegoIteum: "재고 있음",
  jaegoJeokeum: "재고 적음",
} as const

export const componentsProductProductCard = {
  uriHoesaGagyeok: "우리 회사 가격",
  mukeum: "/ 묶음",
  dang: (unit: unknown, won: unknown) => ` · ${String(unit)}당 ${String(won)}`,
  bugaseByeoldo: " · 부가세 별도",
  hamyeonGeoraecheoGagyeoki: "하면 거래처 가격이 보입니다 ·",
  gaipSeungin: "가입 승인",
  dwiGeoraecheoGagyeoki: "뒤 거래처 가격이 보입니다",
  chucheon: "추천",
} as const

export const componentsProductProductGallery = {
  imiji11: (name: unknown) => `${String(name)} — 이미지 1/1`,
  imiji: (name: unknown) => `${String(name)} 이미지`,
  imiji2: "이미지",
  imiji3: (name: unknown, v: unknown, n: unknown) =>
    `${String(name)} — 이미지 ${String(v)}/${String(n)}`,
  ijeonImiji: "이전 이미지",
  daeumImiji: "다음 이미지",
  imiji4: "이미지 ",
  imijiBogi: (v: unknown) => `이미지 ${String(v)} 보기`,
} as const

export const componentsProductQtyNote = {
  suryangeulSutjaro: "수량을 숫자로 입력하지 않아 담을 품목에서 제외했습니다",
  jumunDanwiMukeumeMatchwo: (step: unknown, value: unknown) =>
    `주문 단위 ${String(step)}묶음에 맞춰 ${String(value)}묶음으로 변경했습니다`,
  choesoJumunSuryangMukeume: (moq: unknown, value: unknown) =>
    `최소 주문 수량 ${String(moq)}묶음에 맞춰 ${String(value)}묶음으로 변경했습니다`,
} as const

export const componentsProductsFilterPanel = {
  kategori: "카테고리",
  jaego: "재고",
  jaegoIteumman: "재고 있음만",
} as const

export const componentsProductsStates = {
  mokrokJohoeSilpae: "목록 조회 실패",
  gyeolgwaEopeum: "결과 없음",
  pilteoSeorapYeonChaero: "필터 서랍 연 채로(좁은 폭)",
  sangpumJohoeSilpae: "상품 조회 실패",
  jaejilSeolmyeongBinSangpum: "재질 · 설명 빈 상품",
} as const

export const componentsQuotesBasketView = {
  gyeonjeokhamiBieotseupnida: "견적함이 비었습니다",
  sangpumSangse:
    "상품 상세 · 장바구니에서 「견적함에 담기」로 품목을 담아 주십시오.",
  gyeonjeokYocheong: "견적 요청",
  choeso: " · 최소 ",
  suryangMukeum: (name: unknown) => `『${String(name)}』 수량(묶음)`,
  suryangJuligi: (name: unknown) => `『${String(name)}』 수량 줄이기`,
  suryangNeulrigi: (name: unknown) => `『${String(name)}』 수량 늘리기`,
  sakje: (name: unknown) => `『${String(name)}』 삭제`,
  gyeonjeokYocheongBonaegi: "견적 요청 보내기",
  gagyeokeunGyeonjeokseoeseo: "· 가격은 견적서에서 받습니다",
  yocheongMemo: "요청 메모 ",
  seontaek: "(선택)",
  yeMaedalJeonggiNappum: "예: 매달 정기 납품 · 희망 납기 11월 둘째 주",
  jakkajiHuimangNapgiNappum: "자까지 · 희망 납기 · 납품 주기 · 인쇄 사양 등",
  gyeonjeokYocheonghagi: "견적 요청하기",
  // 견적함 줄 알림(계약 1.12.0 · 6차 고침 10 — 장바구니와 같은 판정)
  noticeUnavailable:
    "판매가 중지되었거나 공개되지 않은 품목입니다. 삭제한 뒤 견적을 요청해 주십시오.",
  noticeQtyRule: (moq: unknown, step: unknown) =>
    `수량이 주문 기준(최소 ${String(moq)}묶음 · ${String(step)}묶음 단위)에 맞지 않습니다. 수량을 수정해 주십시오.`,
  noticeStockShort:
    "재고가 수량보다 적습니다. 견적은 요청할 수 있으며, 주문할 때 재고를 다시 확인합니다.",
  blockedTitle: (n: unknown) =>
    `견적을 요청할 수 없는 품목이 ${String(n)}개 있습니다`,
  blockedText:
    "판매 중지 · 공개되지 않은 품목은 삭제하고, 주문 기준에 맞지 않는 수량은 수정한 뒤 요청해 주십시오.",
  unavailableRemove: "요청할 수 없는 품목 삭제",
  yocheonghamyeon:
    "요청하면 견적함이 비고, 견적 내역에서 진행을 봅니다. 견적서가 오면 담당자 이메일로도 알려 드립니다.",
} as const

export const componentsQuotesRequoteLink = {
  gateunGyeonjeokeuroDasi: "같은 견적으로 다시 주문",
} as const

export const componentsQuotesStates = {
  gyeonjeokhamJohoeSilpae: "견적함 조회 실패",
  binGyeonjeokham: "빈 견적함",
  gyeonjeokNaeyeokJohoe: "견적 내역 조회 실패",
  gyeonjeokEopeum: "견적 없음",
  gyeonjeokJohoeSilpae: "견적 조회 실패",
} as const

export const componentsQuotesRequoteQuote = {
  gateunPummokeuroDasi: "같은 품목으로 다시 요청",
  gateunPummokeuroDasiGyeonjeok: (number: unknown) =>
    `같은 품목으로 다시 요청 — 견적 ${String(number)}`,
  dasiYocheonghasigetseupnikka: "같은 품목으로 다시 요청하시겠습니까?",
  pummokSuryangGeudaero: (number: unknown, count: unknown) =>
    `견적 ${String(number)}의 품목 ${String(count)}개를 같은 수량으로 새 견적에 요청합니다.`,
  gyeonjeokhameunGeudaero: "견적함은 바뀌지 않습니다.",
  hanJulirado:
    "판매하지 않거나 주문 수량 기준이 바뀐 품목이 하나라도 있으면 요청하지 않습니다.",
  hanBeonman: "다시 요청은 견적 하나에 한 번 할 수 있습니다.",
  yocheongMemo: "요청 메모",
  seontaek: " (선택)",
  memoDescription: (max: unknown) =>
    `${String(max)}자까지 · 지난 요청 메모를 채워 두었습니다. 수정할 수 있습니다.`,
  dasiYocheong: "다시 요청",
  yocheonghaneunJung: "요청하는 중",
  gyeonjeokYocheongeulBonaetseupnida: "견적 요청을 보냈습니다",
  pummokGaeYocheong: (count: unknown) =>
    `품목 ${String(count)}개를 같은 수량으로 요청했습니다. 견적서가 오면 이 화면과 담당자 이메일로 알려 드립니다.`,
  gyeonjeokhameuroIdong: "견적함으로 이동",
  dasiYocheonghanGyeonjeokBogi: "다시 요청한 견적 보기",
  // 7차 #4 · #5 — 줄마다 지금 상태 · 수량 · 품목 제거
  baroYocheong: "바로 요청",
  gyeonjeokhameDamgi: "견적함에 담기",
  julEulBaeggeona:
    "품목을 제거했거나 수량을 바꾸었거나 요청할 수 없는 품목이 있습니다. 남은 품목을 견적함에 담고 견적함에서 요청해 주십시오.",
  hwakinhaneunJung: "지금 상태를 확인하는 중",
  gonggaeAnDoem: "공개되지 않은 품목 — 제거해 주십시오",
  panmaeJungji: "판매 중지 — 제거해 주십시오",
  suryangGijun: (moq: unknown, step: unknown) =>
    `수량 기준이 바뀌었습니다(최소 ${String(moq)}묶음 · ${String(step)}묶음 단위) — 수량을 수정해 주십시오`,
  hwakinMotham: "지금 상태를 확인하지 못했습니다 — 요청할 때 확인합니다",
  suryangMukeum: (name: unknown) => `『${String(name)}』 수량(묶음)`,
  suryangJuligi: (name: unknown) => `『${String(name)}』 수량 줄이기`,
  suryangNeulrigi: (name: unknown) => `『${String(name)}』 수량 늘리기`,
  pummokJegeo: (name: unknown) => `『${String(name)}』 품목 제거`,
  pummokJegeo2: "품목 제거",
  gyeonjeokhameDamatseupnida: (n: unknown) =>
    `품목 ${String(n)}개를 견적함에 담았습니다. 견적함에서 요청해 주십시오.`,
} as const

export const componentsQuotesWithdrawQuote = {
  yocheongGeodugi: "요청 거두기",
  yocheongGeodugiGyeonjeok: (number: unknown) =>
    `요청 거두기(견적 ${String(number)})`,
  gyeonjeokYocheongeul: "견적 요청을 거두시겠습니까?",
  gyeonjeokYocheongeul2: (number: unknown) =>
    `견적 ${String(number)} 요청을 거둡니다. 담당자는 이 견적서를 쓰지 않습니다.`,
  geodunYocheongeunDoedolril:
    "거둔 요청은 되돌릴 수 없습니다. 다시 받으려면 견적함에 담아 새로 요청해 주십시오.",
  geusaiDamdangjaga: "그사이 담당자가 견적서를 보내면 거둘 수 없습니다.",
  geoduneunJung: "거두는 중",
  gyeonjeokYocheongeul3: "견적 요청을 거두었습니다",
  gateunPummokiPilyohamyeon:
    "같은 품목이 필요하면 견적함에 담아 다시 요청해 주십시오.",
} as const

export const componentsScreenStates = {
  sangpumeulBulreooneun: "상품을 불러오는 중입니다",
} as const

export const componentsSiteNav = {
  juMenyu: "주 메뉴",
  menyuYeolgi: "메뉴 열기",
  menyu: "메뉴",
  menyuDatgi: "메뉴 닫기",
} as const

export const componentsSupportContact = {
  jeonhwa: "전화",
  unyeongSigan: "운영 시간",
  imeil: "이메일",
} as const

export const componentsSupportInquiryForm = {
  jemokeul2jaIsangIpryeokhae: "제목을 2자 이상 입력해 주십시오",
  naeyongeul5jaIsang: "내용을 5자 이상 입력해 주십시오",
  jemok: "제목",
  naeyong: "내용",
  n2000jakkajiGyugyeokSuryang:
    "2000자까지 · 규격 · 수량 · 희망 납기를 입력하면 답변이 빠릅니다",
} as const

export const componentsSupportStates = {
  gongjiJohoeSilpae: "공지 조회 실패",
  gongjiEopeum: "공지 없음",
  faqJohoeSilpae: "FAQ 조회 실패",
  faqEopeum: "FAQ 없음",
  munuiJohoeSilpae: "문의 조회 실패",
  munuiEopeum: "문의 없음",
} as const

export const componentsThemeToggle = {
  dakeuModeuroByeongyeong: "다크 모드로 변경",
  raiteuModeuroByeongyeong: "라이트 모드로 변경",
} as const

/** 모두(검사 스크립트 · 번역 대조용 — 화면은 묶음을 따로 들인다) */
export const componentsSiteDemoBar = {
  demoSaiteu: "데모 사이트 안내",
  demoSaiteuImnida:
    "데모 사이트입니다 · 매시 정각에 처음 모습으로 돌아갑니다 · ",
  bunNameum: (n: unknown) => `${String(n)}분 남음`,
  mailEunBonaeji: " · 메일은 보내지 않습니다",
  // 좁은 폭(md 아래) — 한 줄에 들게 줄인 글
  jjalbeun: (n: unknown) => `데모 · ${String(n)}분 뒤 처음 모습으로`,
  // 데모 어드민으로 가는 얇은 링크(새 탭)
  gwanrijaHwamyeon: "관리자 화면 보기",
  // 링크 설명(화면에 보이지 않음 — title · aria-describedby · 어드민 띠와 같은 꼴)
  gwanrijaAnnae:
    "새 탭에서 열립니다. 체험 관리자 계정은 관리자 로그인 화면에 나옵니다.",
} as const

export const componentsAccountDemoNotice = {
  cheheomGyejeong: "체험 계정",
  cheheomGyejeongAnnae:
    "데모 사이트는 체험 계정으로 둘러볼 수 있습니다. 매시 정각에 처음 모습으로 돌아갑니다.",
  aidi: "아이디",
  bimilbeonho: "비밀번호",
  cheheomGyejeongeuroRogeuin: "체험 계정으로 로그인",
  siheomSaeopjaBeonho: (no: unknown) =>
    `데모에서는 시험 사업자등록번호 ${String(no)}로 가입해 볼 수 있습니다. 가입한 계정은 매시 정각에 사라집니다.`,
  demoeseoneunBakkulSu: "데모에서는 바꿀 수 없습니다",
  demoeseoneunBakkulSuEopseupnida:
    "체험 계정은 여러 방문자가 함께 씁니다. 비밀번호 변경 · 탈퇴는 데모에서 막혀 있습니다.",
} as const

export const ko = {
  common,
  appCartPage,
  appCheckoutPage,
  appCheckoutPayIdFailPage,
  appCheckoutPayIdPage,
  appCheckoutPayIdSuccessPage,
  appError,
  appFaqPage,
  appGlobalError,
  appSupportPage,
  appLayout,
  appLoginPage,
  appMyAccountPage,
  appMyInquiriesIdPage,
  appMyInquiriesNewPage,
  appMyInquiriesPage,
  appMyOrdersIdPage,
  appMyOrdersPage,
  appMyPage,
  appMyPaymentsPage,
  appMyQuotesIdPage,
  appMyQuotesPage,
  appMyShippingPage,
  appMyStatusPage,
  appMyTaxInfoPage,
  appMyWithdrawPage,
  appNotFound,
  appNoticesIdPage,
  appNoticesPage,
  appOpengraphImage,
  appOrdersIdCompletePage,
  appPage,
  appPasswordResetPage,
  appPrivacyPage,
  appProductsIdPage,
  appProductsPage,
  appQuoteBasketPage,
  appSignupPage,
  appTermsPage,
  componentsAccountAuthForms,
  componentsAccountAccountSections,
  componentsAccountSettingsForms,
  componentsAccountSignupCancel,
  componentsAccountSignupForm,
  componentsAccountSignupStatus,
  componentsBackToTop,
  componentsCartCartView,
  componentsCartStates,
  componentsCheckoutCheckoutForm,
  componentsCheckoutMockPayWindow,
  componentsCheckoutPayCardButton,
  componentsCheckoutPayReturn,
  componentsCheckoutStates,
  componentsCheckoutTossPayWindow,
  componentsCommandCommandPanel,
  componentsCommandIrreversibleCommand,
  componentsHomeHomeSections,
  componentsHomeStates,
  componentsKitActiveFilters,
  componentsKitAddressFields,
  componentsKitBankField,
  componentsKitCopyButton,
  componentsKitFileField,
  componentsKitFilterDrawer,
  componentsKitFormField,
  componentsKitListFilters,
  componentsKitPageCrumbs,
  componentsKitPageLinks,
  componentsKitPhone,
  componentsKitPlaceholder,
  componentsKitLeaveGuard,
  componentsSiteDemoBar,
  componentsAccountDemoNotice,
  componentsKitPostcodeButton,
  componentsKitPrintButton,
  componentsKitPrintParties,
  componentsKitRail,
  componentsKitSaveShare,
  componentsKitDetailSection,
  componentsKitSearchForm,
  componentsKitSessionLost,
  componentsKitToaster,
  componentsKitUndoList,
  componentsLegalDocumentPage,
  componentsMyGuard,
  componentsMyStates,
  componentsNavProgress,
  componentsNotFoundBody,
  componentsOrderFormat,
  componentsOrdersOrderActions,
  componentsOrdersPaymentBox,
  componentsOrdersStates,
  componentsPresetsDB3AccountMenu,
  componentsPresetsDB3Shell,
  componentsPresetsPresetShell,
  componentsPresetsVariants,
  componentsProductCartPicker,
  componentsProductDetailBuy,
  componentsProductFormat,
  componentsProductProductCard,
  componentsProductProductGallery,
  componentsProductQtyNote,
  componentsProductsFilterPanel,
  componentsProductsProductSearch,
  componentsProductsStates,
  componentsQuotesBasketView,
  componentsQuotesRequoteLink,
  componentsQuotesRequoteQuote,
  componentsQuotesStates,
  componentsQuotesWithdrawQuote,
  componentsScreenStates,
  componentsSiteNav,
  componentsSupportContact,
  componentsSupportInquiryForm,
  componentsSupportStates,
  componentsThemeToggle,
} as const
