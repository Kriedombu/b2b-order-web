import { defineConfig, globalIgnores } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // 화면 코드는 목(lib/mock)을 부르지 않는다 — 데이터는 연결층(lib/api/server.ts · client.ts), 계약 문구는 lib/api/messages.ts (backlog 56).
  // 목을 부르는 곳은 연결층 lib/api/server.ts(목 모드)와 목 Route Handler(app/api/**)뿐이다
  {
    files: [
      "app/**/*.{ts,tsx}",
      "components/**/*.{ts,tsx}",
      "hooks/**/*.{ts,tsx}",
      "lib/api/**/*.ts",
      "lib/presets/**/*.{ts,tsx}",
      "lib/sample/**/*.{ts,tsx}",
      "lib/site.ts",
      "lib/utils.ts",
    ],
    ignores: ["app/api/**", "lib/api/server.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/lib/mock",
                "@/lib/mock/*",
                "**/lib/mock",
                "**/lib/mock/*",
              ],
              message:
                "화면 코드는 목을 부르지 않는다 — 데이터는 lib/api(server.ts · client.ts), 계약 문구는 lib/api/messages.ts",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // 생성 파일(계약에서 만든 타입)
    "lib/api/schema.d.ts",
    // 백엔드 벌 설치본(scripts/lib/backend.mjs — git 무시)
    ".cache/**",
    // 에이전트 작업 사본(git worktree — .claude/worktrees · git 무시)
    ".claude/**",
  ]),
])

export default eslintConfig
