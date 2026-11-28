'use client'

import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { ImagePlus, Upload } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type Props = {
  spaceId: string
  userId: string
  demo: boolean
  guestMode?: boolean
  publicMode?: boolean
  onSave: (photoPath: string, caption: string, demoPhotoUrl?: string) => Promise<void>
}

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('No se pudo leer la foto'))
    reader.onerror = () => reject(new Error('No se pudo leer la foto'))
    reader.readAsDataURL(file)
  })
}

export function TravelPostcardUploader({ spaceId, userId, demo, guestMode = false, publicMode = false, onSave }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.currentTarget.files?.[0]
    if (!selected) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) {
      setMessage('Elige una foto JPG, PNG o WebP.')
      event.currentTarget.value = ''
      return
    }
    if (selected.size > 10 * 1024 * 1024) {
      setMessage('La foto debe pesar menos de 10 MB.')
      event.currentTarget.value = ''
      return
    }
    setMessage(null)
    setFile(selected)
  }

  async function savePostcard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file || busy) return
    setBusy(true)
    setMessage(null)
    const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp'
    if (publicMode) {
      const formData = new FormData()
      formData.set('file', file)
      formData.set('caption', caption.trim())
      try {
        const response = await fetch('/api/public-calendar/postcards', { method: 'POST', body: formData })
        const result = await response.json().catch(() => null) as { error?: string; photoPath?: string } | null
        if (!response.ok || !result?.photoPath) throw new Error(result?.error ?? 'No pudimos publicar la postal. Inténtalo otra vez.')
        await onSave(result.photoPath, caption.trim())
        setFile(null)
        setCaption('')
        if (inputRef.current) inputRef.current.value = ''
        setMessage('Postal publicada. Ya está visible en el calendario público.')
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'No pudimos publicar la postal. Inténtalo otra vez.')
      } finally {
        setBusy(false)
      }
      return
    }
    if (guestMode) {
      let uploadedPath: string | undefined
      const formData = new FormData()
      formData.set('file', file)
      formData.set('kind', 'travel')
      try {
        const response = await fetch('/api/guest/photos', { method: 'POST', body: formData })
        if (!response.ok) throw new Error('Could not upload postcard')
        const result = await response.json() as { photoPath: string }
        uploadedPath = result.photoPath
        await onSave(result.photoPath, caption.trim())
        setFile(null)
        setCaption('')
        if (inputRef.current) inputRef.current.value = ''
        setMessage('Postal del viaje guardada para ustedes dos.')
      } catch {
        if (uploadedPath) {
          await fetch('/api/guest/photos', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ photoPath: uploadedPath }),
          }).catch(() => undefined)
        }
        setMessage('No pudimos guardar la postal. Revisa tu conexión e inténtalo otra vez.')
      } finally {
        setBusy(false)
      }
      return
    }

    const photoPath = `${spaceId}/${userId}/travel-${crypto.randomUUID()}.${extension}`
    const supabase = createClient()
    let uploaded = false

    try {
      let demoPhotoUrl: string | undefined
      if (demo) {
        demoPhotoUrl = await readAsDataUrl(file)
      } else {
        const { error } = await supabase.storage.from('couple-moments').upload(photoPath, file, { contentType: file.type, upsert: false })
        if (error) throw error
        uploaded = true
      }
      await onSave(photoPath, caption.trim(), demoPhotoUrl)
      setFile(null)
      setCaption('')
      if (inputRef.current) inputRef.current.value = ''
      setMessage(demo ? 'Postal añadida a esta vista de prueba.' : 'Postal del viaje guardada para ustedes dos.')
    } catch {
      if (uploaded && !demo) await supabase.storage.from('couple-moments').remove([photoPath])
      setMessage('No pudimos guardar la postal. Revisa tu conexión e inténtalo otra vez.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="travel-postcard-form" onSubmit={savePostcard}>
      <div className="travel-postcard-form-heading">
        <span className="travel-postcard-icon"><ImagePlus size={19} aria-hidden="true" /></span>
        <div>
          <h3>Una postal de su viaje</h3>
          <p>{publicMode ? 'Comparte una postal que aparecerá al instante para quienes visiten el calendario.' : 'Guarda una foto de España para volver a este momento juntos.'}</p>
        </div>
      </div>
      <div className="travel-postcard-form-fields">
        <label className={`travel-photo-picker ${file ? 'travel-photo-picker-selected' : ''}`}>
          {previewUrl ? <img src={previewUrl} alt="Vista previa de la foto elegida" /> : <ImagePlus size={22} aria-hidden="true" />}
          <span className="travel-photo-picker-copy"><strong>{file ? file.name : 'Elegir una foto del viaje'}</strong><small>JPG, PNG o WebP · hasta 10 MB</small></span>
          <span className="travel-photo-picker-action">Buscar</span>
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} disabled={busy} aria-label="Elegir foto del viaje" />
        </label>
        <label className="travel-caption-field" htmlFor="travel-postcard-caption">
          <span>Una nota para acompañarla <small>(opcional)</small></span>
          <textarea id="travel-postcard-caption" value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={500} rows={2} placeholder="¿Qué quieres contarle de este momento?" disabled={busy} />
          <small className="travel-caption-count">{caption.length}/500</small>
        </label>
        <button className="travel-postcard-submit" type="submit" disabled={!file || busy}><Upload size={15} aria-hidden="true" />{busy ? 'Guardando…' : 'Guardar postal'}</button>
      </div>
      {message && <p className="travel-postcard-message" role="status" aria-live="polite">{message}</p>}
      {demo && <p className="travel-postcard-demo-note">En la vista de prueba se mantiene solo mientras la sesión siga abierta.</p>}
    </form>
  )
}
