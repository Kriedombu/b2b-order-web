// U22 비밀번호 재설정 — 요청(이메일 → 메일 링크) · 메일 링크(?token=)로 열면 새 비밀번호(토큰 한 번 · 30분)
// 없는 이메일이어도 같은 안내(가입 여부를 드러내지 않음 — 해석)
import type { Metadata } from "next"

import {
  ResetConfirmForm,
  ResetRequestForm,
} from "@/components/account/auth-forms"
import { one } from "@/components/kit/list-query"
import { Container } from "@/components/site/container"
import { appPasswordResetPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"

export const metadata: Metadata = { title: tc.bimilbeonhoJaeseoljeong }

export default async function Page(props: PageProps<"/password-reset">) {
  const token = one((await props.searchParams).token)
  return (
    <Container className="flex justify-center py-10 md:py-16">
      <div className="flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold md:text-3xl">
            {token ? tx.saeBimilbeonhoSeoljeong : tc.bimilbeonhoJaeseoljeong}
          </h1>
          <p className="text-sm text-muted">
            {token ? tx.saeBimilbeonhoreulDuBeon : tx.gaiphanImeileul}
          </p>
        </div>
        {token ? <ResetConfirmForm token={token} /> : <ResetRequestForm />}
        <p className="text-sm">
          <TextLink href="/login">{tx.rogeuineuro}</TextLink>
        </p>
      </div>
    </Container>
  )
}
