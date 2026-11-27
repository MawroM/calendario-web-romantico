'use client'

import { useEffect, useMemo, useState } from 'react'
import useSWR, { mutate } from 'swr'
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import { ArrowDown, ArrowLeft, ArrowRight, CalendarDays, Check, Copy, Gift, Heart, LogOut, Snowflake, Sparkles, Camera, LockKeyhole } from 'lucide-react'
import { LoveAuth } from '@/components/love-auth'
import { LoveSpaceSetup } from '@/components/love-space-setup'
import { DayExperience } from '@/components/day-experience'
import { TravelPostcardUploader } from '@/components/travel-postcard-uploader'
import { createClient } from '@/lib/supabase/client'
import { formatCountdown, getUnlockDate, loveDays, type LoveDay } from '@/lib/love/calendar'
import type { LoveProgress, LoveSpace, LoveTravelPostcard } from '@/lib/love/types'

type View = 'calendar' | 'postcards'
type SharedData = { progress: LoveProgress[]; rewards: { user_id: string; snowflakes: number }[]; travelPostcards: LoveTravelPostcard[]; inviteCode: string | null }

export function LoveCalendar() {
  const supabase = createClient()
  const [demo, setDemo] = useState(false)
  const { data: user, error, isLoading } = useSWR<User | null>('auth-user', async () => {
    const { data, error: userError } = await supabase.auth.getUser()
    if (userError && userError.name !== 'AuthSessionMissingError') throw userError
    return data.user
  }, { revalidateOnFocus: false })

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      void mutate('auth-user', session?.user ?? null, false)
    })
    return () => subscription.unsubscribe()
  }, [supabase])

  if (isLoading) return <LoadingScreen />
  if (error) return <MessageScreen title="No pudimos abrir el espacio" message="Comprueba tu conexión y vuelve a intentarlo." onRetry={() => void mutate('auth-user')} />
  if (demo) return <CalendarWorkspace demo userId="demo-user" displayName="Invitada" space={{ id: 'demo-space', name: 'Nuestro pequeño universo', created_by: '' }} onExitDemo={() => setDemo(false)} />
  if (!user) return <LoveAuth onDemo={process.env.NODE_ENV === 'development' ? () => setDemo(true) : undefined} />
  return <AuthenticatedCalendar user={user} />
}

function AuthenticatedCalendar({ user }: { user: User }) {
  const supabase = createClient()
  const { data: space, error, isLoading } = useSWR<LoveSpace | null>(['love-space', user.id], async () => {
    const { data: membership, error: memberError } = await supabase
      .from('love_space_members')
      .select('space_id')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle()
    if (memberError) throw memberError
    if (!membership) return null
    const { data: currentSpace, error: spaceError } = await supabase
      .from('love_spaces')
      .select('id,name,created_by')
      .eq('id', membership.space_id)
      .single()
    if (spaceError) throw spaceError
    return currentSpace as LoveSpace
  }, { revalidateOnFocus: false })

  if (isLoading) return <LoadingScreen />
  if (error) return <MessageScreen title="No pudimos encontrar vuestro espacio" message="Vuelve a cargar la página. Tus recuerdos siguen protegidos." onRetry={() => void mutate(['love-space', user.id])} />
  if (!space) return <LoveSpaceSetup userId={user.id} displayName={String(user.user_metadata?.display_name ?? '')} />
  return <CalendarWorkspace userId={user.id} displayName={String(user.user_metadata?.display_name ?? '')} space={space} />
}

function CalendarWorkspace({ demo, userId, displayName, space, onExitDemo }: { demo?: boolean; userId: string; displayName: string; space: LoveSpace; onExitDemo?: () => void }) {
  const supabase = createClient()
  const [view, setView] = useState<View>('calendar')
  const [selectedDay, setSelectedDay] = useState<LoveDay | null>(null)
  const [openingDay, setOpeningDay] = useState<number | null>(null)
  const [now, setNow] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [demoProgress, setDemoProgress] = useState<LoveProgress[]>([])
  const [demoTravelPostcards, setDemoTravelPostcards] = useState<LoveTravelPostcard[]>([])

  useEffect(() => {
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  function openGift(day: LoveDay) {
    if (openingDay !== null) return
    setOpeningDay(day.day)
    window.setTimeout(() => setSelectedDay(day), 680)
  }

  function closeGift() {
    setSelectedDay(null)
    setOpeningDay(null)
  }

  const { data: sharedData, error: sharedError, isLoading: sharedLoading, mutate: refreshShared } = useSWR<SharedData>(demo ? null : ['love-progress', space.id], async () => {
    const [progressResult, rewardResult, travelPostcardsResult] = await Promise.all([
      supabase.from('love_day_progress').select('space_id,user_id,day_index,completed_at,answer,photo_path').eq('space_id', space.id).order('day_index'),
      supabase.from('love_reward_ledger').select('user_id,snowflakes').eq('space_id', space.id),
      supabase.from('love_travel_postcards').select('id,space_id,user_id,photo_path,caption,created_at').eq('space_id', space.id).order('created_at', { ascending: false }),
    ])
    if (progressResult.error) throw progressResult.error
    if (rewardResult.error) throw rewardResult.error
    if (travelPostcardsResult.error) throw travelPostcardsResult.error
    const progress = await Promise.all(((progressResult.data ?? []) as LoveProgress[]).map(async (item: LoveProgress) => {
      if (!item.photo_path) return item as LoveProgress
      const { data } = await supabase.storage.from('couple-moments').createSignedUrl(item.photo_path, 60 * 60)
      return { ...item, photo_url: data?.signedUrl } as LoveProgress
    }))
    const travelPostcards = await Promise.all(((travelPostcardsResult.data ?? []) as LoveTravelPostcard[]).map(async (item) => {
      const { data } = await supabase.storage.from('couple-moments').createSignedUrl(item.photo_path, 60 * 60)
      return { ...item, photo_url: data?.signedUrl ?? '' }
    }))
    let inviteCode: string | null = null
    if (space.created_by === userId) {
      const { data } = await supabase.rpc('get_love_invite_code', { p_space_id: space.id })
      inviteCode = typeof data === 'string' ? data : null
    }
    return { progress, rewards: rewardResult.data ?? [], travelPostcards, inviteCode }
  }, { revalidateOnFocus: true, dedupingInterval: 15_000 })

  const progress = demo ? demoProgress : sharedData?.progress ?? []
  const myProgress = useMemo(() => progress.filter((item) => item.user_id === userId), [progress, userId])
  const completedCount = myProgress.filter((item) => Boolean(item.completed_at)).length
  const mySnowflakes = demo ? completedCount : (sharedData?.rewards ?? []).filter((reward) => reward.user_id === userId).reduce((total, reward) => total + reward.snowflakes, 0)
  const activityPostcards = progress.filter((item) => Boolean(item.photo_path) && Boolean(item.photo_url))
  const travelPostcards = demo ? demoTravelPostcards : sharedData?.travelPostcards ?? []
  const postcardCount = activityPostcards.length + travelPostcards.length

  async function saveTravelPostcard(photoPath: string, caption: string, demoPhotoUrl?: string) {
    if (demo) {
      setDemoTravelPostcards((current) => [{ id: crypto.randomUUID(), space_id: space.id, user_id: userId, photo_path: photoPath, photo_url: demoPhotoUrl, caption: caption || null, created_at: new Date().toISOString() }, ...current])
      return
    }
    const { error } = await supabase.from('love_travel_postcards').insert({ space_id: space.id, user_id: userId, photo_path: photoPath, caption: caption || null })
    if (error) throw error
    await refreshShared()
  }

  async function saveProgress(day: number, answer: string, photoPath?: string, photoUrl?: string) {
    if (demo) {
      setDemoProgress((current) => {
        const existing = current.find((item) => item.day_index === day && item.user_id === userId)
        const saved: LoveProgress = { space_id: space.id, user_id: userId, day_index: day, completed_at: existing?.completed_at ?? null, answer: answer || null, photo_path: photoPath ?? existing?.photo_path ?? null, photo_url: photoUrl ?? existing?.photo_url }
        return existing ? current.map((item) => item === existing ? saved : item) : [...current, saved]
      })
      return
    }
    const existing = myProgress.find((item) => item.day_index === day)
    const { error } = await supabase.from('love_day_progress').upsert({
      space_id: space.id,
      user_id: userId,
      day_index: day,
      answer: answer || null,
      photo_path: photoPath ?? existing?.photo_path ?? null,
      completed_at: existing?.completed_at ?? null,
    }, { onConflict: 'space_id,user_id,day_index' })
    if (error) throw error
    await refreshShared()
  }

  async function completeDay(day: number) {
    if (demo) {
      setDemoProgress((current) => {
        const existing = current.find((item) => item.day_index === day && item.user_id === userId)
        const saved: LoveProgress = { space_id: space.id, user_id: userId, day_index: day, completed_at: existing?.completed_at ?? new Date().toISOString(), answer: existing?.answer ?? null, photo_path: existing?.photo_path ?? null, photo_url: existing?.photo_url }
        return existing ? current.map((item) => item === existing ? saved : item) : [...current, saved]
      })
      return
    }
    const { error } = await supabase.rpc('complete_love_day', { p_space_id: space.id, p_day_index: day })
    if (error) throw error
    await refreshShared()
  }

  async function copyInvite() {
    const code = sharedData?.inviteCode
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }

  async function signOut() {
    await supabase.auth.signOut()
    await mutate('auth-user', null, false)
  }

  const testMode = demo || process.env.NODE_ENV === 'development'
  const welcome = displayName ? `Hola, ${displayName}` : 'Hola, amor'

  return (
    <main className="calendar-app">
      <header className="topbar">
        <a className="brand" href="#inicio" aria-label="Inicio, nuestro pequeño universo"><span className="brand-mark"><Heart size={15} fill="currentColor" aria-hidden="true" /></span><span>Nuestro pequeño universo</span></a>
        <nav className="topnav" aria-label="Secciones">
          <button type="button" className={view === 'calendar' ? 'topnav-active' : ''} onClick={() => setView('calendar')}><CalendarDays size={15} aria-hidden="true" /> Calendario</button>
          <button type="button" className={view === 'postcards' ? 'topnav-active' : ''} onClick={() => setView('postcards')}><Camera size={15} aria-hidden="true" /> Postales <span className="nav-count">{postcardCount}</span></button>
        </nav>
        <div className="topbar-end">
          {!demo && sharedData?.inviteCode && <button className="invite-button" type="button" onClick={() => void copyInvite()}><Copy size={14} aria-hidden="true" /> {copied ? 'Código copiado' : 'Invitar a mi pareja'}</button>}
          {demo ? <button className="signout-button" type="button" onClick={onExitDemo} aria-label="Salir de la prueba"><ArrowLeft size={15} aria-hidden="true" /><span className="signout-text">Salir de la prueba</span></button> : <button className="signout-button" type="button" onClick={() => void signOut()} aria-label="Cerrar sesión"><LogOut size={15} aria-hidden="true" /><span className="signout-text">Salir</span></button>}
        </div>
      </header>

      {testMode && <div className="test-banner"><Sparkles size={15} aria-hidden="true" /><span>{demo ? 'Vista de prueba: los cambios no se guardan y las sorpresas están abiertas.' : 'Modo de prueba activado: todos los regalos están abiertos.'}</span></div>}
      {!demo && sharedError && <div className="inline-warning" role="alert">No pudimos actualizar los recuerdos. Tu contenido sigue guardado; vuelve a intentarlo.</div>}

      <section className="hero-panel" id="inicio">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow"><span></span> DICIEMBRE 2026 — ENERO 2027</p>
          <h1>{welcome}<br /><em>32 días más cerca</em></h1>
          <p className="hero-description">Aunque nos separen kilómetros, preparé un pedacito de mí para cada día. Sin prisa: abre un regalo cuando tengas un momento para ti.</p>
          <a className="hero-link" href="#calendario">Descubrir los regalos <ArrowDown size={15} aria-hidden="true" /></a>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-moon"></div>
          <div className="hero-star hero-star-one">✳</div><div className="hero-star hero-star-two">✧</div><div className="hero-star hero-star-three">✦</div>
          <div className="hero-tree hero-tree-back"></div><div className="hero-tree hero-tree-front"></div>
          <div className="hero-gift hero-gift-one"><span></span></div><div className="hero-gift hero-gift-two"><span></span></div>
          <div className="hero-art-caption">para ti,<br /><em>con todo mi amor</em></div>
        </div>
        <div className="hero-bottom-note"><Snowflake size={14} aria-hidden="true" /> Hecho con amor, para que la distancia pese un poquito menos.</div>
      </section>

      {demo && <aside className="demo-note"><LockKeyhole size={16} aria-hidden="true" /><p>Estás explorando una demo privada. Para guardar fotos, respuestas y recompensas, crea una cuenta e inicia sesión.</p></aside>}
      {sharedLoading && !demo ? <div className="loading-inline"><span className="loading-dot" /> Preparando vuestros recuerdos…</div> : null}

      {view === 'calendar' ? (
        <>
          <section className="calendar-intro" id="calendario">
            <div><p className="eyebrow">TU CALENDARIO DE ADVIENTO</p><h2>32 días, 32 <em>regalitos</em></h2><p>Unas veces una carta, otras una pequeña misión. Cada sorpresa tiene su propio ritmo.</p></div>
            <div className="birthday-callout"><span className="birthday-star">✦</span><div><span>3 DE DICIEMBRE</span><strong>Un regalo dorado<br />para tu cumpleaños</strong></div></div>
          </section>
          <section className="progress-strip" aria-label="Tu progreso">
            <div className="progress-label"><span className="progress-icon"><Gift size={17} aria-hidden="true" /></span><div><strong>{completedCount} de 32 regalos</strong><span>pequeños recuerdos que ya guardaste</span></div></div>
            <div className="progress-track" role="progressbar" aria-label="Regalos completados" aria-valuemin={0} aria-valuemax={32} aria-valuenow={completedCount}><span style={{ width: `${(completedCount / 32) * 100}%` }} /></div>
            <div className="snowflake-total"><Snowflake size={17} aria-hidden="true" /><strong>{mySnowflakes}</strong><span>copos</span></div>
          </section>
          <section className="gift-grid" aria-label="Calendario de regalos">
            {loveDays.map((day) => {
              const unlockDate = getUnlockDate(day.day)
              const unlocked = testMode || (now !== null && now >= unlockDate.getTime())
              const ownRecord = myProgress.find((item) => item.day_index === day.day)
              const completed = Boolean(ownRecord?.completed_at)
              return <GiftTile key={day.day} day={day} locked={!unlocked} completed={completed} opening={openingDay === day.day} countdown={now === null ? null : formatCountdown(unlockDate.getTime() - now)} onOpen={() => openGift(day)} />
            })}
          </section>
        </>
      ) : (
        <PostcardsView demo={Boolean(demo)} spaceId={space.id} userId={userId} travelPostcards={travelPostcards} activityPostcards={activityPostcards} onSave={saveTravelPostcard} onBackToCalendar={() => setView('calendar')} />
      )}

      <footer className="calendar-footer"><span><Heart size={13} fill="currentColor" aria-hidden="true" /> Hecho para ti, desde lejos.</span><span>Diciembre 2026 · Enero 2027</span></footer>

      {selectedDay && <DayExperience key={selectedDay.day} day={selectedDay} spaceId={space.id} userId={userId} demo={demo} progress={progress.find((item) => item.day_index === selectedDay.day && item.user_id === userId)} onClose={closeGift} onSave={saveProgress} onComplete={completeDay} />}
    </main>
  )
}

function PostcardsView({ demo, spaceId, userId, travelPostcards, activityPostcards, onSave, onBackToCalendar }: { demo: boolean; spaceId: string; userId: string; travelPostcards: LoveTravelPostcard[]; activityPostcards: LoveProgress[]; onSave: (photoPath: string, caption: string, demoPhotoUrl?: string) => Promise<void>; onBackToCalendar: () => void }) {
  const total = travelPostcards.length + activityPostcards.length
  return (
    <section className="postcards-section">
      <div className="postcards-heading"><div><p className="eyebrow">POSTALES DESDE ESPAÑA</p><h2>Un álbum de <em>pequeños momentos</em></h2><p>Fotos del viaje y recuerdos guardados en las actividades.</p></div><span className="album-counter"><Camera size={16} aria-hidden="true" /> {total} {total === 1 ? 'postal' : 'postales'}</span></div>
      <TravelPostcardUploader demo={demo} spaceId={spaceId} userId={userId} onSave={onSave} />
      {travelPostcards.length > 0 && <div className="postcards-group"><h3>Postales del viaje <span>{travelPostcards.length}</span></h3><div className="postcard-grid">{travelPostcards.filter((item) => item.photo_url).map((item) => <article className="postcard" key={item.id}><div className="postcard-image"><img src={item.photo_url ?? ''} alt="Foto guardada como postal del viaje" loading="lazy" /><span>DEL VIAJE · {new Date(item.created_at).toLocaleDateString('es-ES')}</span></div><div className="postcard-copy"><strong>Un recuerdo de España</strong>{item.caption && <p>{item.caption}</p>}</div></article>)}</div></div>}
      {activityPostcards.length > 0 && <div className="postcards-group"><h3>Fotos de las actividades <span>{activityPostcards.length}</span></h3><div className="postcard-grid">{activityPostcards.map((item) => { const day = loveDays.find((entry) => entry.day === item.day_index); return <article className="postcard" key={`${item.user_id}-${item.day_index}`}><div className="postcard-image"><img src={item.photo_url ?? ''} alt={`Postal del día ${item.day_index}${day ? `: ${day.title}` : ''}`} loading="lazy" /><span>{String(item.day_index).padStart(2, '0')} · {day?.date}</span></div><div className="postcard-copy"><strong>{day?.title ?? 'Un recuerdo vuestro'}</strong>{item.answer && <p>{item.answer}</p>}</div></article> })}</div></div>}
      {total === 0 && <div className="empty-album"><div className="empty-album-icon"><Camera size={24} aria-hidden="true" /></div><h3>El álbum empieza con una foto</h3><p>Sube una postal del viaje o guarda una foto en cualquiera de las actividades; ambas aparecerán aquí para volver a ellas.</p><button type="button" className="secondary-button" onClick={onBackToCalendar}>Volver al calendario <ArrowRight size={15} aria-hidden="true" /></button></div>}
    </section>
  )
}

function GiftTile({ day, locked, completed, opening, countdown, onOpen }: { day: LoveDay; locked: boolean; completed: boolean; opening: boolean; countdown: string | null; onOpen: () => void }) {
  const seasonalClass = ({
    24: 'gift-tile-christmas',
    25: 'gift-tile-gold',
    31: 'gift-tile-midnight',
    32: 'gift-tile-newyear',
  } as Record<number, string>)[day.day] ?? ''
  const dayClass = `gift-tile ${day.kind === 'birthday' ? 'gift-tile-gold' : ''} ${seasonalClass} ${locked ? 'gift-tile-locked' : ''} ${completed ? 'gift-tile-completed' : ''} ${opening ? 'gift-tile-opening' : ''}`
  return (
    <button type="button" className={dayClass} onClick={onOpen} aria-busy={opening} aria-label={locked ? `Día ${day.day}, ${day.title}. Se abre en ${countdown ?? 'un momento'}.` : `Día ${day.day}, ${day.title}${completed ? ', completado' : ''}. Abrir regalo.`}>
      <span className="gift-tile-top"><span className="gift-day-number">{String(day.day).padStart(2, '0')}</span><span className="gift-status" aria-hidden="true">{locked ? <LockKeyhole size={13} /> : completed ? <Check size={14} /> : <Sparkles size={14} />}</span></span>
      <span className="gift-box" aria-hidden="true"><span className="gift-lid" /><span className="gift-ribbon-piece gift-ribbon-vertical-top" /><span className="gift-ribbon-piece gift-ribbon-vertical-bottom" /><span className="gift-ribbon-piece gift-ribbon-horizontal-left" /><span className="gift-ribbon-piece gift-ribbon-horizontal-right" /><span className="gift-bow"><span className="gift-bow-tail gift-bow-tail-left" /><span className="gift-bow-tail gift-bow-tail-right" /><span className="gift-bow-loop gift-bow-loop-left" /><span className="gift-bow-loop gift-bow-loop-right" /><span className="gift-bow-knot" /></span></span>
      <span className="gift-tile-bottom"><span className="gift-date">{day.date}</span><strong>{day.title}</strong><span className="gift-kind">{locked ? countdown ?? 'Calculando…' : completed ? 'Guardado en tus recuerdos' : day.label}</span></span>
      {day.kind === 'birthday' && <span className="birthday-corner" aria-hidden="true">✦</span>}
    </button>
  )
}

function LoadingScreen() {
  return <main className="loading-screen"><span className="loading-heart"><Heart size={22} fill="currentColor" aria-hidden="true" /></span><p className="eyebrow">ABRIENDO VUESTRO UNIVERSO</p><span className="loading-dot" /></main>
}

function MessageScreen({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return <main className="auth-scene"><section className="setup-card"><div className="setup-icon"><Heart fill="currentColor" aria-hidden="true" /></div><h1>{title}</h1><p className="setup-copy">{message}</p><button className="primary-button auth-submit" onClick={onRetry}>Volver a intentar <ArrowRight size={16} aria-hidden="true" /></button></section></main>
}
