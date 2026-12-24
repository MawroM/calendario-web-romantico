import { createClient } from '@/lib/supabase/client'

const CARD_WIDTH = 900
const SCALE = 2
const PHOTO_MAX_HEIGHT = 620
const COPY_PADDING_X = 56
const COPY_PADDING_TOP = 36
const COPY_PADDING_BOTTOM = 44
const EYEBROW_FONT = '700 13px Arial, Helvetica, sans-serif'
const EYEBROW_TRACKING = 2.2
const EYEBROW_LINE_HEIGHT = 19
const CAPTION_FONT = "400 32px Georgia, 'Times New Roman', serif"
const CAPTION_FONT_SIZE = 32
const CAPTION_LINE_HEIGHT = 50
const CAPTION_GAP = 16
const DATE_FONT = '400 16px Arial, Helvetica, sans-serif'
const DATE_FONT_SIZE = 16
const DATE_LINE_HEIGHT = 24
const DATE_GAP = 22

const COLORS = {
  paper: '#fffdf7',
  photoBand: '#1d2a24',
  eyebrow: '#8b7447',
  caption: '#394a40',
  date: '#8b8d80',
}

type PostcardDownloadOptions = {
  photoPath: string
  eyebrow: string
  caption: string
  createdAt?: string | null
  filenamePrefix?: string
}

function baselineOffset(lineHeight: number, fontSize: number) {
  return lineHeight / 2 + fontSize * 0.35
}

function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }
    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (context.measureText(candidate).width <= maxWidth) {
        current = candidate
        continue
      }
      if (current) lines.push(current)
      if (context.measureText(word).width <= maxWidth) {
        current = word
        continue
      }
      let chunk = ''
      for (const character of word) {
        if (chunk && context.measureText(chunk + character).width > maxWidth) {
          lines.push(chunk)
          chunk = character
        } else {
          chunk += character
        }
      }
      current = chunk
    }
    if (current) lines.push(current)
  }
  return lines
}

function measureTrackedText(context: CanvasRenderingContext2D, text: string, tracking: number) {
  let width = 0
  for (const character of text) width += context.measureText(character).width + tracking
  return Math.max(0, width - tracking)
}

function drawTrackedText(context: CanvasRenderingContext2D, text: string, x: number, y: number, tracking: number, maxWidth: number) {
  let cursor = x
  for (const character of text) {
    const width = context.measureText(character).width
    if (cursor + width > x + maxWidth) break
    context.fillText(character, cursor, y)
    cursor += width + tracking
  }
}

function loadPhoto(blob: Blob) {
  const objectUrl = URL.createObjectURL(blob)
  return new Promise<{ photo: HTMLImageElement; release: () => void }>((resolve, reject) => {
    const photo = new Image()
    photo.crossOrigin = 'anonymous'
    photo.onload = () => resolve({ photo, release: () => URL.revokeObjectURL(objectUrl) })
    photo.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('No pudimos preparar la foto de la postal.'))
    }
    photo.src = objectUrl
  })
}

function formatDate(createdAt?: string | null) {
  if (!createdAt) return ''
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-ES', { dateStyle: 'long' })
}

export async function renderPostcardImage(photoBlob: Blob, { eyebrow, caption, createdAt }: { eyebrow: string; caption: string; createdAt?: string | null }) {
  const { photo, release } = await loadPhoto(photoBlob)
  try {
    const eyebrowText = eyebrow.trim().toUpperCase()
    const captionText = caption.trim()
    const dateLabel = formatDate(createdAt)

    const measureContext = document.createElement('canvas').getContext('2d')
    if (!measureContext) throw new Error('Tu navegador no permite crear la imagen de la postal.')

    const contentWidth = CARD_WIDTH - COPY_PADDING_X * 2
    measureContext.font = CAPTION_FONT
    const captionLines = captionText ? wrapText(measureContext, captionText, contentWidth) : []

    const photoRatio = photo.naturalHeight / photo.naturalWidth || 2 / 3
    const photoHeight = Math.min(PHOTO_MAX_HEIGHT, Math.round(CARD_WIDTH * photoRatio))

    let copyHeight = COPY_PADDING_TOP
    if (eyebrowText) copyHeight += EYEBROW_LINE_HEIGHT + (captionLines.length || dateLabel ? CAPTION_GAP : 0)
    copyHeight += captionLines.length * CAPTION_LINE_HEIGHT
    if (dateLabel) copyHeight += (captionLines.length || eyebrowText ? DATE_GAP : 0) + DATE_LINE_HEIGHT
    copyHeight += COPY_PADDING_BOTTOM

    const cardHeight = photoHeight + copyHeight
    const canvas = document.createElement('canvas')
    canvas.width = CARD_WIDTH * SCALE
    canvas.height = Math.round(cardHeight * SCALE)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Tu navegador no permite crear la imagen de la postal.')
    context.scale(SCALE, SCALE)

    context.fillStyle = COLORS.paper
    context.fillRect(0, 0, CARD_WIDTH, cardHeight)

    context.fillStyle = COLORS.photoBand
    context.fillRect(0, 0, CARD_WIDTH, photoHeight)
    const fit = Math.min(CARD_WIDTH / photo.naturalWidth, photoHeight / photo.naturalHeight)
    const drawnWidth = photo.naturalWidth * fit
    const drawnHeight = photo.naturalHeight * fit
    context.drawImage(photo, (CARD_WIDTH - drawnWidth) / 2, (photoHeight - drawnHeight) / 2, drawnWidth, drawnHeight)

    context.textAlign = 'left'
    context.textBaseline = 'alphabetic'

    let cursorY = photoHeight + COPY_PADDING_TOP
    if (eyebrowText) {
      context.font = EYEBROW_FONT
      context.fillStyle = COLORS.eyebrow
      if (measureTrackedText(context, eyebrowText, EYEBROW_TRACKING) > contentWidth) {
        context.fillText(eyebrowText, COPY_PADDING_X, cursorY + baselineOffset(EYEBROW_LINE_HEIGHT, 13))
      } else {
        drawTrackedText(context, eyebrowText, COPY_PADDING_X, cursorY + baselineOffset(EYEBROW_LINE_HEIGHT, 13), EYEBROW_TRACKING, contentWidth)
      }
      cursorY += EYEBROW_LINE_HEIGHT
      if (captionLines.length || dateLabel) cursorY += CAPTION_GAP
    }

    if (captionLines.length) {
      context.font = CAPTION_FONT
      context.fillStyle = COLORS.caption
      const offset = baselineOffset(CAPTION_LINE_HEIGHT, CAPTION_FONT_SIZE)
      captionLines.forEach((line, index) => {
        context.fillText(line, COPY_PADDING_X, cursorY + CAPTION_LINE_HEIGHT * index + offset)
      })
      cursorY += captionLines.length * CAPTION_LINE_HEIGHT
    }

    if (dateLabel) {
      context.font = DATE_FONT
      context.fillStyle = COLORS.date
      cursorY += DATE_GAP
      context.fillText(dateLabel, COPY_PADDING_X, cursorY + baselineOffset(DATE_LINE_HEIGHT, DATE_FONT_SIZE))
    }

    const imageBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94))
    if (!imageBlob) throw new Error('No pudimos crear la imagen de la postal.')
    return imageBlob
  } finally {
    release()
  }
}

export async function savePostcard({
  photoPath,
  eyebrow,
  caption,
  createdAt,
  filenamePrefix = 'postal',
}: PostcardDownloadOptions) {
  const { data: image, error: imageError } = await createClient().storage.from('couple-moments').download(photoPath)
  if (imageError || !image) throw new Error('No pudimos leer la foto. Comprueba tu conexión e inténtalo de nuevo.')

  const imageBlob = await renderPostcardImage(image, { eyebrow, caption, createdAt })

  const date = createdAt ? new Date(createdAt) : null
  const filenameDate = date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : ''
  const downloadUrl = URL.createObjectURL(imageBlob)
  const link = document.createElement('a')
  link.href = downloadUrl
  link.download = filenameDate ? `${filenamePrefix}-${filenameDate}.jpg` : `${filenamePrefix}.jpg`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 30_000)
}
