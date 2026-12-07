'use client'

import { FormEvent, useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, ExternalLink, Flower2, Gift, Heart, ImagePlus, Leaf, Mail, Moon, Plane, Snowflake, Sparkles, Sun, Upload, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { LoveDay } from '@/lib/love/calendar'
import { LoveAlbum } from '@/components/love-album'
import { DayTwoReflectionForm, parseDayTwoJournal, serializeDayTwoJournal } from '@/components/day-two-reflection'
import type { DayTwoJournal } from '@/components/day-two-reflection'
import { LoveMiniGames } from '@/components/love-mini-games'
import { SpotifySongPicker } from '@/components/spotify-song-picker'
import { encodeSpotifyChoice, getSpotifyChoice } from '@/lib/love/songs'
import type { LoveProgress } from '@/lib/love/types'
import { createClient } from '@/lib/supabase/client'

const specialPageUrl = 'https://readdy.cc/preview/79588a6b-88ca-4fb2-a2e1-683df1235ef4/16305915'
const specialPageDays = new Set([3, 24, 25, 31, 32])

type Props = {
  day: LoveDay
  spaceId: string
  userId: string
  progress?: LoveProgress
  demo?: boolean
  guestMode?: boolean
  publicMode?: boolean
  onClose: () => void
  onSave: (day: number, answer: string, photoPath?: string, photoUrl?: string) => Promise<void>
  onComplete: (day: number) => Promise<void>
}

const letterDesigns: Record<number, { theme: string; focus: string }> = {
  1: { theme: 'welcome', focus: 'un pedacito de mi cariño' },
  3: { theme: 'birthday', focus: 'mi celebración favorita' },
  4: { theme: 'reasons', focus: 'Me encanta' },
  7: { theme: 'travel', focus: 'disfrutar, descubrir y estar presente' },
  9: { theme: 'comfort', focus: 'Respira despacio' },
  12: { theme: 'admiration', focus: 'Admiro' },
  15: { theme: 'care', focus: 'Puedes descansar' },
  19: { theme: 'longing', focus: 'Extraño' },
  22: { theme: 'future', focus: 'construir algo' },
  24: { theme: 'holiday', focus: 'un abrazo' },
  31: { theme: 'gratitude', focus: 'Gracias' },
  32: { theme: 'next-chapter', focus: 'no al final' },
}

const letterMotifs: Record<string, LucideIcon> = {
  welcome: Heart,
  birthday: Sparkles,
  reasons: Heart,
  travel: Plane,
  comfort: Moon,
  admiration: Flower2,
  care: Heart,
  longing: Mail,
  future: Sparkles,
  holiday: Snowflake,
  gratitude: Sun,
  'next-chapter': Leaf,
}

function renderLetterParagraph(text: string, focus: string) {
  const parts = text.split(new RegExp(`(${focus.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')})`, 'gi'))
  return parts.map((part, index) => part.toLocaleLowerCase() === focus.toLocaleLowerCase()
    ? <strong key={`${index}-${part}`}>{part}</strong>
    : part)
}

export function DayExperience({ day, spaceId, userId, progress, demo = false, guestMode = false, publicMode = false, onClose, onSave, onComplete }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [answer, setAnswer] = useState(progress?.answer ?? '')
  const [selectedSongId, setSelectedSongId] = useState(() => getSpotifyChoice(progress?.answer, day.day)?.id ?? null)
  const [photoPath, setPhotoPath] = useState(progress?.photo_path ?? '')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [dayTwoJournal, setDayTwoJournal] = useState(() => parseDayTwoJournal(progress?.answer))
  const [dayTwoJournalSaved, setDayTwoJournalSaved] = useState(Boolean(progress?.answer))
  const [gameWon, setGameWon] = useState(Boolean(progress?.completed_at))
  const [giftRevealed, setGiftRevealed] = useState(false)
  const [randomizingGift, setRandomizingGift] = useState(false)
  const [gameCodeRevealed, setGameCodeRevealed] = useState(false)
  const [gameCodeCopied, setGameCodeCopied] = useState(false)
  const [saved, setSaved] = useState(Boolean(progress?.answer))

  useEffect(() => {
    if (!randomizingGift) return
    const timeout = window.setTimeout(() => setRandomizingGift(false), 2600)
    return () => window.clearTimeout(timeout)
  }, [randomizingGift])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => { if (dialog.open) dialog.close() }
  }, [])

  async function saveGameAnswer(value: string) {
    setBusy(true)
    setFeedback(null)
    try {
      await onSave(day.day, value)
      setAnswer(value)
      setSaved(true)
      setFeedback('Tu respuesta quedó guardada en vuestro espacio.')
      return true
    } catch {
      setFeedback('No pudimos guardar tu respuesta. Vuelve a intentarlo.')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function chooseSong(trackId: string) {
    setBusy(true)
    setFeedback(null)
    try {
      const choice = encodeSpotifyChoice(trackId)
      await onSave(day.day, choice)
      setAnswer(choice)
      setSelectedSongId(trackId)
      setSaved(true)
      setFeedback('Tu elección quedó guardada en vuestro espacio.')
    } catch {
      setFeedback('No pudimos guardar tu elección. Vuelve a probar en un momento.')
    } finally {
      setBusy(false)
    }
  }

  async function saveText(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    const answerToSave = day.day === 2 ? serializeDayTwoJournal(dayTwoJournal) : answer.trim()
    if (answerToSave.length > 2000) {
      setFeedback('Reduce un poco el texto para poder guardarlo en vuestro espacio.')
      return
    }
    setBusy(true)
    setFeedback(null)
    try {
      await onSave(day.day, answerToSave, photoPath || undefined)
      setAnswer(answerToSave)
      setSaved(true)
      if (day.day === 2) setDayTwoJournalSaved(true)
      setFeedback(day.day === 2 ? 'Tu diario quedó guardado en vuestro espacio.' : 'Tu recuerdo quedó guardado en vuestro espacio.')
    } catch {
      setFeedback('No pudimos guardar esto ahora. Vuelve a probar en un momento.')
    } finally {
      setBusy(false)
    }
  }

  function updateDayTwoJournal(value: DayTwoJournal) {
    setDayTwoJournal(value)
    setDayTwoJournalSaved(false)
    setSaved(false)
  }

  async function uploadPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setFeedback(null)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFeedback('Elige una foto JPG, PNG o WebP.')
      input.value = ''
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setFeedback('La foto debe pesar menos de 10 MB.')
      input.value = ''
      return
    }

    setBusy(true)
    if (demo) {
      const previewUrl = URL.createObjectURL(file)
      const path = `demo-${day.day}-${crypto.randomUUID()}`
      setPhotoPath(path)
      try {
        await onSave(day.day, answer.trim(), path, previewUrl)
        setSaved(true)
        setFeedback('Postal de prueba lista. En una cuenta real se guardará en el espacio privado.')
      } catch {
        URL.revokeObjectURL(previewUrl)
        setFeedback('No pudimos preparar la postal de prueba.')
      } finally {
        setBusy(false)
        input.value = ''
      }
      return
    }

    if (guestMode) {
      let uploadedPath: string | undefined
      const formData = new FormData()
      formData.set('file', file)
      formData.set('kind', 'day')
      formData.set('day', String(day.day))
      try {
        const response = await fetch('/api/guest/photos', { method: 'POST', body: formData })
        if (!response.ok) throw new Error('Could not upload photo')
        const result = await response.json() as { photoPath: string }
        uploadedPath = result.photoPath
        setPhotoPath(result.photoPath)
        await onSave(day.day, answer.trim(), result.photoPath)
        setSaved(true)
        setFeedback('Postal guardada. Solo pueden acceder quienes tengan el enlace privado.')
      } catch {
        if (uploadedPath) {
          await fetch('/api/guest/photos', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ photoPath: uploadedPath }),
          }).catch(() => undefined)
        }
        setFeedback('No pudimos guardar la postal. Comprueba tu conexión e inténtalo otra vez.')
      } finally {
        setBusy(false)
        input.value = ''
      }
      return
    }

    const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp'
    const path = `${spaceId}/${userId}/day-${day.day}-${crypto.randomUUID()}.${extension}`
    const supabase = createClient()
    const { error } = await supabase.storage.from('couple-moments').upload(path, file, { contentType: file.type, upsert: false })
    if (error) {
      setFeedback('No pudimos subir la foto. Comprueba tu conexión e inténtalo otra vez.')
      setBusy(false)
      return
    }
    setPhotoPath(path)
    try {
      await onSave(day.day, answer.trim(), path)
      setSaved(true)
      setFeedback('Postal guardada. Solo pueden verla las dos cuentas del espacio.')
    } catch {
      setFeedback('La foto subió, pero no se pudo enlazar a tu postal. Intenta guardarla otra vez.')
    } finally {
      setBusy(false)
      input.value = ''
    }
  }

  async function copyGameCode() {
    try {
      await navigator.clipboard.writeText('3WRFG-0NNP6-0AQ7T')
      setGameCodeCopied(true)
      window.setTimeout(() => setGameCodeCopied(false), 2200)
    } catch {
      setFeedback('No pudimos copiar el código. Puedes seleccionarlo y copiarlo manualmente.')
    }
  }

  async function complete() {
    setBusy(true)
    setFeedback(null)
    try {
      await onComplete(day.day)
      setFeedback('Misión cumplida. Has ganado un copo de nieve.')
    } catch {
      setFeedback('No pudimos guardar el progreso. Comprueba tu conexión y vuelve a probar.')
    } finally {
      setBusy(false)
    }
  }

  const isLetter = day.kind === 'letter' || day.kind === 'birthday'
  const alreadyComplete = Boolean(progress?.completed_at)
  const photoRequired = day.kind === 'photo'
  const isSpotifyChoice = day.day === 13 || day.day === 28
  const requiresGiftReveal = day.kind === 'birthday' || day.day === 25
  const hasThreeJoys = dayTwoJournal.joys.every((joy) => Boolean(joy.trim()))
  const canComplete = day.kind === 'game' ? isSpotifyChoice ? Boolean(selectedSongId) : gameWon : day.day === 2 ? gameWon && hasThreeJoys && dayTwoJournalSaved : photoRequired ? Boolean(photoPath) && (!requiresGiftReveal || giftRevealed) : day.day === 3 ? gameCodeRevealed : requiresGiftReveal ? giftRevealed : true
  const letterTheme = letterDesigns[day.day]?.theme ?? 'classic'
  const LetterMotif = letterMotifs[letterTheme] ?? Heart
  const dialogTheme = ({ 3: 'gold', 24: 'christmas', 25: 'gold', 31: 'midnight', 32: 'newyear' } as Record<number, string>)[day.day]
  const showSpecialPage = specialPageDays.has(day.day)

  return (
    <dialog ref={dialogRef} className={`day-dialog ${day.kind === 'birthday' ? 'day-dialog-birthday' : ''} ${dialogTheme ? `day-dialog-themed day-dialog-theme-${dialogTheme}` : ''}`} aria-labelledby="day-dialog-title" onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="day-dialog-inner">
        <button type="button" className="dialog-close" aria-label="Cerrar regalo" onClick={onClose}><X size={18} /></button>
        <div className={`day-detail-ribbon ${day.kind === 'birthday' ? 'ribbon-gold' : ''}`} aria-hidden="true"><span>Regalo {String(day.day).padStart(2, '0')}</span></div>
        <div className="day-detail-content">
          <p className="eyebrow">{day.date.toUpperCase()} · {day.label.toUpperCase()}</p>
          <h2 id="day-dialog-title">{day.title}</h2>
          <p className="day-detail-intro">{day.intro}</p>

          {showSpecialPage && (
            <a className="special-page-button no-print" href={specialPageUrl} target="_blank" rel="noopener noreferrer" aria-label="Abrir la página especial en una pestaña nueva">
              <span className="special-page-button-copy"><Sparkles size={18} aria-hidden="true" /><span><strong>Abrir la página especial</strong><small>Una sorpresa preparada para ti</small></span></span>
              <ExternalLink size={18} aria-hidden="true" />
            </a>
          )}

          {day.day === 3 && !giftRevealed && (
            <button type="button" className="gift-reveal-button" onClick={() => { setGiftRevealed(true); setRandomizingGift(true) }}><Gift size={18} aria-hidden="true" /> Abrir regalo y escoger un juego aleatorio <Sparkles size={16} aria-hidden="true" /></button>
          )}
          {day.day === 3 && giftRevealed && (
            <section className="game-gift-reveal" aria-live="polite" aria-label="Sorpresa de cumpleaños">
              {randomizingGift ? (
                <p className="game-gift-status"><Sparkles size={15} aria-hidden="true" /> Abriendo regalo… buscando tu juego aleatorio…</p>
              ) : (
                <>
                  <img className="game-gift-art" src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image.png-M330gKFT7PPv3ASOhLvX9OfFuRFVMn.webp" alt="Kratos y Atreus navegan por un fiordo bajo el título God of War" />
                  <div className="game-gift-copy">
                    <p className="game-gift-status">¡Felicidades! El juego aleatorio que te tocó es…</p>
                    <h3>God of War</h3>
                    <p>Has obtenido un código para God of War en PC · Steam.</p>
                    {!gameCodeRevealed ? (
                      <button type="button" className="game-code-button" onClick={() => setGameCodeRevealed(true)}><Gift size={15} aria-hidden="true" /> Desvelar código</button>
                    ) : (
                      <div className="game-code-value"><code>3WRFG-0NNP6-0AQ7T</code><button type="button" onClick={() => void copyGameCode()} aria-label="Copiar código de God of War">{gameCodeCopied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{gameCodeCopied ? 'Copiado' : 'Copiar código'}</button></div>
                    )}
                  </div>
                </>
              )}
            </section>
          )}
          {requiresGiftReveal && day.day !== 3 && !giftRevealed && (
            <button type="button" className="gift-reveal-button" onClick={() => setGiftRevealed(true)}><Gift size={18} aria-hidden="true" /> {day.day === 25 ? 'Abrir tu regalo de Navidad' : 'Abrir tu sorpresa dorada'} <Sparkles size={16} aria-hidden="true" /></button>
          )}
          {requiresGiftReveal && day.day !== 3 && giftRevealed && day.reveal && <div className="gift-reveal-note"><Sparkles size={19} aria-hidden="true" /><p>{day.reveal}</p></div>}

          {day.kind === 'album' && <LoveAlbum />}

          {isLetter && (
            <>
              <article className={`printable-letter letter-theme-${letterTheme} ${day.kind === 'birthday' ? 'print-birthday' : ''}`}>
                <div className="letter-art" aria-hidden="true">
                  <span className="letter-art-watermark"><LetterMotif strokeWidth={1} /></span>
                  <span className="letter-art-mark"><LetterMotif strokeWidth={1.8} /></span>
                  <span className="letter-art-detail"><Sparkles strokeWidth={1.6} /></span>
                  <span className="letter-art-heart"><Heart fill="currentColor" strokeWidth={1.2} /></span>
                </div>
                <header className="letter-print-header">
                  <p>{day.date} · {day.label}</p>
                  <h3>{day.title}</h3>
                  <span aria-hidden="true"><LetterMotif strokeWidth={1.5} /></span>
                </header>
                <div className="letter-ornament" aria-hidden="true"><LetterMotif strokeWidth={1.5} /></div>
                {day.dedication && <p className="letter-dedication">{day.dedication}</p>}
                {day.letter?.map((paragraph, index) => <p key={index}>{renderLetterParagraph(paragraph, letterDesigns[day.day]?.focus ?? '')}</p>)}
                <footer className="letter-signoff">
                  <span className="letter-signoff-line">Con todo mi amor,</span>
                  <img className="letter-signature" src="/firma.png" alt="Firma de Mauro Andres Morales" />
                  <strong className="letter-signer-name">Mauro Andres Morales</strong>
                  <span className="letter-signer-role">el novio enamorado</span>
                </footer>
              </article>
              <button type="button" className="secondary-button no-print" onClick={() => window.print()}><Download size={16} aria-hidden="true" /> Guardar esta carta como PDF</button>
              <p className="print-hint no-print">La carta se ajusta a una hoja A4. En la impresión, elige “Guardar como PDF”.</p>
            </>
          )}

          {day.kind === 'activity' && (publicMode ? (
            <div className="activity-response">
              <p>{day.prompt}</p>
              <p className="activity-answer">{progress?.answer || 'Todavía no hay una respuesta compartida.'}</p>
            </div>
          ) : day.day === 2 ? (
            <DayTwoReflectionForm value={dayTwoJournal} saved={dayTwoJournalSaved} busy={busy} onChange={updateDayTwoJournal} onSave={saveText} />
          ) : (
            <form className="activity-response" onSubmit={saveText}>
              <label htmlFor="day-answer">{day.prompt}</label>
              <textarea id="day-answer" value={answer} onChange={(event) => { setAnswer(event.target.value); setSaved(false) }} maxLength={2000} rows={5} placeholder="Escribe aquí, solo para ustedes…" />
              <div className="response-meta"><span>{answer.length}/2000</span><button type="submit" className="secondary-button" disabled={busy}>{busy ? 'Guardando…' : saved ? 'Guardar cambios' : 'Guardar respuesta'}</button></div>
            </form>
          ))}

          {day.kind === 'photo' && (
            <div className="photo-activity">
              <p className="photo-prompt">{day.prompt}</p>
              {progress?.photo_url ? <img className="uploaded-memory" src={progress.photo_url} alt={`Postal compartida del día ${day.day}`} /> : <div className="photo-placeholder"><ImagePlus size={28} aria-hidden="true" /><span>{publicMode ? 'Todavía no hay postal compartida' : 'Tu postal aparecerá aquí'}</span></div>}
              {publicMode ? (
                progress?.answer && <p className="photo-prompt">{progress.answer}</p>
              ) : (
                <>
                  <label className="upload-button">
                    <Upload size={16} aria-hidden="true" /> {busy ? 'Subiendo…' : photoPath ? 'Elegir otra foto' : 'Elegir una foto'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadPhoto} disabled={busy} />
                  </label>
                  <p className="upload-hint">JPG, PNG o WebP · hasta 10 MB · visible solo para ustedes</p>
                  {day.prompt && <form className="activity-response photo-caption" onSubmit={saveText}><label htmlFor="photo-note">Una nota para acompañar la foto (opcional)</label><textarea id="photo-note" value={answer} onChange={(event) => { setAnswer(event.target.value); setSaved(false) }} maxLength={2000} rows={3} placeholder="¿Qué te gustaría recordar de este lugar?" /><div className="response-meta"><span>{answer.length}/2000</span><button type="submit" className="secondary-button" disabled={busy}>{busy ? 'Guardando…' : 'Guardar nota'}</button></div></form>}
                </>
              )}
            </div>
          )}

          {isSpotifyChoice && (
            <SpotifySongPicker day={day.day} selectedTrackId={selectedSongId} disabled={busy} readOnly={publicMode} onChoose={chooseSong} />
          )}

          {!publicMode && (day.kind === 'game' || day.day === 2) && !isSpotifyChoice && (
            <LoveMiniGames day={day.day} initiallyComplete={alreadyComplete} onWin={() => setGameWon(true)} onAnswer={saveGameAnswer} />
          )}

          {feedback && <p className={`form-feedback ${feedback.startsWith('Misión') || feedback.startsWith('Postal') || feedback.startsWith('Tu recuerdo') || feedback.startsWith('Tu diario') || feedback.startsWith('Tu elección') ? 'form-success' : 'form-error'}`} role="status">{feedback}</p>}
          {publicMode ? (
            alreadyComplete && <div className="day-actions no-print"><div className="completed-pill"><Check size={15} aria-hidden="true" /> Regalo guardado en tus recuerdos</div></div>
          ) : (
            <div className="day-actions no-print">
              {alreadyComplete ? <div className="completed-pill"><Check size={15} aria-hidden="true" /> Regalo guardado en tus recuerdos</div> : <button type="button" className="primary-button" onClick={complete} disabled={busy || !canComplete}>{busy ? 'Guardando…' : day.kind === 'letter' || day.kind === 'birthday' ? 'Guardar en mis recuerdos' : 'Marcar misión como cumplida'}<Sparkles size={16} aria-hidden="true" /></button>}
              {day.kind === 'game' && (isSpotifyChoice ? !selectedSongId : !gameWon) && <span className="action-hint">{isSpotifyChoice ? 'Elige una canción para guardar este regalo.' : 'Supera el minijuego para desbloquear tu copo.'}</span>}
              {day.day === 2 && !alreadyComplete && !canComplete && <span className="action-hint">Guarda tus tres alegrías y supera el juego para recibir tu copo.</span>}
              {photoRequired && !photoPath && <span className="action-hint">Sube una foto para guardar esta postal.</span>}
              {requiresGiftReveal && !giftRevealed && <span className="action-hint">{day.day === 25 ? 'Abre primero tu regalo de Navidad.' : 'Abre primero tu sorpresa dorada.'}</span>}
              {day.day === 3 && giftRevealed && !gameCodeRevealed && <span className="action-hint">Desvela el código para guardar este regalo en tus recuerdos.</span>}
            </div>
          )}
        </div>
      </div>
    </dialog>
  )
}
