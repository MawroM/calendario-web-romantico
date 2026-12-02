import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

function safeLoginDestination(value: string | null) {
  if (!value) return '/login'

  try {
    const destination = new URL(value, 'https://local.invalid')
    if (destination.origin !== 'https://local.invalid' || destination.pathname !== '/login') return '/login'
    const inviteCode = destination.searchParams.get('invite')
    if (!inviteCode) return '/login'
    if (!/^[a-f0-9]{32,128}$/i.test(inviteCode)) return '/login'
    return `/login?invite=${encodeURIComponent(inviteCode)}`
  } catch {
    return '/login'
  }
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  const destination = safeLoginDestination(request.nextUrl.searchParams.get('next'))

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL(destination, request.nextUrl.origin))
  }

  return NextResponse.redirect(new URL('/login?auth=error', request.nextUrl.origin))
}
