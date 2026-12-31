'use client'

import { useEffect, useState } from 'react'
import { disablePhotoTransform, sizedPhoto } from '@/lib/photoUrl'
import { ENT_BANNER } from '@/lib/espaceEntreprisesTheme'

export function CopPhoto({
  src,
  alt = '',
  className,
  width,
  height,
  eager = false,
}: {
  src: string
  alt?: string
  className?: string
  width: number
  height?: number
  eager?: boolean
}) {
  const target = sizedPhoto(src, width, height)
  const [current, setCurrent] = useState(target)

  useEffect(() => {
    setCurrent(sizedPhoto(src, width, height))
  }, [src, width, height])

  return (
    <img
      src={current}
      alt={alt}
      className={className}
      style={{ backgroundColor: ENT_BANNER }}
      width={width}
      height={height || Math.round(width * 0.62)}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : 'low'}
      onError={() => {
        if (current !== src) {
          disablePhotoTransform()
          setCurrent(src)
        }
      }}
    />
  )
}
