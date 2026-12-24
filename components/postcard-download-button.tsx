'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { savePostcard } from '@/lib/love/postcard-download'

type Props = {
  photoPath: string
  eyebrow: string
  caption: string
  createdAt?: string | null
  filenamePrefix?: string
  label?: string
  ariaLabel?: string
}

export function PostcardDownloadButton({
  photoPath,
  eyebrow,
  caption,
  createdAt,
  filenamePrefix,
  label = 'Descargar postal',
  ariaLabel,
}: Props) {
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDownload() {
    setDownloading(true)
    setError(null)
    try {
      await savePostcard({ photoPath, eyebrow, caption, createdAt, filenamePrefix })
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : 'No pudimos descargar la postal. Inténtalo de nuevo.')
    } finally {
      setDownloading(false)
    }
  }

  return (
    <>
      <button type="button" className="postcard-download" onClick={() => void handleDownload()} disabled={downloading} aria-label={ariaLabel}>
        <Download size={14} aria-hidden="true" /> {downloading ? 'Preparando descarga…' : label}
      </button>
      {error && <p className="postcard-error" role="alert">{error}</p>}
    </>
  )
}
