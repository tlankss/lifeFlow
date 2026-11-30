export interface CompressImageOptions {
  maxWidth?: number
  maxHeight?: number
  quality?: number
  mimeType?: 'image/jpeg' | 'image/webp'
}

export interface CompressedImageResult {
  dataUrl: string
  width: number
  height: number
  originalBytes: number
  compressedBytes: number
  savedPercent: number
}

export function calculateTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  if (!srcWidth || !srcHeight || srcWidth <= 0 || srcHeight <= 0) {
    return { width: maxWidth, height: maxHeight }
  }
  const scale = Math.min(1, maxWidth / srcWidth, maxHeight / srcHeight)
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
  }
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',')
  if (!dataUrl.startsWith('data:') || commaIdx === -1) return 0
  const base64 = dataUrl.slice(commaIdx + 1).trim()
  if (!base64) return 0
  let padding = 0
  if (base64.endsWith('==')) padding = 2
  else if (base64.endsWith('=')) padding = 1
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding)
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.readAsDataURL(file)
  })
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片解码失败，请确认文件未损坏'))
    img.src = src
  })
}

export async function compressImageDataUrl(
  dataUrl: string,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  const {
    maxWidth = 1280,
    maxHeight = 1280,
    quality = 0.82,
    mimeType = 'image/jpeg',
  } = options

  const originalBytes = estimateDataUrlBytes(dataUrl)
  if (typeof document === 'undefined' || !dataUrl.startsWith('data:image/')) {
    return {
      dataUrl,
      width: 0,
      height: 0,
      originalBytes,
      compressedBytes: originalBytes,
      savedPercent: 0,
    }
  }

  const img = await loadImageElement(dataUrl)
  const target = calculateTargetDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height, maxWidth, maxHeight)

  const canvas = document.createElement('canvas')
  canvas.width = target.width
  canvas.height = target.height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return {
      dataUrl,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      originalBytes,
      compressedBytes: originalBytes,
      savedPercent: 0,
    }
  }

  // Fill white background before JPEG encoding so transparent PNG covers stay clean
  if (mimeType === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, target.width, target.height)
  }
  ctx.drawImage(img, 0, 0, target.width, target.height)

  const compressedUrl = canvas.toDataURL(mimeType, quality)
  const compressedBytes = estimateDataUrlBytes(compressedUrl)

  // Keep original if compression did not reduce size (unless dimensions shrank)
  const useOriginal = compressedBytes >= originalBytes && target.width === (img.naturalWidth || img.width)
  const finalUrl = useOriginal ? dataUrl : compressedUrl
  const finalBytes = useOriginal ? originalBytes : compressedBytes
  const savedPercent =
    originalBytes > 0 ? Math.max(0, Math.round(((originalBytes - finalBytes) / originalBytes) * 100)) : 0

  return {
    dataUrl: finalUrl,
    width: target.width,
    height: target.height,
    originalBytes,
    compressedBytes: finalBytes,
    savedPercent,
  }
}

export async function compressImageFile(
  file: File,
  options: CompressImageOptions = {}
): Promise<CompressedImageResult> {
  const rawUrl = await readFileAsDataUrl(file)
  const res = await compressImageDataUrl(rawUrl, options)
  const orig = file.size || res.originalBytes
  const savedPercent = orig > 0 ? Math.max(0, Math.round(((orig - res.compressedBytes) / orig) * 100)) : res.savedPercent
  return {
    ...res,
    originalBytes: orig,
    savedPercent,
  }
}
