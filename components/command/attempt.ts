"use client"

// 같은 시도는 같은 Idempotency-Key — 시도 = 보내는 내용(sig)이 같고, 확정된 결과(성공 · 거절)가 오기 전까지.
// 두 번 눌러도, 연결이 끊겨 다시 시도해도 같은 키라 서버에서는 한 번이다. 내용이 바뀌거나 결과가 확정되면 새 키
import { useRef } from "react"

import { newIdempotencyKey } from "@/lib/api/client"

export function useAttemptKey() {
  const attempt = useRef<{ key: string; sig: string } | null>(null)
  return {
    /** 이 내용으로 보낼 키 — 같은 시도면 같은 키 */
    keyFor(sig: string): string {
      if (!attempt.current || attempt.current.sig !== sig)
        attempt.current = { key: newIdempotencyKey(), sig }
      return attempt.current.key
    },
    /** 결과가 확정됐으면(성공 · 거절) 다음은 새 시도 */
    settle(definitive: boolean) {
      if (definitive) attempt.current = null
    },
  }
}
