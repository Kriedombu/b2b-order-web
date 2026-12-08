// U18 세금계산서 정보(R32 · A17 — 발행은 2차) — 아직 없으면 회사 정보로 채운 칸 + 「아직 적지 않았어요」, 있으면 그 값
import type { Metadata } from "next"
import { Alert } from "@heroui/react"

import { TaxInfoForm } from "@/components/account/settings-forms"
import { PageCrumbs } from "@/components/kit/page-crumbs"
import { myGate } from "@/components/my/guard"
import { ErrorBlock } from "@/components/screen/states"
import { Container } from "@/components/site/container"
import { getMe, getTaxInfo } from "@/lib/api/server"
import { appMyTaxInfoPage as tx, common as tc } from "@/lib/copy/ko"

export const metadata: Metadata = { title: tc.segeumgyesanseoJeongbo }

export default async function Page() {
  const me = await getMe()
  const gate = myGate(me, tx.segeumgyesanseoJeongboreul, "/my/tax-info")
  let body: React.ReactNode = gate
  if (!gate && me.ok) {
    const tax = await getTaxInfo()
    const c = me.data.company
    body = !tax.ok ? (
      <ErrorBlock
        title={tx.segeumgyesanseoJeongboreul2}
        text={tc.jamsiDwiDasiSidohae2}
        retryHref="/my/tax-info"
      />
    ) : (
      <div className="flex flex-col gap-4">
        {tax.data === null && (
          <Alert status="accent" data-slot="tax-empty">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{tx.ajikSegeumgyesanseo}</Alert.Title>
              <Alert.Description>
                {tx.hoesaJeongboroKaneulChaewo}
              </Alert.Description>
            </Alert.Content>
          </Alert>
        )}
        <TaxInfoForm
          info={
            tax.data ?? {
              companyName: c.name,
              bizNo: c.bizNo,
              ceo: c.ceo,
              businessType: "",
              businessItem: "",
              email: me.data.manager.email,
            }
          }
        />
        <p className="text-sm text-muted">{tx.segeumgyesanseoBalhaengeun}</p>
      </div>
    )
  }
  return (
    <Container className="flex flex-col gap-6 py-6 md:py-8">
      <PageCrumbs
        items={[
          { title: tc.hom, href: "/" },
          { title: tc.maipeiji, href: "/my" },
          { title: tc.segeumgyesanseoJeongbo },
        ]}
      />
      <h1 className="text-2xl font-bold md:text-3xl">
        {tc.segeumgyesanseoJeongbo}
      </h1>
      {body}
    </Container>
  )
}
