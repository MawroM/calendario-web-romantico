'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Coffee, Flower2, Heart, Leaf, MapPin, Moon, Music2, RefreshCw, Snowflake, Sparkles, Star, Sun, Wind } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

type Props = {
  day: number
  initiallyComplete?: boolean
  onWin: () => void
  onAnswer: (answer: string) => Promise<boolean>
}

type Balloon = { id: number; x: number; y: number }

const firstBalloons: Balloon[] = [
  { id: 1, x: 12, y: 27 },
  { id: 2, x: 38, y: 58 },
  { id: 3, x: 63, y: 22 },
  { id: 4, x: 82, y: 54 },
]

const memoryDeck: { id: number; pair: string; label: string; Icon: LucideIcon }[] = [
  { id: 1, pair: 'heart', label: 'Corazón', Icon: Heart },
  { id: 2, pair: 'flower', label: 'Flor', Icon: Flower2 },
  { id: 3, pair: 'star', label: 'Estrella', Icon: Star },
  { id: 4, pair: 'moon', label: 'Luna', Icon: Moon },
  { id: 5, pair: 'heart', label: 'Corazón', Icon: Heart },
  { id: 6, pair: 'flower', label: 'Flor', Icon: Flower2 },
  { id: 7, pair: 'star', label: 'Estrella', Icon: Star },
  { id: 8, pair: 'moon', label: 'Luna', Icon: Moon },
]

const rhythmIcons: { name: string; Icon: LucideIcon }[] = [
  { name: 'Corazón', Icon: Heart },
  { name: 'Estrella', Icon: Star },
  { name: 'Música', Icon: Music2 },
  { name: 'Copo', Icon: Snowflake },
]
const rhythmPattern = [0, 2, 1, 3, 2]

const routeSteps = [
  { title: 'Elige una primera parada', options: [
    { label: 'Un paseo sin rumbo', image: '/images/escapada/paseo.webp' },
    { label: 'Una cafetería acogedora', image: '/images/escapada/cafeteria.webp' },
    { label: 'Un rincón con flores', image: '/images/escapada/flores.webp' },
  ] },
  { title: 'Añade algo para compartir', options: [
    { label: 'Una canción', image: '/images/escapada/cancion.webp' },
    { label: 'Algo rico', image: '/images/escapada/merienda.webp' },
    { label: 'Una foto del camino', image: '/images/escapada/postal.webp' },
  ] },
  { title: 'Escoge cómo termina', options: [
    { label: 'Ver el atardecer', image: '/images/escapada/atardecer.webp' },
    { label: 'Pasear entre luces', image: '/images/escapada/luces.webp' },
    { label: 'Un rato de calma', image: '/images/escapada/calma.webp' },
  ] },
]

const bingoTiles = [
  'Una charla larga', 'Una salida improvisada', 'Un día sin reloj',
  'Una foto juntos', 'Una canción compartida', 'Una frase que nos haga reír',
  'Una aventura', 'Un plan tranquilo', 'Un lugar nuevo',
]

const playlistSteps = [
  { title: 'Elige la energía', options: ['Suave', 'Alegre', 'Épica'] },
  { title: '¿Qué quieres recordar?', options: ['Un paseo', 'Una risa', 'Un rato de calma'] },
  { title: '¿Cómo la guardarías?', options: ['En una playlist', 'En una nota', 'En la memoria'] },
]

export function LoveMiniGames({ day, initiallyComplete = false, onWin, onAnswer }: Props) {
  const [won, setWon] = useState(initiallyComplete)
  const wonRef = useRef(initiallyComplete)

  useEffect(() => {
    if (initiallyComplete) {
      wonRef.current = true
      setWon(true)
    }
  }, [initiallyComplete])

  function finishGame() {
    if (wonRef.current) return
    wonRef.current = true
    setWon(true)
    onWin()
  }

  return (
    <section className="mini-game" aria-label={`Minijuego del día ${day}`}>
      {won ? (
        <div className="game-finished" role="status">
          <div className="game-check"><Check size={20} aria-hidden="true" /></div>
          <h3>¡Minijuego superado!</h3>
          <p>{initiallyComplete ? 'Este regalo ya está guardado y tu copo quedó sumado a tus recuerdos.' : 'Tu copo ya está al alcance. Guarda el regalo para sumar la recompensa a tus recuerdos.'}</p>
        </div>
      ) : (
        <>
          {day === 2 && <HeartPopGame onWin={finishGame} />}
          {day === 6 && <MemoryMatchGame onWin={finishGame} />}
          {day === 13 && <RhythmGame onWin={finishGame} />}
          {day === 17 && <RouteGame onWin={finishGame} />}
          {day === 21 && <RiddleGame onAnswer={onAnswer} onWin={finishGame} />}
          {day === 26 && <BingoGame onWin={finishGame} />}
          {day === 28 && <PlaylistGame onWin={finishGame} />}
          {![2, 6, 13, 17, 21, 26, 28].includes(day) && <FallbackGame onWin={finishGame} />}
        </>
      )}
    </section>
  )
}

function HeartPopGame({ onWin }: { onWin: () => void }) {
  const [balloons, setBalloons] = useState(firstBalloons)
  const [popped, setPopped] = useState(0)
  const [seconds, setSeconds] = useState(20)
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const nextId = useRef(5)
  const wonRef = useRef(false)
  const goal = 7

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setSeconds((current) => Math.max(0, current - 1)), 1000)
    const movement = window.setInterval(() => {
      setBalloons((current) => current.map((balloon) => ({
        ...balloon,
        x: 7 + Math.random() * 82,
        y: 14 + Math.random() * 60,
      })))
    }, 900)
    return () => {
      window.clearInterval(timer)
      window.clearInterval(movement)
    }
  }, [playing])

  useEffect(() => {
    if (seconds === 0) setPlaying(false)
  }, [seconds])

  useEffect(() => {
    if (popped < goal || wonRef.current) return
    wonRef.current = true
    setPlaying(false)
    onWin()
  }, [onWin, popped])

  function startGame() {
    wonRef.current = false
    nextId.current = 5
    setBalloons(firstBalloons)
    setPopped(0)
    setSeconds(20)
    setStarted(true)
    setPlaying(true)
  }

  function popBalloon(id: number) {
    if (!playing) return
    setBalloons((current) => current.map((balloon) => balloon.id === id ? {
      id: nextId.current++,
      x: 7 + Math.random() * 82,
      y: 14 + Math.random() * 60,
    } : balloon))
    setPopped((current) => Math.min(goal, current + 1))
  }

  const expired = started && !playing && seconds === 0 && popped < goal

  return (
    <div className="heart-pop-game">
      <div className="game-heading-row">
        <div><p className="game-kicker">DÍA 2 · CAZA DE CORAZONES</p><h3>¡A por los globos!</h3></div>
        <span className="game-timer" aria-label={`${seconds} segundos restantes`}>{seconds}<small>s</small></span>
      </div>
      <p className="game-instructions">Toca {goal} globos de corazón antes de que se acabe el tiempo. Se mueven, así que sigue sus saltitos.</p>
      <div className="heart-balloon-field" aria-label="Campo de juego con globos de corazón">
        {balloons.map((balloon, index) => (
          <button
            className="heart-balloon"
            key={balloon.id}
            type="button"
            style={{ left: `${balloon.x}%`, top: `${balloon.y}%`, animationDelay: `${index * -0.35}s` }}
            onClick={() => popBalloon(balloon.id)}
            disabled={!playing}
            aria-label={`Globo de corazón ${index + 1}. Tocar para reventar.`}
          >
            <Heart size={27} fill="currentColor" aria-hidden="true" />
            <span className="balloon-string" aria-hidden="true" />
          </button>
        ))}
        {!playing && !expired && popped < goal && <div className="balloon-start-overlay"><span>¿Lista para jugar?</span><button type="button" className="secondary-button" onClick={startGame}>Empezar <Heart size={14} fill="currentColor" aria-hidden="true" /></button></div>}
        {expired && <div className="balloon-start-overlay"><span>¡Casi! Prueba otra vez.</span><button type="button" className="secondary-button" onClick={startGame}><RefreshCw size={14} aria-hidden="true" /> Volver a jugar</button></div>}
      </div>
      <div className="game-score-row" aria-live="polite"><span>Corazones encontrados <strong>{popped} / {goal}</strong></span><span>Tiempo <strong>{seconds}s</strong></span></div>
    </div>
  )
}

function MemoryMatchGame({ onWin }: { onWin: () => void }) {
  const [revealed, setRevealed] = useState<number[]>([])
  const [matched, setMatched] = useState<string[]>([])
  const [moves, setMoves] = useState(0)
  const mismatchTimer = useRef<number | null>(null)
  const wonRef = useRef(false)

  useEffect(() => () => { if (mismatchTimer.current !== null) window.clearTimeout(mismatchTimer.current) }, [])
  useEffect(() => {
    if (matched.length === 4 && !wonRef.current) {
      wonRef.current = true
      onWin()
    }
  }, [matched, onWin])

  function flipCard(id: number) {
    if (revealed.length >= 2 || revealed.includes(id)) return
    const card = memoryDeck.find((item) => item.id === id)
    if (!card || matched.includes(card.pair)) return
    const nextRevealed = [...revealed, id]
    setRevealed(nextRevealed)
    if (nextRevealed.length !== 2) return
    setMoves((current) => current + 1)
    const first = memoryDeck.find((item) => item.id === nextRevealed[0])
    if (first?.pair === card.pair) {
      setMatched((current) => [...current, card.pair])
      setRevealed([])
      return
    }
    mismatchTimer.current = window.setTimeout(() => setRevealed([]), 750)
  }

  return (
    <div className="memory-game">
      <p className="game-kicker">DÍA 6 · PAREJAS DE RECUERDOS</p>
      <h3>Encuentra las cuatro parejas</h3>
      <p className="game-instructions">Voltea dos cartas y busca los símbolos iguales. Movimientos: {moves}.</p>
      <div className="memory-grid">
        {memoryDeck.map(({ id, pair, label, Icon }) => {
          const open = revealed.includes(id) || matched.includes(pair)
          return (
            <button className={`memory-card${open ? ' memory-card-open' : ''}${matched.includes(pair) ? ' memory-card-matched' : ''}`} key={id} type="button" onClick={() => flipCard(id)} disabled={matched.includes(pair)} aria-label={open ? `${label}${matched.includes(pair) ? ', pareja encontrada' : ''}` : `Carta ${id}, oculta`} aria-pressed={open}>
              {open ? <Icon size={23} aria-hidden="true" /> : <span aria-hidden="true">?</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function RhythmGame({ onWin }: { onWin: () => void }) {
  const [position, setPosition] = useState(0)
  const [message, setMessage] = useState('Mira la secuencia y repítela tocando los símbolos en orden.')
  const finished = useRef(false)

  function tapBeat(index: number) {
    if (finished.current) return
    if (index !== rhythmPattern[position]) {
      setPosition(0)
      setMessage('Casi. Vuelve a empezar la secuencia cuando quieras.')
      return
    }
    const next = position + 1
    if (next === rhythmPattern.length) {
      finished.current = true
      setPosition(next)
      setMessage('¡Ritmo perfecto!')
      onWin()
      return
    }
    setPosition(next)
    setMessage(`Bien. Van ${next} de ${rhythmPattern.length}.`)
  }

  return (
    <div className="rhythm-game">
      <p className="game-kicker">DÍA 13 · RITMO VIAJERO</p>
      <h3>Repite esta pequeña melodía</h3>
      <p className="game-instructions">Toca los símbolos de izquierda a derecha, siguiendo el ritmo que ves.</p>
      <div className="rhythm-pattern" aria-label="Secuencia: corazón, música, estrella, copo, música">
        {rhythmPattern.map((iconIndex, index) => {
          const Icon = rhythmIcons[iconIndex].Icon
          return <span className={index < position ? 'rhythm-beat-done' : ''} key={`${iconIndex}-${index}`}><Icon size={17} aria-hidden="true" /><span className="sr-only">{rhythmIcons[iconIndex].name}</span></span>
        })}
      </div>
      <p className="rhythm-status" aria-live="polite">{message}</p>
      <div className="rhythm-buttons">
        {rhythmIcons.map(({ name, Icon }, index) => <button type="button" key={name} onClick={() => tapBeat(index)} aria-label={`Tocar ${name}`}><Icon size={21} aria-hidden="true" /><span>{name}</span></button>)}
      </div>
    </div>
  )
}

function RouteGame({ onWin }: { onWin: () => void }) {
  const [step, setStep] = useState(0)
  const [route, setRoute] = useState<string[]>([])

  function chooseStop(stop: string) {
    const nextRoute = [...route, stop]
    setRoute(nextRoute)
    if (step === routeSteps.length - 1) {
      onWin()
      return
    }
    setStep((current) => current + 1)
  }

  return (
    <div className="route-game">
      <p className="game-kicker">DÍA 17 · DISEÑA UNA ESCAPADA</p>
      <h3>{routeSteps[step].title}</h3>
      <p className="game-instructions">Construye un paseo bonito, eligiendo una parada en cada etapa.</p>
      <div className="game-progress"><span>Parada {step + 1} de {routeSteps.length}</span><div className="game-progress-track"><span style={{ width: `${(step / routeSteps.length) * 100}%` }} /></div></div>
      <div className="game-choices route-choices">
        {routeSteps[step].options.map((option) => <button className="route-choice" type="button" key={option.label} onClick={() => chooseStop(option.label)}><img src={option.image} alt="" loading="lazy" /><span><MapPin size={15} aria-hidden="true" />{option.label}</span></button>)}
      </div>
      {route.length > 0 && <p className="game-route-summary" aria-live="polite">Tu ruta: {route.join(' · ')}</p>}
    </div>
  )
}

function RiddleGame({ onAnswer, onWin }: { onAnswer: (answer: string) => Promise<boolean>; onWin: () => void }) {
  const [selectedAnswer, setSelectedAnswer] = useState('')
  const [message, setMessage] = useState('Elige una sola respuesta y compruébala.')
  const [solved, setSolved] = useState(false)
  const [checking, setChecking] = useState(false)

  async function checkAnswer() {
    if (!selectedAnswer || solved || checking) return
    if (selectedAnswer !== 'Una foto') {
      setMessage('Esa también cruza kilómetros de otra manera. Prueba con otra respuesta.')
      return
    }
    setChecking(true)
    const saved = await onAnswer(selectedAnswer)
    setChecking(false)
    if (!saved) {
      setMessage('No pudimos guardar la respuesta. Comprueba la conexión y vuelve a intentarlo.')
      return
    }
    setSolved(true)
    setMessage('¡Sí! Una foto puede cruzar kilómetros sin moverse de tu bolsillo. Tu respuesta quedó guardada.')
    onWin()
  }

  return (
    <div className="riddle-game">
      <p className="game-kicker">DÍA 21 · ADIVINANZA DE VIAJE</p>
      <h3>¿Qué puede cruzar kilómetros sin moverse de tu bolsillo?</h3>
      <p className="game-instructions" aria-live="polite">{message}</p>
      <ToggleGroup className="riddle-choice-group" value={selectedAnswer ? [selectedAnswer] : []} onValueChange={(value) => setSelectedAnswer(value[0] ?? '')} aria-label="Selecciona una respuesta">
        {['Una canción', 'Una foto', 'Un recuerdo'].map((choice) => <ToggleGroupItem className="riddle-choice" variant="outline" key={choice} value={choice} disabled={solved || checking}>{choice}</ToggleGroupItem>)}
      </ToggleGroup>
      <button type="button" className="secondary-button" onClick={() => void checkAnswer()} disabled={!selectedAnswer || solved || checking}>{checking ? 'Guardando respuesta…' : solved ? 'Respuesta correcta' : 'Comprobar respuesta'}</button>
    </div>
  )
}

function BingoGame({ onWin }: { onWin: () => void }) {
  const [selected, setSelected] = useState<string[]>([])

  function toggleTile(tile: string) {
    if (selected.includes(tile)) {
      setSelected((current) => current.filter((item) => item !== tile))
      return
    }
    if (selected.length >= 3) return
    const next = [...selected, tile]
    setSelected(next)
    if (next.length === 3) onWin()
  }

  return (
    <div className="bingo-game">
      <p className="game-kicker">DÍA 26 · BINGO DE MOMENTOS</p>
      <h3>Marca tres planes para volver a vivir</h3>
      <p className="game-instructions">Elige tres casillas que te gustaría compartir conmigo.</p>
      <div className="bingo-grid">
        {bingoTiles.map((tile) => <button className={selected.includes(tile) ? 'bingo-tile bingo-tile-selected' : 'bingo-tile'} key={tile} type="button" onClick={() => toggleTile(tile)} aria-pressed={selected.includes(tile)} disabled={selected.length === 3 && !selected.includes(tile)}>{selected.includes(tile) && <Check size={13} aria-hidden="true" />}{tile}</button>)}
      </div>
      <p className="bingo-count" aria-live="polite">{selected.length} de 3 momentos marcados</p>
    </div>
  )
}

function PlaylistGame({ onWin }: { onWin: () => void }) {
  const [step, setStep] = useState(0)
  const [selections, setSelections] = useState<string[]>([])

  function choose(option: string) {
    const nextSelections = [...selections, option]
    setSelections(nextSelections)
    if (step === playlistSteps.length - 1) {
      onWin()
      return
    }
    setStep((current) => current + 1)
  }

  return (
    <div className="playlist-game">
      <p className="game-kicker">DÍA 28 · CREA TU BANDA SONORA</p>
      <h3>{playlistSteps[step].title}</h3>
      <p className="game-instructions">Elige una opción para cada parte y arma una canción imaginaria para tu día.</p>
      <div className="game-progress"><span>Parte {step + 1} de {playlistSteps.length}</span><div className="game-progress-track"><span style={{ width: `${(step / playlistSteps.length) * 100}%` }} /></div></div>
      <div className="game-choices">
        {playlistSteps[step].options.map((option) => <button type="button" key={option} onClick={() => choose(option)}><Music2 size={15} aria-hidden="true" />{option}</button>)}
      </div>
      {selections.length > 0 && <p className="game-route-summary" aria-live="polite">Tu mezcla: {selections.join(' · ')}</p>}
    </div>
  )
}

function FallbackGame({ onWin }: { onWin: () => void }) {
  const options = [
    { label: 'Una canción', Icon: Music2 },
    { label: 'Un momento tranquilo', Icon: Wind },
    { label: 'Algo rico', Icon: Coffee },
    { label: 'Un paseo bonito', Icon: Sun },
    { label: 'Una flor', Icon: Flower2 },
    { label: 'Un poco de calma', Icon: Leaf },
  ]
  const [selected, setSelected] = useState<string[]>([])

  function toggle(label: string) {
    const next = selected.includes(label) ? selected.filter((item) => item !== label) : [...selected, label]
    if (next.length > 3) return
    setSelected(next)
    if (next.length === 3) onWin()
  }

  return (
    <div>
      <p className="game-kicker">ELIGE TRES COSAS BONITAS</p>
      <h3>Arma tu pequeña colección</h3>
      <p className="game-instructions">Toca tres ideas que te gustaría llevarte de este día.</p>
      <div className="game-choices">
        {options.map(({ label, Icon }) => <button type="button" key={label} onClick={() => toggle(label)}><Icon size={15} aria-hidden="true" />{label}</button>)}
      </div>
    </div>
  )
}
