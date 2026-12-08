// U27 이용약관 · 개인정보 처리방침(검수 7-1) — 지금 판(운영 설정 Settings.documents — 가입 · 주문 동의가 이 판으로 남는다) · 본문 자리
// 본문은 운영하는 회사가 정한 문서다(A36) — 이 레포는 가상 회사라 「견본 약관 자리」 안내만 둔다. 법률 문구를 지어 넣지 않는다(근거 없는 문구)
import { Alert } from "@heroui/react"

import { PageCrumbs } from "@/components/kit/page-crumbs"
import { ErrorBlock } from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getSettings } from "@/lib/api/server"
import { componentsLegalDocumentPage as tx, common as tc } from "@/lib/copy/ko"
import { TextLink } from "@/components/kit/text-link"
import { DEMO } from "@/lib/demo"
import { COMPANY } from "@/lib/site"

export async function DocumentPage({
  doc,
  title,
}: {
  doc: "terms" | "privacy"
  title: string
}) {
  const settings = await getSettings()
  const current = settings.ok
    ? settings.data.documents.find((d) => d.doc === doc)
    : undefined
  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs items={[{ title: tc.hom, href: "/" }, { title }]} />
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {current && (
          <p data-slot="doc-version" className="text-sm text-muted">
            {current.version}
            {tx.beojeonGaipJumunhalTtaeI}
          </p>
        )}
      </div>
      {!settings.ok ? (
        <ErrorBlock
          title={tx.eulBulreooji(title)}
          text={tc.jamsiDwiDasiSidohae2}
          retryHref={doc === "terms" ? "/terms" : "/privacy"}
        />
      ) : (
        <Alert
          status="default"
          data-slot="doc-placeholder"
          className="max-w-3xl"
        >
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              {DEMO
                ? tx.demoBonmunJari(COMPANY.legalName)
                : tx.gyeonbonYakgwanJari}
            </Alert.Title>
            <Alert.Description>
              {title}
              {DEMO ? tx.demoBonmun : tx.bonmuneunUnyeonghaneun}
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      <p className="text-sm">
        {tx.gunggeumhanJeomeun}{" "}
        <TextLink href="/faq">{tx.jajuMutneunJilmun}</TextLink>
        {tx.eseoChatgeonaMunuiro}
      </p>
    </Container>
  )
}
