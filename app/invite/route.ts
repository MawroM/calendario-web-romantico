import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient, guestCookieName, hashGuestToken } from '@/lib/guest/server'

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') ?? ''
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return invalidInvite(request)
  }

  const supabase = createServiceClient()
  const { data: space, error } = await supabase
    .from('love_spaces')
    .select('id')
    .eq('guest_access_token_hash', hashGuestToken(token))
    .maybeSingle()

  if (error || !space) return invalidInvite(request)

  const response = NextResponse.redirect(new URL('/guest', request.url))
  response.cookies.set(guestCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  })
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('Referrer-Policy', 'no-referrer')
  return response
}

function invalidInvite(request: NextRequest) {
  const response = NextResponse.redirect(new URL('/guest?link=invalid', request.url))
  response.cookies.delete(guestCookieName)
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('Referrer-Policy', 'no-referrer')
  return response
}
