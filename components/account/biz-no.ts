// 사업자등록번호 보이기 — 000-00-00000(W8 개선 F가-21 · 계약은 숫자 10자리로 주고받는다). 꼴이 다르면 받은 그대로
export const bizNoLabel = (v: string) =>
  /^[0-9]{10}$/.test(v) ? `${v.slice(0, 3)}-${v.slice(3, 5)}-${v.slice(5)}` : v
