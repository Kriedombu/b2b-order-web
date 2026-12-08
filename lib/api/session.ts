// 로그인 흉내 — 쿠키 `session`에 사용자 id (계약의 securitySchemes.session · 값의 모양은 계약 밖)
// 쿠키는 검토 모드에서만 받는 시험 로그인(POST /api/review/login — 검토 막대의 「사용자」)이 준다. 쿠키가 없거나 모르는 값이면 손님(401).
// 일반 빌드에서는 쿠키가 있어도 손님이다 — 손으로 만든 쿠키(`session=<사용자 id>`)로 로그인되지 않는다(backlog 55 · check:review-off)
// 실제 인증이 생기면 이 파일과 목의 resolveUser만 바꾼다
export const SESSION_COOKIE = "session"
