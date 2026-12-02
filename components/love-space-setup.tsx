'use client'

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Heart, KeyRound, Sparkles } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { mutate } from 'swr'

type Props = { userId: string; displayName: string; inviteCode?: string }
type Mode = 'create' | 'join'

export function LoveSpaceSetup({ userId, displayName, inviteCode: guestInviteCode }: Props) {
  const [mode, setMode] = useState<Mode>(guestInviteCode ? 'join' : 'create')
  const [spaceName, setSpaceName] = useState('Nuestro pequeño universo')
  const [inviteCode, setInviteCode] = useState(guestInviteCode ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const attemptedAutoJoin = useRef(false)

  const joinInvitedSpace = useCallback(async () => {
    if (!guestInviteCode || busy) return
    setBusy(true)
    setError(null)
    const { error: joinError } = await createClient().rpc('join_love_space', { p_invite_code: guestInviteCode })
    if (joinError) {
      setError('No pudimos abrir esta invitación. Pídele a tu pareja que te comparta el enlace de nuevo.')
      setBusy(false)
      return
    }
    const url = new URL(window.location.href)
    url.searchParams.delete('invite')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
    await mutate(['love-space', userId])
    setBusy(false)
  }, [busy, guestInviteCode, userId])

  useEffect(() => {
    if (!guestInviteCode || attemptedAutoJoin.current) return
    attemptedAutoJoin.current = true
    void joinInvitedSpace()
  }, [guestInviteCode, joinInvitedSpace])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nativeEvent = event.nativeEvent as SubmitEvent & { isComposing?: boolean; keyCode?: number }
    if (nativeEvent.isComposing || nativeEvent.keyCode === 229) return
    setBusy(true)
    setError(null)
    const supabase = createClient()

    if (mode === 'create') {
      const code = crypto.randomUUID().replaceAll('-', '')
      const { error: createError } = await supabase.rpc('create_love_space', { p_name: spaceName.trim(), p_invite_code: code })
      if (createError) setError('No pudimos crear el espacio. Comprueba el nombre e inténtalo de nuevo.')
    } else {
      const { error: joinError } = await supabase.rpc('join_love_space', { p_invite_code: inviteCode.trim() })
      if (joinError) {
        setError(joinError.message.includes('space is full') ? 'Este espacio ya tiene dos personas.' : 'No encontramos una invitación válida. Revisa el código y prueba otra vez.')
      }
    }

    await mutate(['love-space', userId])
    setBusy(false)
  }

  if (guestInviteCode) {
    return (
      <main className="setup-scene">
        <section className="setup-card">
          <div className="setup-icon"><Heart fill="currentColor" aria-hidden="true" /></div>
          <p className="eyebrow">UN LUGAR SOLO DE USTEDES</p>
          <h1>Tu rincón<br /><em>ya te espera</em></h1>
          <p className="setup-copy">{error ?? (busy ? 'Estamos añadiendo tu cuenta al calendario compartido…' : 'Tu cuenta está lista. Estamos preparando vuestro calendario.')}</p>
          {error && <button className="primary-button auth-submit" type="button" onClick={() => void joinInvitedSpace()}>Volver a intentar <ArrowRight size={16} aria-hidden="true" /></button>}
          <p className="auth-private"><Sparkles size={13} aria-hidden="true" /> Invitación de un solo uso para las dos cuentas.</p>
        </section>
      </main>
    )
  }

  return (
    <main className="setup-scene">
      <section className="setup-card">
        <div className="setup-icon"><Heart fill="currentColor" aria-hidden="true" /></div>
        <p className="eyebrow">UN LUGAR SOLO DE USTEDES</p>
        <h1>Hola, {displayName || 'amor'}<br /><em>¿empezamos?</em></h1>
        <p className="setup-copy">Crea vuestro espacio privado y comparte la invitación con tu pareja, o únete con el código que te haya enviado.</p>
        <div className="setup-switch" role="tablist" aria-label="Configurar el espacio">
          <button type="button" role="tab" aria-selected={mode === 'create'} className={mode === 'create' ? 'is-active' : ''} onClick={() => { setMode('create'); setError(null) }}>Crear espacio</button>
          <button type="button" role="tab" aria-selected={mode === 'join'} className={mode === 'join' ? 'is-active' : ''} onClick={() => { setMode('join'); setError(null) }}>Tengo un código</button>
        </div>
        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'create' ? (
            <label className="love-field"><span>Nombre de vuestro espacio</span><div className="field-wrap"><Heart size={16} aria-hidden="true" /><input value={spaceName} onChange={(event) => setSpaceName(event.target.value)} maxLength={60} required /></div></label>
          ) : (
            <label className="love-field"><span>Código de invitación</span><div className="field-wrap"><KeyRound size={16} aria-hidden="true" /><input value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} autoCapitalize="none" autoCorrect="off" placeholder="Pega aquí el código" minLength={32} required /></div></label>
          )}
          {error && <p className="form-feedback form-error" role="alert">{error}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? 'Preparando…' : mode === 'create' ? 'Crear nuestro espacio' : 'Unirme al espacio'}<ArrowRight size={16} aria-hidden="true" /></button>
        </form>
        <p className="auth-private"><Sparkles size={13} aria-hidden="true" /> El enlace es privado y admite solo dos cuentas.</p>
      </section>
    </main>
  )
}
