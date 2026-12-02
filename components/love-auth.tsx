'use client'

import { FormEvent, useEffect, useState } from 'react'
import { ArrowRight, Heart, LockKeyhole, Mail, Sparkles } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { mutate } from 'swr'

type AuthMode = 'signin' | 'signup'

function friendlyAuthError(error: unknown) {
  const issue = error as { code?: string; status?: number }
  if (issue.code === 'weak_password') return 'Elige una contraseña un poco más segura.'
  if (issue.code === 'email_address_invalid') return 'Revisa el correo; necesitamos una dirección válida.'
  if (issue.code === 'email_address_not_authorized') return 'No pudimos enviar el mensaje a ese correo. Prueba con otra dirección.'
  if (issue.code === 'email_not_confirmed') return 'Confirma tu correo desde el mensaje que te enviamos y vuelve a entrar.'
  if (issue.code === 'over_email_send_rate_limit' || issue.status === 429) return 'Hubo demasiados intentos. Espera un momento y vuelve a probar.'
  if (issue.code === 'invalid_credentials') return 'El correo o la contraseña no coinciden.'
  if (issue.code === 'invite_required') return 'Para crear una cuenta necesitas la invitación privada.'
  return 'No pudimos completar el acceso. Inténtalo de nuevo en un momento.'
}

export function LoveAuth({ onDemo, inviteCode }: { onDemo?: () => void; inviteCode?: string }) {
  const [mode, setMode] = useState<AuthMode>('signin')
  const safeInviteCode = inviteCode && /^[a-f0-9]{32,128}$/i.test(inviteCode) ? inviteCode : null
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('auth') === 'error') {
      setError('No pudimos confirmar el acceso. Abre otra vez el enlace que recibiste por correo.')
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nativeEvent = event.nativeEvent as SubmitEvent & { isComposing?: boolean; keyCode?: number }
    if (nativeEvent.isComposing || nativeEvent.keyCode === 229) return
    setBusy(true)
    setError(null)
    setMessage(null)
    const supabase = createClient()

    try {
      if (mode === 'signup') {
        if (!safeInviteCode) throw Object.assign(new Error('invite_required'), { code: 'invite_required' })
        const redirectUrl = new URL(process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`)
        redirectUrl.searchParams.set('next', `/login?invite=${safeInviteCode}`)
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: redirectUrl.toString(),
            data: { display_name: name.trim() },
          },
        })
        if (signUpError) throw signUpError
        if (data.session?.user) {
          await mutate('auth-user', data.session.user)
        } else {
          setMessage('Te enviamos un enlace para confirmar tu correo. Después volverás a la invitación para entrar al calendario.')
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (signInError) throw signInError
        await mutate('auth-user', data.user)
      }
    } catch (issue) {
      setError(friendlyAuthError(issue))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-scene">
      <div className="auth-snow auth-snow-one" aria-hidden="true">✳</div>
      <div className="auth-snow auth-snow-two" aria-hidden="true">✳</div>
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand-mark"><Heart fill="currentColor" aria-hidden="true" /></div>
        <p className="eyebrow">UN PEQUEÑO UNIVERSO PARA DOS</p>
        <h1 id="auth-title">32 días más<br /><em>cerca de ti</em></h1>
        <p className="auth-lede">Una sorpresa cada día, aunque nos separen kilómetros.</p>
        {safeInviteCode ? (
          <>
            <p className="auth-invite-note" role="note">Tu pareja te ha enviado una invitación. Inicia sesión con tu correo o crea la cuenta para unirte al calendario compartido.</p>
            <div className="auth-switch" role="tablist" aria-label="Acceso">
              <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'is-active' : ''} onClick={() => { setMode('signin'); setError(null); setMessage(null) }}>Entrar</button>
              <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'is-active' : ''} onClick={() => { setMode('signup'); setError(null); setMessage(null) }}>Crear cuenta</button>
            </div>
          </>
        ) : (
          <p className="auth-invite-note" role="note">Inicia sesión con una de las dos cuentas autorizadas. El registro solo está disponible mediante una invitación privada.</p>
        )}
        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <label className="love-field">
              <span>¿Cómo te llamas?</span>
              <div className="field-wrap"><Heart size={16} aria-hidden="true" /><input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Tu nombre" maxLength={50} required /></div>
            </label>
          )}
          <label className="love-field">
            <span>Correo electrónico</span>
            <div className="field-wrap"><Mail size={16} aria-hidden="true" /><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="tu@correo.com" required /></div>
          </label>
          <label className="love-field">
            <span>Contraseña</span>
            <div className="field-wrap"><LockKeyhole size={16} aria-hidden="true" /><input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} placeholder="Al menos 8 caracteres" required /></div>
          </label>
          {error && <p className="form-feedback form-error" role="alert">{error}</p>}
          {message && <p className="form-feedback form-success" role="status">{message}</p>}
          <button className="primary-button auth-submit" type="submit" disabled={busy}>
            {busy ? 'Un momento…' : mode === 'signin' ? 'Entrar a nuestro universo' : 'Crear mi cuenta'}
            <Sparkles size={16} aria-hidden="true" />
          </button>
        </form>
        {onDemo && <button type="button" className="demo-entry-button" onClick={onDemo}>Explorar una demo desbloqueada <ArrowRight size={15} aria-hidden="true" /></button>}
        <p className="auth-private"><LockKeyhole size={13} aria-hidden="true" /> Solo las dos cuentas invitadas pueden ver este espacio.</p>
      </section>
      <p className="auth-footer">Hecho con cariño, para que la distancia pese un poquito menos.</p>
    </main>
  )
}
