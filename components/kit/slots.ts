// 부품 안쪽 칸의 className 자리 (backlog 28 · B42)
// 공용 부품(components/kit · components/site)은 바깥 요소를 className으로, 안쪽 칸마다 classNames={{ 칸: "…" }}로 모양을 받는다.
// 쓰는 쪽이 data-slot 속성을 골라 안쪽 칸을 바깥에서 덮는 임의 변형(& 뒤 [data-slot=…])을 쓰지 않게 —
// 참고 구현 하나(4LIB)의 변형 파일 19개에서 102번 나왔고, 부품의 안쪽 구조가 바뀌면 소리 없이 깨진다.
// 잔재 검사(scripts/check-residue.mjs)가 app · components에서 그런 선택자를 세어 0이 아니면 막는다
export type SlotClassNames<Slot extends string> = Partial<Record<Slot, string>>
