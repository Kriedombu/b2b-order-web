import { Container } from "@/components/site/container"
import { componentsNotFoundBody as tx, common as tc } from "@/lib/copy/ko"
import { ButtonLink } from "@/components/kit/button-link"

// 404 본문(코드값 「404」 줄은 싣지 않는다 — 사람에게 뜻이 없다 · W8 개선 D14) — 루트 app/not-found.tsx(주소가 없을 때 · 셸을 스스로 그림)와 app/(site)/not-found.tsx(사이트 화면의 notFound() · 사이트 레이아웃 셸 안)가 같이 쓴다
export function NotFoundBody() {
  return (
    <Container className="flex flex-col items-start gap-6 py-24">
      <h1 className="text-3xl font-bold">{tx.peijireulChateulSu}</h1>
      <p className="text-muted">{tx.jusogaBakkwieotgeona}</p>
      <ButtonLink href="/" size="lg">
        {tc.homeuro}
      </ButtonLink>
    </Container>
  )
}
