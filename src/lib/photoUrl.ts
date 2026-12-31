/** Miniatures via l’API Image Transformation de Supabase, sinon URL d’origine. */
let transformAvailable = true

export function disablePhotoTransform() {
  transformAvailable = false
}

export function sizedPhoto(url: string, width: number, height?: number, quality = 70): string {
  if (!transformAvailable) return url
  if (!url || url.startsWith('data:') || url.startsWith('blob:')) return url
  if (url.startsWith('/') && !url.startsWith('//')) return url

  const objectMarker = '/storage/v1/object/'
  const renderMarker = '/storage/v1/render/image/'
  let base = url
  if (url.includes(objectMarker)) {
    base = url.replace(objectMarker, renderMarker)
  } else if (!url.includes(renderMarker)) {
    return url
  }

  const [path, existingQuery] = base.split('?')
  const params = new URLSearchParams(existingQuery || '')
  params.set('width', String(width))
  if (height) params.set('height', String(height))
  params.set('resize', 'cover')
  params.set('quality', String(quality))
  return `${path}?${params.toString()}`
}
