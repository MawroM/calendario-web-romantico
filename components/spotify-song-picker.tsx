'use client'

import { Check, Music2 } from 'lucide-react'
import { getSpotifyEmbedUrl, getSpotifySongs, getSpotifyTrackUrl } from '@/lib/love/songs'

type Props = {
  day: number
  selectedTrackId: string | null
  disabled?: boolean
  readOnly?: boolean
  onChoose: (trackId: string) => Promise<void>
}

export function SpotifySongPicker({ day, selectedTrackId, disabled = false, readOnly = false, onChoose }: Props) {
  const songs = getSpotifySongs(day)

  return (
    <section className="spotify-choice" aria-labelledby={`spotify-choice-title-${day}`}>
      <div className="spotify-choice-heading">
        <span className="spotify-choice-icon" aria-hidden="true"><Music2 size={17} /></span>
        <div>
          <h3 id={`spotify-choice-title-${day}`}>Escucha y elige tu canción</h3>
          <p>Las tres opciones vienen de la playlist LOVE. Puedes cambiar tu elección cuando quieras.</p>
        </div>
      </div>
      <div className="spotify-song-grid">
        {songs.map((song) => {
          const selected = song.id === selectedTrackId
          return (
            <article className={`spotify-song-card${selected ? ' spotify-song-card-selected' : ''}`} key={song.id}>
              <div className="spotify-song-card-heading">
                <span>{song.label}</span>
                {selected && <span className="spotify-song-selected-label"><Check size={12} aria-hidden="true" /> Elegida</span>}
              </div>
              <iframe
                className="spotify-song-embed"
                src={getSpotifyEmbedUrl(song.id)}
                title={`Preview de Spotify: ${song.label}`}
                loading="lazy"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
              />
              <a className="spotify-song-link" href={getSpotifyTrackUrl(song.id)} target="_blank" rel="noopener noreferrer">
                Abrir en Spotify
              </a>
              {!readOnly && (
                <button
                  type="button"
                  className="spotify-song-select"
                  aria-pressed={selected}
                  disabled={disabled || selected}
                  onClick={() => void onChoose(song.id)}
                >
                  {selected ? <><Check size={14} aria-hidden="true" /> Seleccionada</> : 'Elegir esta canción'}
                </button>
              )}
            </article>
          )
        })}
      </div>
      {readOnly && !selectedTrackId && <p className="spotify-choice-readonly">Abre el calendario privado para guardar una elección.</p>}
      {selectedTrackId && <p className="spotify-choice-confirmation" role="status">Tu elección quedó guardada y aparecerá en el panel privado.</p>}
    </section>
  )
}
