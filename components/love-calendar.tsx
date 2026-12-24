'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import useSWR, { mutate } from 'swr'
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import { ArrowDown, ArrowLeft, ArrowRight, CalendarDays, Check, Copy, Gift, Heart, LogIn, LogOut, Snowflake, Sparkles, Camera, LockKeyhole } from 'lucide-react'
import { LoveAuth } from '@/components/love-auth'
import { LoveSpaceSetup } from '@/components/love-space-setup'
import { DayExperience } from '@/components/day-experience'
import { SeasonalEffects } from '@/components/seasonal-effects'
import { TravelPostcardUploader } from '@/components/travel-postcard-uploader'
import { OwnerDashboard, PostcardActions } from '@/components/owner-dashboard'
import { PostcardDownloadButton } from '@/components/postcard-download-button'
import { createClient } from '@/lib/supabase/client'
import { formatCountdown, getUnlockDate, loveDays, type LoveDay } from '@/lib/love/calendar'
import { getSeasonalEffect, type SeasonalEffect } from '@/lib/love/seasons'
import type { LoveProgress, LoveSpace, LoveTravelPostcard } from '@/lib/love/types'

type View = 'admin' | 'calendar' | 'postcards'
type SeasonalPreview = 'auto' | 'christmas' | 'newyear'
type SharedData = { progress: LoveProgress[]; rewards: { user_id: string; snowflakes: number }[]; travelPostcards: LoveTravelPostcard[] }
type PublicCalendarPayload = { userId: string; displayName: string; space: LoveSpace; sharedData: SharedData }

export function LoveCalendar({ adminOnly = false, requireAuth = false }: { adminOnly?: boolean; requireAuth?: boolean }) {
  const supabase = createClient()
  const [demo, setDemo] = useState(false)
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  const { data: user, error, isLoading } = useSWR<User | null>('auth-user', async () => {
    const { data, error: userError } = await supabase.auth.getUser()
    if (userError && userError.name !== 'AuthSessionMissingError') throw userError
    return data.user
  }, { revalidateOnFocus: false })

  useEffect(() => {
    setInviteCode(new URLSearchParams(window.location.search).get('invite')?.trim() || null)
  }, [])

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      void mutate('auth-user', session?.user ?? null, false)
    })
    return () => subscription.unsubscribe()
  }, [supabase])

  if (isLoading) return <LoadingScreen />
  if (error) return <MessageScreen title="No pudimos abrir el espacio" message="Comprueba tu conexión y vuelve a intentarlo." onRetry={() => void mutate('auth-user')} />
  if (demo) return <CalendarWorkspace demo userId="demo-user" displayName="Melissa" space={{ id: 'demo-space', name: 'Nuestro pequeño universo', created_by: '' }} onExitDemo={() => setDemo(false)} />
  if (!user && (adminOnly || requireAuth || inviteCode)) return <LoveAuth inviteCode={inviteCode ?? undefined} />
  if (!user) return <GuestInviteScreen />
  return <AuthenticatedCalendar user={user} adminOnly={adminOnly} requireAuth={requireAuth} inviteCode={inviteCode} />
}

export function PublicLoveCalendar() {
  const { data, error, isLoading } = useSWR<PublicCalendarPayload>('/api/public-calendar', async (url: string) => {
    const response = await fetch(url, { cache: 'no-store' })
    if (!response.ok) throw new Error('Could not load public calendar')
    return response.json() as Promise<PublicCalendarPayload>
  }, { revalidateOnFocus: true, dedupingInterval: 30_000 })

  if (isLoading) return <LoadingScreen />
  if (error || !data) return <MessageScreen title="No pudimos abrir el calendario" message="Vuelve a intentarlo en un momento." onRetry={() => void mutate('/api/public-calendar')} />
  return <CalendarWorkspace publicMode publicData={data.sharedData} userId={data.userId} displayName={data.displayName} space={data.space} />
}

type GuestSession = { userId: string; displayName: string; space: LoveSpace }

export function GuestLoveCalendar() {
  const { data, error, isLoading } = useSWR<GuestSession>('/api/guest/session', async (url: string) => {
    const response = await fetch(url, { cache: 'no-store' })
    if (!response.ok) throw new Error('Private invite is invalid or revoked')
    return response.json() as Promise<GuestSession>
  }, { revalidateOnFocus: true, dedupingInterval: 15_000, shouldRetryOnError: false })

  if (isLoading) return <LoadingScreen />
  if (error || !data) return <GuestInviteScreen error />
  return <CalendarWorkspace guestMode userId={data.userId} displayName={data.displayName} space={data.space} />
}

function AuthenticatedCalendar({ user, adminOnly, requireAuth, inviteCode }: { user: User; adminOnly: boolean; requireAuth: boolean; inviteCode: string | null }) {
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
  if (!space && inviteCode) return <LoveSpaceSetup userId={user.id} displayName="" inviteCode={inviteCode} />
  if (!space) return <NoMembershipAccess />
  const isOwner = space.created_by === user.id
  if (adminOnly && !isOwner) return <OwnerAccessDenied />
  const displayName = String(user.user_metadata?.display_name ?? '').trim() || (isOwner ? 'Melissa' : 'Amor')
  return <CalendarWorkspace adminOnly={adminOnly || (requireAuth && isOwner)} userId={user.id} displayName={displayName} space={space} />
}

function CalendarWorkspace({ demo, guestMode = false, adminOnly = false, publicMode = false, publicData, userId, displayName, space, onExitDemo }: { demo?: boolean; guestMode?: boolean; adminOnly?: boolean; publicMode?: boolean; publicData?: SharedData; userId: string; displayName: string; space: LoveSpace; onExitDemo?: () => void }) {
  const supabase = demo || guestMode || publicMode ? null : createClient()
  const [view, setView] = useState<View>(adminOnly ? 'admin' : 'calendar')
  const [seasonalPreview, setSeasonalPreview] = useState<SeasonalPreview>('auto')
  const [selectedDay, setSelectedDay] = useState<LoveDay | null>(null)
  const [openingDay, setOpeningDay] = useState<number | null>(null)
  const [now, setNow] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [inviteBusy, setInviteBusy] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [demoProgress, setDemoProgress] = useState<LoveProgress[]>([])
  const [demoTravelPostcards, setDemoTravelPostcards] = useState<LoveTravelPostcard[]>([])

  useEffect(() => {
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  function openGift(day: LoveDay) {
    const unlockTime = getUnlockDate(day.day).getTime()
    const unlocked = testMode || (now !== null && now >= unlockTime)
    if (!unlocked || openingDay !== null) return
    setOpeningDay(day.day)
    window.setTimeout(() => setSelectedDay(day), 680)
  }

  function closeGift() {
    setSelectedDay(null)
    setOpeningDay(null)
  }

  const { data: fetchedSharedData, error: fetchedSharedError, isLoading: fetchedSharedLoading, mutate: refreshShared } = useSWR<SharedData>(demo || publicMode ? null : ['love-progress', space.id], async () => {
    if (guestMode) {
      const response = await fetch('/api/guest/data', { cache: 'no-store' })
      if (!response.ok) throw new Error('Could not load private memories')
      return response.json() as Promise<SharedData>
    }
    if (!supabase) throw new Error('Supabase client unavailable')
    const [progressResult, rewardResult, travelPostcardsResult] = await Promise.all([
      supabase.from('love_day_progress').select('space_id,user_id,day_index,completed_at,answer,photo_path,owner_seen_at').eq('space_id', space.id).order('day_index'),
      supabase.from('love_reward_ledger').select('user_id,snowflakes').eq('space_id', space.id),
      supabase.from('love_travel_postcards').select('id,space_id,user_id,photo_path,caption,created_at,owner_seen_at').eq('space_id', space.id).order('created_at', { ascending: false }),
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
    return { progress, rewards: rewardResult.data ?? [], travelPostcards }
  }, { revalidateOnFocus: true, dedupingInterval: 15_000 })

  const sharedData = publicMode ? publicData : fetchedSharedData
  const sharedError = publicMode ? undefined : fetchedSharedError
  const sharedLoading = publicMode ? false : fetchedSharedLoading
  const progress = demo ? demoProgress : sharedData?.progress ?? []
  const myProgress = useMemo(() => progress.filter((item) => item.user_id === userId), [progress, userId])
  const completedCount = myProgress.filter((item) => Boolean(item.completed_at)).length
  const mySnowflakes = demo ? completedCount : (sharedData?.rewards ?? []).filter((reward) => reward.user_id === userId).reduce((total, reward) => total + reward.snowflakes, 0)
  const activityPostcards = progress.filter((item) => Boolean(item.photo_path) && Boolean(item.photo_url))
  const travelPostcards = demo ? demoTravelPostcards : sharedData?.travelPostcards ?? []
  const postcardCount = activityPostcards.length + travelPostcards.length
  const partnerProgress = progress.filter((item) => item.user_id !== userId && (item.answer || item.photo_path))
  const partnerTravelPostcards = travelPostcards.filter((item) => item.user_id !== userId)
  const hasUnseenContributions = partnerProgress.some((item) => !item.owner_seen_at) || partnerTravelPostcards.some((item) => !item.owner_seen_at)
  const markingSeen = useRef(false)

  useEffect(() => {
    if (!adminOnly || demo || !supabase || !sharedData || !hasUnseenContributions || markingSeen.current) return
    markingSeen.current = true
    void (async () => {
      try {
        const result = await supabase.rpc('mark_love_space_viewed', { p_space_id: space.id })
        if (!result.error) await refreshShared()
      } finally {
        markingSeen.current = false
      }
    })()
  }, [adminOnly, demo, hasUnseenContributions, refreshShared, sharedData, space.id, supabase])

  async function deleteTravelPostcard(id: string) {
    if (!adminOnly || !supabase) throw new Error('No autorizado')
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()
    if (sessionError || !session?.access_token) throw new Error('Tu sesión ha caducado. Inicia sesión de nuevo.')
    const response = await fetch('/api/admin/postcards', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id }),
    })
    const result = await response.json().catch(() => null) as { error?: string } | null
    if (!response.ok) throw new Error(result?.error ?? 'No pudimos borrar la postal. Inténtalo de nuevo.')
    await refreshShared()
  }

  async function saveTravelPostcard(photoPath: string, caption: string, demoPhotoUrl?: string) {
    if (publicMode) {
      void mutate('/api/public-calendar').catch(() => undefined)
      return
    }
    if (demo) {
      setDemoTravelPostcards((current) => [{ id: crypto.randomUUID(), space_id: space.id, user_id: userId, photo_path: photoPath, photo_url: demoPhotoUrl, caption: caption || null, created_at: new Date().toISOString() }, ...current])
      return
    }
    if (guestMode) {
      const response = await fetch('/api/guest/postcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoPath, caption }),
      })
      if (!response.ok) throw new Error('Could not save postcard')
      await refreshShared()
      return
    }
    if (!supabase) throw new Error('Supabase client unavailable')
    const { error } = await supabase.from('love_travel_postcards').insert({ space_id: space.id, user_id: userId, photo_path: photoPath, caption: caption || null })
    if (error) throw error
    await refreshShared()
  }

  async function saveProgress(day: number, answer: string, photoPath?: string, photoUrl?: string) {
    if (publicMode) return
    if (demo) {
      setDemoProgress((current) => {
        const existing = current.find((item) => item.day_index === day && item.user_id === userId)
        const saved: LoveProgress = { space_id: space.id, user_id: userId, day_index: day, completed_at: existing?.completed_at ?? null, answer: answer || null, photo_path: photoPath ?? existing?.photo_path ?? null, photo_url: photoUrl ?? existing?.photo_url }
        return existing ? current.map((item) => item === existing ? saved : item) : [...current, saved]
      })
      return
    }
    if (guestMode) {
      const response = await fetch('/api/guest/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day, answer, photoPath }),
      })
      if (!response.ok) throw new Error('Could not save progress')
      await refreshShared()
      return
    }
    if (!supabase) throw new Error('Supabase client unavailable')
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
    if (publicMode) return
    if (demo) {
      setDemoProgress((current) => {
        const existing = current.find((item) => item.day_index === day && item.user_id === userId)
        const saved: LoveProgress = { space_id: space.id, user_id: userId, day_index: day, completed_at: existing?.completed_at ?? new Date().toISOString(), answer: existing?.answer ?? null, photo_path: existing?.photo_path ?? null, photo_url: existing?.photo_url }
        return existing ? current.map((item) => item === existing ? saved : item) : [...current, saved]
      })
      return
    }
    if (guestMode) {
      const response = await fetch('/api/guest/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day }),
      })
      if (!response.ok) throw new Error('Could not complete day')
      await refreshShared()
      return
    }
    if (!supabase) throw new Error('Supabase client unavailable')
    const { error } = await supabase.rpc('complete_love_day', { p_space_id: space.id, p_day_index: day })
    if (error) throw error
    await refreshShared()
  }

  async function copyInvite() {
    if (inviteBusy) return
    setInviteBusy(true)
    setInviteError(null)
    setCopied(false)
    try {
      const response = await fetch('/api/admin/invite', { method: 'POST' })
      const payload = await response.json().catch(() => null) as { url?: string; error?: string } | null
      if (!response.ok) throw new Error(payload?.error === 'space_full' ? 'space_full' : 'invite_failed')
      if (!payload?.url) throw new Error('invite_failed')
      await navigator.clipboard.writeText(payload.url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch (issue) {
      setInviteError(issue instanceof Error && issue.message === 'space_full'
        ? 'Este espacio ya tiene dos cuentas.'
        : 'No pudimos crear la invitación. Vuelve a intentarlo.')
    } finally {
      setInviteBusy(false)
    }
  }

  async function signOut() {
    await supabase?.auth.signOut()
    await mutate('auth-user', null, false)
  }

  const testMode = demo || adminOnly
  const welcome = publicMode || space.created_by === userId || guestMode ? 'Hola Melissa' : displayName ? `Hola ${displayName}` : 'Hola, amor'
  const activeSeason = adminOnly && seasonalPreview !== 'auto' ? seasonalPreview : getSeasonalEffect(now)

  return (
    <main className="calendar-app" data-season={activeSeason ?? 'default'}>
      <header className="topbar">
        <a className="brand" href="#inicio" aria-label="Inicio, nuestro pequeño universo"><span className="brand-mark"><Heart size={15} fill="currentColor" aria-hidden="true" /></span><span>Nuestro pequeño universo</span></a>
        <nav className="topnav" aria-label="Secciones">
          {adminOnly && <button type="button" className={view === 'admin' ? 'topnav-active' : ''} onClick={() => setView('admin')}><LockKeyhole size={15} aria-hidden="true" /> Panel privado</button>}
          <button type="button" className={view === 'calendar' ? 'topnav-active' : ''} onClick={() => setView('calendar')}><CalendarDays size={15} aria-hidden="true" /> Calendario</button>
          <button type="button" className={view === 'postcards' ? 'topnav-active' : ''} onClick={() => setView('postcards')}><Camera size={15} aria-hidden="true" /> Postales <span className="nav-count">{postcardCount}</span></button>
        </nav>
        <div className="topbar-end">
          {publicMode && <a className="account-entry" href="/login"><LogIn size={14} aria-hidden="true" /><span>Entrar / crear cuenta</span></a>}
          {!publicMode && !guestMode && !demo && !adminOnly && space.created_by === userId && <a className="account-entry" href="/admin"><LockKeyhole size={14} aria-hidden="true" /><span>Panel privado</span></a>}
          {adminOnly && !demo && <button className="invite-button" type="button" onClick={() => void copyInvite()} disabled={inviteBusy}><Copy size={14} aria-hidden="true" /> {inviteBusy ? 'Creando enlace…' : copied ? 'Enlace copiado' : 'Invitar a su cuenta'}</button>}
          {demo && <button className="signout-button" type="button" onClick={onExitDemo} aria-label="Salir de la prueba"><ArrowLeft size={15} aria-hidden="true" /><span className="signout-text">Salir de la prueba</span></button>}
          {!publicMode && !guestMode && !demo && <button className="signout-button" type="button" onClick={() => void signOut()} aria-label="Cerrar sesión"><LogOut size={15} aria-hidden="true" /><span className="signout-text">Salir</span></button>}
        </div>
      </header>

      {adminOnly && <section className="season-preview" aria-label="Previsualizar tema de temporada"><div><strong>Temas de temporada</strong><span>La página cambiará automáticamente en las fechas festivas.</span></div><div className="season-preview-options" role="group" aria-label="Elegir tema para previsualizar"><button type="button" aria-pressed={seasonalPreview === 'auto'} onClick={() => setSeasonalPreview('auto')}>Según fecha</button><button type="button" aria-pressed={seasonalPreview === 'christmas'} onClick={() => setSeasonalPreview('christmas')}><Snowflake size={14} aria-hidden="true" /> Navidad</button><button type="button" aria-pressed={seasonalPreview === 'newyear'} onClick={() => setSeasonalPreview('newyear')}><Sparkles size={14} aria-hidden="true" /> Año nuevo</button></div></section>}

      {adminOnly && view === 'admin' ? (
        <OwnerDashboard responses={partnerProgress} travelPostcards={partnerTravelPostcards} loading={sharedLoading} ownerName={displayName} onDeletePostcard={deleteTravelPostcard} />
      ) : (
        <>
      {testMode && <div className="test-banner"><Sparkles size={15} aria-hidden="true" /><span>{adminOnly ? 'Vista de administrador: todos los regalos están abiertos para que puedas probarlos.' : 'Vista de prueba: los cambios no se guardan y las sorpresas están abiertas.'}</span></div>}
      {!demo && sharedError && <div className="inline-warning" role="alert">No pudimos actualizar los recuerdos. Tu contenido sigue guardado; vuelve a intentarlo.</div>}
      {inviteError && <div className="inline-warning" role="alert">{inviteError}</div>}
      {adminOnly && <p className="shared-visibility-note" role="note">Comparte con ella el enlace para que cree su cuenta o inicie sesión. La invitación es privada, de un solo uso y caduca en 7 días.</p>}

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
      {publicMode ? <p className="shared-visibility-note" role="note">Este calendario es público: cualquiera que visite esta dirección puede ver las cartas, respuestas y fotos compartidas.</p> : !adminOnly && <p className="shared-visibility-note" role="note">Lo que compartas aquí lo podremos ver los dos. Cuando tu pareja revise una respuesta o una foto, aparecerá «Ya lo vi» junto a ese recuerdo.</p>}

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
              return <GiftTile key={day.day} day={day} locked={!unlocked} completed={completed} seenLabel={!adminOnly && ownRecord?.owner_seen_at ? 'Ya lo vi' : null} opening={openingDay === day.day} countdown={now === null ? null : formatCountdown(unlockDate.getTime() - now)} onOpen={() => openGift(day)} />
            })}
          </section>
        </>
      ) : (
        <PostcardsView demo={Boolean(demo)} guestMode={guestMode} publicMode={publicMode} adminOnly={adminOnly} spaceId={space.id} userId={userId} travelPostcards={travelPostcards} activityPostcards={activityPostcards} onSave={saveTravelPostcard} onDeletePostcard={deleteTravelPostcard} onBackToCalendar={() => setView('calendar')} />
      )}

        </>
      )}

      <footer className="calendar-footer"><span><Heart size={13} fill="currentColor" aria-hidden="true" /> Hecho para ti, desde lejos.</span><span>Diciembre 2026 · Enero 2027</span></footer>

      {selectedDay && <DayExperience key={selectedDay.day} day={selectedDay} spaceId={space.id} userId={userId} demo={demo} guestMode={guestMode} publicMode={publicMode} progress={progress.find((item) => item.day_index === selectedDay.day && item.user_id === userId)} onClose={closeGift} onSave={saveProgress} onComplete={completeDay} />}
      <SeasonalEffects effect={activeSeason} />
    </main>
  )
}

function PostcardsView({ demo, guestMode, publicMode, adminOnly, spaceId, userId, travelPostcards, activityPostcards, onSave, onDeletePostcard, onBackToCalendar }: { demo: boolean; guestMode: boolean; publicMode: boolean; adminOnly: boolean; spaceId: string; userId: string; travelPostcards: LoveTravelPostcard[]; activityPostcards: LoveProgress[]; onSave: (photoPath: string, caption: string, demoPhotoUrl?: string) => Promise<void>; onDeletePostcard: (id: string) => Promise<void>; onBackToCalendar: () => void }) {
  const total = travelPostcards.length + activityPostcards.length
  const canDownload = !demo && !guestMode && !publicMode
  return (
    <section className="postcards-section">
      <div className="postcards-heading"><div><p className="eyebrow">POSTALES DESDE ESPAÑA</p><h2>Un álbum de <em>pequeños momentos</em></h2><p>Fotos del viaje y recuerdos guardados en las actividades.</p></div><span className="album-counter"><Camera size={16} aria-hidden="true" /> {total} {total === 1 ? 'postal' : 'postales'}</span></div>
      <TravelPostcardUploader demo={demo} guestMode={guestMode} publicMode={publicMode} spaceId={spaceId} userId={userId} onSave={onSave} />
      {travelPostcards.length > 0 && <div className="postcards-group"><h3>Postales del viaje <span>{travelPostcards.length}</span></h3><div className="postcard-grid">{travelPostcards.filter((item) => item.photo_url).map((item) => <article className="postcard" key={item.id}><div className="postcard-image"><img src={item.photo_url ?? ''} alt="Foto guardada como postal del viaje" loading="lazy" /><span>DEL VIAJE · {new Date(item.created_at).toLocaleDateString('es-ES')}</span></div><div className="postcard-copy"><strong>Un recuerdo de España</strong>{item.caption && <p>{item.caption}</p>}{item.user_id === userId && item.owner_seen_at && <span className="owner-seen-inline" role="status">Ya lo vi</span>}{adminOnly ? <PostcardActions postcardId={item.id} photoPath={item.photo_path} caption={item.caption} createdAt={item.created_at} onDeletePostcard={onDeletePostcard} /> : canDownload && <div className="postcard-actions"><PostcardDownloadButton photoPath={item.photo_path} eyebrow="Un recuerdo de España" caption={item.caption?.trim() || 'Un recuerdo de España'} createdAt={item.created_at} label="Descargar postal y comentario" ariaLabel="Descargar postal del viaje y su comentario" /></div>}</div></article>)}</div></div>}
      {activityPostcards.length > 0 && <div className="postcards-group"><h3>Fotos de las actividades <span>{activityPostcards.length}</span></h3><div className="postcard-grid">{activityPostcards.map((item) => { const day = loveDays.find((entry) => entry.day === item.day_index); return <article className="postcard" key={`${item.user_id}-${item.day_index}`}><div className="postcard-image"><img src={item.photo_url ?? ''} alt={`Postal del día ${item.day_index}${day ? `: ${day.title}` : ''}`} loading="lazy" /><span>{String(item.day_index).padStart(2, '0')} · {day?.date}</span></div><div className="postcard-copy"><strong>{day?.title ?? 'Un recuerdo vuestro'}</strong>{item.answer && <p>{item.answer}</p>}{item.user_id === userId && item.owner_seen_at && <span className="owner-seen-inline" role="status">Ya lo vi</span>}{canDownload && item.photo_path && <div className="postcard-actions"><PostcardDownloadButton photoPath={item.photo_path} eyebrow={`DÍA ${String(item.day_index).padStart(2, '0')} · ${day?.date ?? ''}`} caption={item.answer?.trim() || day?.title || 'Un recuerdo vuestro'} createdAt={item.completed_at} filenamePrefix={`recuerdo-${String(item.day_index).padStart(2, '0')}`} ariaLabel={`Descargar foto de ${day?.title ?? `el día ${item.day_index}`}`} /></div>}</div></article> })}</div></div>}
      {total === 0 && <div className="empty-album"><div className="empty-album-icon"><Camera size={24} aria-hidden="true" /></div><h3>El álbum empieza con una foto</h3><p>{publicMode ? 'Todavía no hay postales compartidas en este calendario.' : 'Sube una postal del viaje o guarda una foto en cualquiera de las actividades; ambas aparecerán aquí para volver a ellas.'}</p><button type="button" className="secondary-button" onClick={onBackToCalendar}>Volver al calendario <ArrowRight size={15} aria-hidden="true" /></button></div>}
    </section>
  )
}

function GiftTile({ day, locked, completed, seenLabel, opening, countdown, onOpen }: { day: LoveDay; locked: boolean; completed: boolean; seenLabel: string | null; opening: boolean; countdown: string | null; onOpen: () => void }) {
  const seasonalClass = ({
    24: 'gift-tile-christmas',
    25: 'gift-tile-gold',
    31: 'gift-tile-midnight',
    32: 'gift-tile-newyear',
  } as Record<number, string>)[day.day] ?? ''
  const dayClass = `gift-tile ${day.kind === 'birthday' ? 'gift-tile-gold' : ''} ${seasonalClass} ${locked ? 'gift-tile-locked' : ''} ${completed ? 'gift-tile-completed' : ''} ${opening ? 'gift-tile-opening' : ''}`
  return (
    <button type="button" className={dayClass} onClick={onOpen} disabled={locked || opening} aria-busy={opening} aria-label={locked ? `Día ${day.day}, ${day.title}. Bloqueado. Se abre en ${countdown ?? 'un momento'}.` : `Día ${day.day}, ${day.title}${completed ? ', completado' : ''}${seenLabel ? `, ${seenLabel}` : ''}. Abrir regalo.`}>
      <span className="gift-tile-top"><span className="gift-day-number">{String(day.day).padStart(2, '0')}</span><span className="gift-status" aria-hidden="true">{locked ? <LockKeyhole size={13} /> : completed ? <Check size={14} /> : <Sparkles size={14} />}</span></span>
      <span className="gift-box" aria-hidden="true"><span className="gift-lid" /><span className="gift-ribbon-piece gift-ribbon-vertical-top" /><span className="gift-ribbon-piece gift-ribbon-vertical-bottom" /><span className="gift-ribbon-piece gift-ribbon-horizontal-left" /><span className="gift-ribbon-piece gift-ribbon-horizontal-right" /><span className="gift-bow"><span className="gift-bow-tail gift-bow-tail-left" /><span className="gift-bow-tail gift-bow-tail-right" /><span className="gift-bow-loop gift-bow-loop-left" /><span className="gift-bow-loop gift-bow-loop-right" /><span className="gift-bow-knot" /></span></span>
      <span className="gift-tile-bottom"><span className="gift-date">{day.date}</span><strong>{day.title}</strong><span className={`gift-kind${locked ? ' gift-countdown' : ''}`}>{locked ? `Se abre en ${countdown ?? 'Calculando…'}` : seenLabel ?? (completed ? 'Guardado en tus recuerdos' : day.label)}</span></span>
      {day.kind === 'birthday' && <span className="birthday-corner" aria-hidden="true">✦</span>}
    </button>
  )
}

function LoadingScreen() {
  return <main className="loading-screen"><span className="loading-heart"><Heart size={22} fill="currentColor" aria-hidden="true" /></span><p className="eyebrow">ABRIENDO VUESTRO UNIVERSO</p><span className="loading-dot" /></main>
}

function GuestInviteScreen({ error = false, onRetry }: { error?: boolean; onRetry?: () => void }) {
  return (
    <main className="setup-scene">
      <section className="setup-card">
        <div className="setup-icon"><Heart fill="currentColor" aria-hidden="true" /></div>
        <p className="eyebrow">UN LUGAR SOLO DE USTEDES</p>
        <h1>{error ? <>Enlace<br /><em>no disponible</em></> : <>Tu rincón<br /><em>te está esperando</em></>}</h1>
        <p className="setup-copy">{error ? 'Este enlace no es válido o fue reemplazado. Pídele a tu pareja que genere uno nuevo.' : 'Abre el enlace privado que te compartieron. Entrarás directamente, sin iniciar sesión ni crear una cuenta.'}</p>
        {error && onRetry && <button className="primary-button auth-submit" type="button" onClick={onRetry}>Volver a intentar <ArrowRight size={16} aria-hidden="true" /></button>}
        <p className="auth-private"><LockKeyhole size={13} aria-hidden="true" /> Tus respuestas y fotos se comparten solo en vuestro espacio.</p>
      </section>
    </main>
  )
}

function NoMembershipAccess() {
  async function changeAccount() {
    await createClient().auth.signOut()
    await mutate('auth-user', null, false)
  }

  return (
    <main className="setup-scene">
      <section className="setup-card">
        <div className="setup-icon"><LockKeyhole aria-hidden="true" /></div>
        <p className="eyebrow">CALENDARIO PRIVADO</p>
        <h1>Esta cuenta<br /><em>no tiene acceso</em></h1>
        <p className="setup-copy">El calendario está reservado para las dos cuentas autorizadas. Inicia sesión con una de ellas o pide al propietario una invitación privada.</p>
        <button className="primary-button auth-submit" type="button" onClick={() => void changeAccount()}>Cambiar de cuenta <ArrowRight size={16} aria-hidden="true" /></button>
      </section>
    </main>
  )
}

function OwnerAccessDenied() {
  async function changeAccount() {
    await createClient().auth.signOut()
    await mutate('auth-user', null, false)
  }

  return (
    <main className="setup-scene">
      <section className="setup-card">
        <div className="setup-icon"><LockKeyhole aria-hidden="true" /></div>
        <p className="eyebrow">PANEL PRIVADO</p>
        <h1>Panel privado<br /><em>solo del propietario</em></h1>
        <p className="setup-copy">Tu cuenta puede usar el calendario compartido, guardar fotos y completar actividades desde el acceso normal.</p>
        <a className="primary-button auth-submit" href="/login">Abrir calendario compartido <ArrowRight size={16} aria-hidden="true" /></a>
        <button className="signout-button" type="button" onClick={() => void changeAccount()}>Cambiar de cuenta <ArrowRight size={16} aria-hidden="true" /></button>
      </section>
    </main>
  )
}

function MessageScreen({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return <main className="auth-scene"><section className="setup-card"><div className="setup-icon"><Heart fill="currentColor" aria-hidden="true" /></div><h1>{title}</h1><p className="setup-copy">{message}</p><button className="primary-button auth-submit" onClick={onRetry}>Volver a intentar <ArrowRight size={16} aria-hidden="true" /></button></section></main>
}
