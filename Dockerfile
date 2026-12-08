# 사용자 웹 이미지(W7 — Cloud Run · 운영 · 스테이징 두 벌) — Node 24.18 · pnpm 11.24.0 · 일반 빌드(검토 모드 꺼짐 — 검토 빌드는 배포하지 않는다)
# 배포는 백엔드 레포 deploy/60-front.sh가 이 레포의 커밋된 소스로: docker buildx build --platform linux/amd64 --build-arg … -t <이미지> --push .
# - 빌드 인자(빌드 때 화면 묶음에 박힌다 — 바뀌면 다시 빌드): NEXT_PUBLIC_SENTRY_DSN · NEXT_PUBLIC_SENTRY_ENVIRONMENT · NEXT_PUBLIC_TOSS_CLIENT_KEY ·
#   NEXT_PUBLIC_SITE_URL · DEPLOY_ENV(stg · prod — prod가 아니면 X-Robots-Tag: noindex · next.config.ts). 빌드 단계에만 있다 — 실행 단계 기록(docker history)에 남지 않는다
# - 실행 때 값(Cloud Run 환경 변수 — 이미지에 넣지 않는다): API_BACKEND_URL · INTERNAL_SECRET · PORT(Cloud Run이 8080)
# - 출력은 next.config.ts output "standalone"(쓰는 파일만 — node_modules 통째 복사 없음) + public · .next/static을 옮긴다 · 실행은 비루트(node)
# - 들어가는 파일은 .dockerignore(들일 것만 적는 꼴) — 비밀(.env 계열) · 내부 작업 파일 · 백엔드 벌 설치본 · 캡처 · 문서 · 시험 · 목 견본 사진이 들어가지 않는다
#   확인: docker run --rm --entrypoint find <이미지> /app -path /app/node_modules -prune -o -type f -print

FROM node:24.18.0-trixie-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
  PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
  NEXT_OUTPUT=standalone
# pnpm 판은 package.json packageManager(pnpm@11.24.0 — 데모 전환 2026-11-17)와 같게 고정한다 · NEXT_OUTPUT=standalone — next.config.ts가 이때만 standalone(Vercel은 제 출력)
RUN corepack enable && corepack prepare pnpm@11.24.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG NEXT_PUBLIC_SENTRY_DSN=
ARG NEXT_PUBLIC_SENTRY_ENVIRONMENT=
ARG NEXT_PUBLIC_TOSS_CLIENT_KEY=
ARG NEXT_PUBLIC_SITE_URL=
ARG DEPLOY_ENV=
# pnpm build = NEXT_PUBLIC_REVIEW=0 next build(일반 빌드)
RUN pnpm build

FROM node:24.18.0-trixie-slim
ENV NODE_ENV=production \
  NEXT_TELEMETRY_DISABLED=1 \
  HOSTNAME=0.0.0.0 \
  PORT=8080
WORKDIR /app
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 8080
CMD ["node", "server.js"]
