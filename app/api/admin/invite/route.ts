import { randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createAuthClient } from '@/lib/supabase/server'
import { createServiceClient, hashGuestToken, isSameOrigin } from '@/lib/guest/server'

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const authClient = await createAuthClient()
  const { data: { user }, error: authError } = await authClient.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const serviceClient = createServiceClient()
  const { data: space, error: spaceError } = await serviceClient
    .from('love_spaces')
    .select('id')
    .eq('created_by', user.id)
    .maybeSingle()
  if (spaceError) return NextResponse.json({ error: 'Could not find the space' }, { status: 500 })
  if (!space) return NextResponse.json({ error: 'Space not found' }, { status: 404 })

  const token = randomBytes(32).toString('hex')
  const { error: updateError } = await serviceClient
    .from('love_spaces')
    .update({ guest_access_token_hash: hashGuestToken(token) })
    .eq('id', space.id)
  if (updateError) return NextResponse.json({ error: 'Could not create invite' }, { status: 500 })

  const inviteUrl = new URL('/invite', 'https://calendario-web-melissa.vercel.app')
  inviteUrl.searchParams.set('token', token)
  return NextResponse.json({ url: inviteUrl.toString() }, { headers: { 'Cache-Control': 'no-store' } })
}
