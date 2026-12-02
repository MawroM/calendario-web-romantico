import { NextRequest, NextResponse } from 'next/server'
import { isSameOrigin } from '@/lib/guest/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { data: membership, error: membershipError } = await supabase
    .from('love_space_members')
    .select('space_id')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle()
  if (membershipError) return NextResponse.json({ error: 'invite_unavailable' }, { status: 500 })
  if (!membership) return NextResponse.json({ error: 'space_not_found' }, { status: 404 })

  const { data: inviteCode, error: inviteError } = await supabase.rpc('create_love_invite', {
    p_space_id: membership.space_id,
  })
  if (inviteError) {
    const isFull = inviteError.message.toLowerCase().includes('space is full')
    return NextResponse.json({ error: isFull ? 'space_full' : 'invite_unavailable' }, { status: isFull ? 409 : 500 })
  }
  if (typeof inviteCode !== 'string' || !/^[a-f0-9]{32,128}$/i.test(inviteCode)) {
    return NextResponse.json({ error: 'invite_unavailable' }, { status: 500 })
  }

  const inviteUrl = new URL('/login', request.url)
  inviteUrl.searchParams.set('invite', inviteCode)
  return NextResponse.json({ url: inviteUrl.toString() }, { headers: { 'Cache-Control': 'no-store' } })
}
