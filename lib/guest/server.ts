import 'server-only'

import { createHash } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export const guestCookieName = 'love_guest_access'

export type GuestSpace = {
  id: string
  name: string
  created_by: string
  guest_user_id: string
}

export type GuestContext = {
  supabase: SupabaseClient
  space: GuestSpace
  userId: string
}

export function hashGuestToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function createServiceClient() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase server credentials are not configured')

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export function isSameOrigin(request: Request) {
  const requestUrl = new URL(request.url)
  const expectedOrigins = new Set([requestUrl.origin])
  const expectedHosts = [
    requestUrl.host,
    request.headers.get('host')?.split(',')[0].trim(),
    request.headers.get('x-forwarded-host')?.split(',')[0].trim(),
  ].filter((host): host is string => Boolean(host))

  function matchesExpectedOrigin(value: string) {
    try {
      const origin = new URL(value)
      if (origin.protocol !== 'http:' && origin.protocol !== 'https:') return false
      if (expectedOrigins.has(origin.origin)) return true
      return expectedHosts.some((host) => {
        if (host.split('').some((character) => character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 47 || character.charCodeAt(0) === 63 || character.charCodeAt(0) === 35 || character.charCodeAt(0) === 64 || character.charCodeAt(0) === 92)) return false
        try {
          return new URL(`${origin.protocol}//${host}`).host.toLowerCase() === origin.host.toLowerCase()
        } catch {
          return false
        }
      })
    } catch {
      return false
    }
  }

  const origin = request.headers.get('origin')
  if (origin) return matchesExpectedOrigin(origin)
  const referer = request.headers.get('referer')
  return referer ? matchesExpectedOrigin(referer) : false
}

export function isGuestPhotoPath(path: unknown, context: GuestContext): path is string {
  return typeof path === 'string'
    && path.startsWith(`${context.space.id}/${context.userId}/`)
    && !path.includes('..')
    && !path.includes('\\')
}

export async function getGuestContext(): Promise<GuestContext | null> {
  const token = (await cookies()).get(guestCookieName)?.value
  if (!token || !/^[a-f0-9]{64}$/i.test(token)) return null

  const supabase = createServiceClient()
  const { data: space, error } = await supabase
    .from('love_spaces')
    .select('id,name,created_by,guest_user_id')
    .eq('guest_access_token_hash', hashGuestToken(token))
    .maybeSingle()

  if (error || !space) return null

  const { error: membershipError } = await supabase
    .from('love_space_members')
    .upsert(
      { space_id: space.id, user_id: space.guest_user_id, role: 'member' },
      { onConflict: 'space_id,user_id', ignoreDuplicates: true },
    )

  if (membershipError) throw new Error('Could not establish guest membership')

  return {
    supabase,
    space: space as GuestSpace,
    userId: space.guest_user_id,
  }
}
