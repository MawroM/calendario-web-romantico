'use client'

import { useState } from 'react'
import { Check, Download, Heart, MessageCircle, Sparkles, Trash2, X } from 'lucide-react'
import { loveDays } from '@/lib/love/calendar'
import { getSpotifyChoice, getSpotifyEmbedUrl, getSpotifyTrackUrl } from '@/lib/love/songs'
import { savePostcard } from '@/lib/love/postcard-download'
import type { LoveProgress, LoveTravelPostcard } from '@/lib/love/types'

type Props = {
  responses: LoveProgress[]
  travelPostcards: LoveTravelPostcard[]
  loading: boolean
  ownerName: string
  onDeletePostcard: (id: string) => Promise<void>
}

export function OwnerDashboard({ responses, travelPostcards, loading, ownerName, onDeletePostcard }: Props) {
  const contributionCount = responses.length + travelPostcards.length
  return (
    <section className="owner-dashboard" aria-labelledby="owner-dashboard-title">
      <div className="owner-dashboard-heading">
        <div>
          <p className="eyebrow">PANEL PRIVADO · SOLO PARA TI</p>
          <h1 id="owner-dashboard-title">Lo que ella <em>comparte</em></h1>
          <p>Sus respuestas, fotos y postales de viaje, reunidas en un mismo lugar.</p>
        </div>
        <div className="owner-dashboard-count"><MessageCircle size={17} aria-hidden="true" /><strong>{contributionCount}</strong><span>{contributionCount === 1 ? 'recuerdo' : 'recuerdos'}</span></div>
      </div>

      <aside className="owner-privacy-note"><Heart size={16} aria-hidden="true" /><p>Las respuestas y fotos se comparten entre los dos. Al revisar el panel, cada recuerdo queda marcado como visto para que ella lo sepa.</p></aside>

      {loading ? <div className="loading-inline"><span className="loading-dot" /> Cargando sus recuerdos…</div> : contributionCount === 0 ? (
        <div className="owner-dashboard-empty"><Sparkles size={22} aria-hidden="true" /><h2>Este espacio empieza cuando ella quiera</h2><p>Cuando guarde una respuesta o una postal, aparecerá aquí. Sin prisa y a su manera.</p></div>
      ) : (
        <div className="owner-response-list">
          {responses.map((item) => {
            const day = loveDays.find((entry) => entry.day === item.day_index)
            const selectedSong = getSpotifyChoice(item.answer, item.day_index)
            return (
              <article className="owner-response-card" key={`day-${item.day_index}`}>
                <div className="owner-response-meta"><span>DÍA {String(item.day_index).padStart(2, '0')} · {day?.date ?? ''}</span><span className={item.owner_seen_at ? 'owner-seen-badge' : 'owner-unseen-badge'}>{item.owner_seen_at ? <><Check size={12} aria-hidden="true" /> Ya lo vi</> : 'Por revisar'}</span></div>
                <h2>{day?.title ?? 'Un recuerdo del calendario'}</h2>
                {item.photo_url && <img className="owner-response-image" src={item.photo_url} alt={`Foto compartida en el día ${item.day_index}`} loading="lazy" />}
                {selectedSong ? (
                  <div className="owner-song-choice">
                    <p>Eligió <strong>{selectedSong.label}</strong> de la playlist LOVE.</p>
                    <iframe className="spotify-song-embed" src={getSpotifyEmbedUrl(selectedSong.id)} title={`Preview de Spotify de ${selectedSong.label}`} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
                    <a className="spotify-song-link" href={getSpotifyTrackUrl(selectedSong.id)} target="_blank" rel="noopener noreferrer">Abrir en Spotify</a>
                  </div>
                ) : item.answer && <p className="owner-response-text">{item.answer}</p>}
              </article>
            )
          })}
          {travelPostcards.map((item) => (
            <article className="owner-response-card" key={`postcard-${item.id}`}>
              <div className="owner-response-meta"><span>POSTAL DEL VIAJE · {new Date(item.created_at).toLocaleDateString('es-ES')}</span><span className={item.owner_seen_at ? 'owner-seen-badge' : 'owner-unseen-badge'}>{item.owner_seen_at ? <><Check size={12} aria-hidden="true" /> Ya lo vi</> : 'Por revisar'}</span></div>
              <h2>Un momento desde España</h2>
              {item.photo_url && <img className="owner-response-image" src={item.photo_url} alt="Postal del viaje compartida" loading="lazy" />}
              {item.caption && <p className="owner-response-text">{item.caption}</p>}
              <PostcardActions postcardId={item.id} photoPath={item.photo_path} caption={item.caption} createdAt={item.created_at} onDeletePostcard={onDeletePostcard} />
            </article>
          ))}
        </div>
      )}
      <p className="owner-dashboard-signoff">{ownerName ? `Un pequeño rincón de ${ownerName} y de ustedes dos.` : 'Un pequeño rincón solo de ustedes dos.'}</p>
    </section>
  )
}

export function PostcardActions({ postcardId, photoPath, caption, createdAt, onDeletePostcard }: { postcardId: string; photoPath: string; caption: string | null; createdAt: string; onDeletePostcard: (id: string) => Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function downloadPostcard() {
    setDownloading(true)
    setError(null)
    try {
      await savePostcard({
        photoPath,
        eyebrow: 'Un recuerdo de España',
        caption: caption?.trim() || 'Un recuerdo de España',
        createdAt,
        filenamePrefix: 'postal',
      })
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : 'No pudimos descargar la postal. Inténtalo de nuevo.')
    } finally {
      setDownloading(false)
    }
  }

  async function deletePostcard() {
    setDeleting(true)
    setError(null)
    try {
      await onDeletePostcard(postcardId)
      setConfirming(false)
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'No pudimos borrar la postal. Inténtalo de nuevo.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="postcard-actions">
      <button type="button" className="postcard-download" onClick={() => void downloadPostcard()} disabled={downloading}><Download size={14} aria-hidden="true" /> {downloading ? 'Preparando descarga…' : 'Descargar postal y comentario'}</button>
      {confirming ? (
        <div className="postcard-confirm" role="group" aria-label="Confirmar borrado de postal">
          <span>¿Borrar esta postal definitivamente?</span>
          <button type="button" className="postcard-cancel" onClick={() => setConfirming(false)} disabled={deleting}><X size={13} aria-hidden="true" /> Cancelar</button>
          <button type="button" className="postcard-delete" onClick={() => void deletePostcard()} disabled={deleting}><Trash2 size={13} aria-hidden="true" /> {deleting ? 'Borrando…' : 'Sí, borrar'}</button>
        </div>
      ) : (
        <button type="button" className="postcard-delete" onClick={() => { setError(null); setConfirming(true) }}><Trash2 size={13} aria-hidden="true" /> Borrar postal</button>
      )}
      {error && <p className="postcard-error" role="alert">{error}</p>}
    </div>
  )
}
