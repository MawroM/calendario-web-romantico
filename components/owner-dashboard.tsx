'use client'

import { Check, Heart, MessageCircle, Sparkles } from 'lucide-react'
import { loveDays } from '@/lib/love/calendar'
import type { LoveProgress, LoveTravelPostcard } from '@/lib/love/types'

type Props = {
  responses: LoveProgress[]
  travelPostcards: LoveTravelPostcard[]
  loading: boolean
  ownerName: string
}

export function OwnerDashboard({ responses, travelPostcards, loading, ownerName }: Props) {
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
            return (
              <article className="owner-response-card" key={`day-${item.day_index}`}>
                <div className="owner-response-meta"><span>DÍA {String(item.day_index).padStart(2, '0')} · {day?.date ?? ''}</span><span className={item.owner_seen_at ? 'owner-seen-badge' : 'owner-unseen-badge'}>{item.owner_seen_at ? <><Check size={12} aria-hidden="true" /> Ya lo vi</> : 'Por revisar'}</span></div>
                <h2>{day?.title ?? 'Un recuerdo del calendario'}</h2>
                {item.photo_url && <img className="owner-response-image" src={item.photo_url} alt={`Foto compartida en el día ${item.day_index}`} loading="lazy" />}
                {item.answer && <p className="owner-response-text">{item.answer}</p>}
              </article>
            )
          })}
          {travelPostcards.map((item) => (
            <article className="owner-response-card" key={`postcard-${item.id}`}>
              <div className="owner-response-meta"><span>POSTAL DEL VIAJE · {new Date(item.created_at).toLocaleDateString('es-ES')}</span><span className={item.owner_seen_at ? 'owner-seen-badge' : 'owner-unseen-badge'}>{item.owner_seen_at ? <><Check size={12} aria-hidden="true" /> Ya lo vi</> : 'Por revisar'}</span></div>
              <h2>Un momento desde España</h2>
              {item.photo_url && <img className="owner-response-image" src={item.photo_url} alt="Postal del viaje compartida" loading="lazy" />}
              {item.caption && <p className="owner-response-text">{item.caption}</p>}
            </article>
          ))}
        </div>
      )}
      <p className="owner-dashboard-signoff">{ownerName ? `Un pequeño rincón de ${ownerName} y de ustedes dos.` : 'Un pequeño rincón solo de ustedes dos.'}</p>
    </section>
  )
}
