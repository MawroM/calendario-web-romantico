'use client'

import type { FormEvent } from 'react'
import { ArrowRight, Heart, Sparkles } from 'lucide-react'

export type DayTwoJournal = {
  joys: [string, string, string]
  day: string
  favorite: string
  phrase: string
}

type Props = {
  value: DayTwoJournal
  saved: boolean
  busy: boolean
  onChange: (value: DayTwoJournal) => void
  onSave: (event: FormEvent<HTMLFormElement>) => void
}

const headings = {
  joys: 'Pequeñas cosas que me hicieron bien:',
  day: 'Así pasó mi día:',
  favorite: 'Lo que más me gustó:',
  phrase: 'Una frase para guardar:'
} as const

export function emptyDayTwoJournal(): DayTwoJournal {
  return { joys: ['', '', ''], day: '', favorite: '', phrase: '' }
}

export function parseDayTwoJournal(answer: string | null | undefined): DayTwoJournal {
  const journal = emptyDayTwoJournal()
  const text = answer?.trim()
  if (!text) return journal

  const hasJournalFormat = Object.values(headings).some((heading) => text.includes(`${heading}\n`))
  if (!hasJournalFormat) {
    journal.joys[0] = text
    return journal
  }

  const readSection = (heading: string) => {
    const marker = `${heading}\n`
    const start = text.indexOf(marker)
    if (start < 0) return ''
    const contentStart = start + marker.length
    const nextHeading = Object.values(headings)
      .map((next) => text.indexOf(`\n\n${next}\n`, contentStart))
      .filter((index) => index >= 0)
      .sort((left, right) => left - right)[0]
    return text.slice(contentStart, nextHeading ?? text.length).trim()
  }

  const joys = readSection(headings.joys)
    .split('\n')
    .map((line) => line.replace(/^\d+\.\s*/, '').trim())
    .filter(Boolean)
  journal.joys = [joys[0] ?? '', joys[1] ?? '', joys[2] ?? '']
  journal.day = readSection(headings.day)
  journal.favorite = readSection(headings.favorite)
  journal.phrase = readSection(headings.phrase)
  return journal
}

export function serializeDayTwoJournal(value: DayTwoJournal) {
  const sections: string[] = []
  const joys = value.joys
    .map((joy, index) => ({ joy: joy.trim(), index }))
    .filter(({ joy }) => Boolean(joy))
  if (joys.length) sections.push(`${headings.joys}\n${joys.map(({ joy, index }) => `${index + 1}. ${joy}`).join('\n')}`)
  if (value.day.trim()) sections.push(`${headings.day}\n${value.day.trim()}`)
  if (value.favorite.trim()) sections.push(`${headings.favorite}\n${value.favorite.trim()}`)
  if (value.phrase.trim()) sections.push(`${headings.phrase}\n${value.phrase.trim()}`)
  return sections.join('\n\n')
}

export function DayTwoReflectionForm({ value, saved, busy, onChange, onSave }: Props) {
  const serializedLength = serializeDayTwoJournal(value).length
  const hasAnyAnswer = Boolean(value.joys.some((joy) => joy.trim()) || value.day.trim() || value.favorite.trim() || value.phrase.trim())

  function updateJoy(index: number, joy: string) {
    const nextJoys = [...value.joys] as DayTwoJournal['joys']
    nextJoys[index] = joy
    onChange({ ...value, joys: nextJoys })
  }

  function addSuggestion(suggestion: string) {
    const nextIndex = value.joys.findIndex((joy) => !joy.trim())
    if (nextIndex < 0) return
    updateJoy(nextIndex, suggestion)
  }

  return (
    <form className="day-two-journal" onSubmit={onSave}>
      <div className="journal-heading">
        <span className="journal-icon" aria-hidden="true"><Heart size={17} fill="currentColor" /></span>
        <div>
          <h3>Tu pequeño diario de hoy</h3>
          <p>Sin respuestas perfectas. Guarda solo lo que te apetezca compartir.</p>
        </div>
      </div>

      <fieldset className="joy-fieldset">
        <legend>Escribe tres cosas pequeñitas que te hayan hecho bien últimamente</legend>
        <p className="journal-help">Pueden ser tan sencillas como una canción, un café rico o un mensaje bonito.</p>
        <div className="joy-slots">
          {value.joys.map((joy, index) => (
            <label className="joy-slot" key={index} htmlFor={`day-two-joy-${index + 1}`}>
              <span className="joy-slot-number">0{index + 1}</span>
              <input
                id={`day-two-joy-${index + 1}`}
                value={joy}
                maxLength={180}
                onChange={(event) => updateJoy(index, event.target.value)}
                placeholder={['Una canción que te acompañó…', 'Un sabor o una pausa rica…', 'Un detalle que te sacó una sonrisa…'][index]}
              />
            </label>
          ))}
        </div>
        <div className="journal-suggestions" aria-label="Ideas para empezar">
          <span>Ideas rápidas</span>
          {['Una canción', 'Algo rico', 'Un mensaje', 'Un paseo'].map((suggestion) => (
            <button key={suggestion} type="button" onClick={() => addSuggestion(suggestion)} disabled={value.joys.every((joy) => joy.trim())}>
              {suggestion}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="journal-story-grid">
        <label className="journal-field" htmlFor="day-two-story">
          <span>¿Cómo pasó tu día? ¿Qué hiciste?</span>
          <textarea id="day-two-story" value={value.day} maxLength={450} rows={3} onChange={(event) => onChange({ ...value, day: event.target.value })} placeholder="Cuéntame un poquito, como si estuviéramos hablando…" />
        </label>
        <label className="journal-field" htmlFor="day-two-favorite">
          <span>¿Qué fue lo que más te gustó?</span>
          <textarea id="day-two-favorite" value={value.favorite} maxLength={280} rows={3} onChange={(event) => onChange({ ...value, favorite: event.target.value })} placeholder="Ese momento, lugar o detalle que elegirías otra vez…" />
        </label>
      </div>

      <label className="journal-field journal-phrase" htmlFor="day-two-phrase">
        <span><Sparkles size={14} aria-hidden="true" /> Una frase para guardar de hoy <small>(opcional)</small></span>
        <input id="day-two-phrase" value={value.phrase} maxLength={180} onChange={(event) => onChange({ ...value, phrase: event.target.value })} placeholder="Hoy me quedo con…" />
      </label>

      <div className="response-meta journal-save-row">
        <span>{serializedLength}/2000 caracteres · {value.joys.filter((joy) => joy.trim()).length} de 3 alegrías</span>
        <button type="submit" className="secondary-button" disabled={busy || !hasAnyAnswer || serializedLength > 2000}>
          {busy ? 'Guardando…' : saved ? 'Guardar cambios' : 'Guardar mi diario'} <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
      {serializedLength > 2000 && <p className="journal-limit" role="alert">Reduce un poco el texto para poder guardarlo en vuestro espacio.</p>}
    </form>
  )
}
