"use client"

// 상품 사진(계약 1.4.0 ProductImage) — 주소는 응답 그대로(키로 조립하지 않는다). 사진이 없거나 불러오지 못하면 분류 아이콘 자리표시 — 깨진 그림이 보이지 않는다
// <img>를 쓴다(next/image 최적화 없음 — 이미지 설계안 §2-6): 크기는 이미 둘(small 400 · large 1200)이고, 최적화 캐시는
//   Cloud Run 인스턴스와 함께 사라진다(추정). 그래서 @next/next/no-img-element를 이 파일에서만 끈다
// 불러오기 실패는 onError + 하이드레이션 때 이미 끝난 그림 확인(complete인데 naturalWidth 0) — React가 붙기 전에 난 error 이벤트는 onError로 오지 않는다
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react"

import type { ProductImage } from "@/lib/api/types"

import { CategoryIcon } from "./category-icon"

export function ProductPhoto({
  image,
  size,
  categoryId,
  alt,
  eager = false,
  priority = false,
}: {
  image: ProductImage | null
  size: "small" | "large"
  categoryId: string
  /** 카드 · 줄은 ""(바로 옆이 상품 이름) · 상세 큰 그림은 「{품명} — 사진 i/n」 */
  alt: string
  /** 첫 화면(첫 줄 카드 · 상세 큰 그림)만 — 나머지는 내려야 받는다 */
  eager?: boolean
  /** 첫 화면의 가장 큰 그림(LCP 후보 — 목록 좁은 폭 첫 줄 · 상세 큰 그림)만 fetchpriority=high. React가 eager 그림을 응답 머리글
   *  Link: rel=preload로 미리 알리는데(Next onHeaders) 그 줄에도 fetchpriority=high가 붙는다 — 낮은 우선순위로 줄 서지 않는다(LCP 측정 2026-11-10) */
  priority?: boolean
}) {
  const src = image?.[size]
  const [failed, setFailed] = useState<string | null>(null)
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const img = ref.current
    if (src && img?.complete && img.naturalWidth === 0) setFailed(src)
  }, [src])

  if (!src || failed === src)
    return (
      <span data-photo={src ? "failed" : "none"} className="contents">
        <CategoryIcon
          icon={categoryId}
          className="size-1/3 max-h-16 max-w-16 opacity-70"
        />
      </span>
    )
  return (
    <img
      ref={ref}
      src={src}
      alt={alt}
      data-photo="image"
      loading={eager || priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      onError={() => setFailed(src)}
      className="size-full object-contain"
    />
  )
}
