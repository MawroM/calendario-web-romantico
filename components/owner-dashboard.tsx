'use client'

import { useState } from 'react'
import { Check, Heart, MessageCircle, Sparkles, Trash2 } from 'lucide-react'
import { loveDays } from '@/lib/love/calendar'
import type { LoveProgress, LoveTravelPostcard } from '@/lib/love/types'

type Props = {
  responses: LoveProgress[]
  travelPostcards: LoveTravelPostcard[]
  loading: boolean
  ownerName: string
  ownerId: string
  onDelete: (kind: 'travel' | 'activity', item: LoveTravelPostcard | LoveProgress) => Promise<void>
}

export function OwnerDashboard({ responses, travelPostcards, loading, ownerName, ownerId, onDelete }: Props) {
  const contributionCount = responses.length + travelPostcards.length
  const [deletingKey, setDeletingKey] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function deletePostcard(kind: 'travel' | 'activity', item: LoveTravelPostcard | LoveProgress, key: string) {
    const confirmed = window.confirm(kind === 'activity'
      ? '¿Eliminar esta postal? También se eliminará la respuesta o comentario guardado en esa actividad.'
      : '¿Eliminar esta postal y su comentario?')
    if (!confirmed || deletingKey) return
    setDeletingKey(key)
    setError('')
    try {
      await onDelete(kind, item)
    } catch {
      setError('No se pudo eliminar. El recuerdo sigue guardado; inténtalo de nuevo.')
    } finally {
      setDeletingKey(null)
    }
  }

  return (
    <section className="owner-dashboard" aria-labelledby="owner-dashboard-title">
      <div className="owner-dashboard-heading">
        <div>
          <p className="eyebrow">PANEL PRIVADO · SOLO PARA TI</p>
          <h1 id="owner-dashboard-title">Vuestros <em>recuerdos</em></h1>
          <p>Postales, fotos y comentarios compartidos por ambos. Desde aquí puedes eliminar un recuerdo.</p>
        </div>
        <div className="owner-dashboard-count"><MessageCircle size={17} aria-hidden="true" /><strong>{contributionCount}</strong><span>{contributionCount === 1 ? 'recuerdo' : 'recuerdos'}</span></div>
      </div>

      <aside className="owner-privacy-note"><Heart size={16} aria-hidden="true" /><p>Las respuestas y fotos se comparten entre los dos. Las postales conservan sus comentarios; al eliminar una foto de actividad también se elimina su respuesta asociada.</p></aside>
      {error && <p className="owner-delete-error" role="alert">{error}</p>}

      {loading ? <div className="loading-inline"><span className="loading-dot" /> Cargando vuestros recuerdos…</div> : contributionCount === 0 ? (
        <div className="owner-dashboard-empty"><Sparkles size={22} aria-hidden="true" /><h2>Este espacio empieza cuando queráis</h2><p>Cuando cualquiera de los dos guarde una respuesta o una postal, aparecerá aquí.</p></div>
      ) : (
        <div className="owner-response-list">
          {responses.map((item) => {
            const day = loveDays.find((entry) => entry.day === item.day_index)
            const key = `activity-${item.user_id}-${item.day_index}`
            return (
              <article className="owner-response-card" key={key}>
                <div className="owner-response-meta"><span>DÍA {String(item.day_index).padStart(2, '0')} · {day?.date ?? ''} · {item.user_id === ownerId ? 'TÚ' : 'ELLA'}</span><span className={item.owner_seen_at ? 'owner-seen-badge' : 'owner-unseen-badge'}>{item.owner_seen_at ? <><Check size={12} aria-hidden="true" /> Ya lo vi</> : 'Por revisar'}</span></div>
                <h2>{day?.title ?? 'Un recuerdo del calendario'}</h2>
                {item.photo_url && <img className="owner-response-image" src={item.photo_url} alt={`Foto compartida en el día ${item.day_index}`} loading="lazy" />}
                {item.answer && <p className="owner-response-text">{item.answer}</p>}
                {item.photo_path && <button className="owner-delete-button" type="button" onClick={() => void deletePostcard('activity', item, key)} disabled={deletingKey !== null} aria-label={`Eliminar postal del día ${item.day_index}`}><Trash2 size={14} aria-hidden="true" />{deletingKey === key ? 'Eliminando…' : 'Eliminar postal'}</button>}
              </article>
            )
          })}
          {travelPostcards.map((item) => {
            const key = `postcard-${item.id}`
            return (
              <article className="owner-response-card" key={key}>
                <div className="owner-response-meta"><span>POSTAL DEL VIAJE · {new Date(item.created_at).toLocaleDateString('es-ES')} · {item.user_id === ownerId ? 'TÚ' : 'ELLA'}</span><span className={item.owner_seen_at ? 'owner-seen-badge' : 'owner-unseen-badge'}>{item.owner_seen_at ? <><Check size={12} aria-hidden="true" /> Ya lo vi</> : 'Por revisar'}</span></div>
                <h2>Un momento desde España</h2>
                {item.photo_url && <img className="owner-response-image" src={item.photo_url} alt="Postal del viaje compartida" loading="lazy" />}
                {item.caption && <p className="owner-response-text">{item.caption}</p>}
                <button className="owner-delete-button" type="button" onClick={() => void deletePostcard('travel', item, key)} disabled={deletingKey !== null} aria-label="Eliminar postal del viaje"><Trash2 size={14} aria-hidden="true" />{deletingKey === key ? 'Eliminando…' : 'Eliminar postal'}</button>
              </article>
            )
          })}
        </div>
      )}
      <p className="owner-dashboard-signoff">{ownerName ? `Un pequeño rincón de ${ownerName} y de ustedes dos.` : 'Un pequeño rincón solo de ustedes dos.'}</p>
    </section>
  )
}
