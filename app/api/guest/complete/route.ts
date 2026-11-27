import { NextRequest, NextResponse } from 'next/server'
import { getGuestContext, isSameOrigin } from '@/lib/guest/server'

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const context = await getGuestContext()
  if (!context) return NextResponse.json({ error: 'Invalid or revoked invite' }, { status: 401 })

  let body: { day?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const day = Number(body.day)
  if (!Number.isInteger(day) || day < 1 || day > 32) {
    return NextResponse.json({ error: 'Invalid day' }, { status: 400 })
  }

  const { data: existing, error: readError } = await context.supabase
    .from('love_day_progress')
    .select('answer,photo_path,completed_at')
    .eq('space_id', context.space.id)
    .eq('user_id', context.userId)
    .eq('day_index', day)
    .maybeSingle()
  if (readError) return NextResponse.json({ error: 'Could not complete day' }, { status: 500 })

  const { error: progressError } = await context.supabase.from('love_day_progress').upsert({
    space_id: context.space.id,
    user_id: context.userId,
    day_index: day,
    answer: existing?.answer ?? null,
    photo_path: existing?.photo_path ?? null,
    completed_at: existing?.completed_at ?? new Date().toISOString(),
  }, { onConflict: 'space_id,user_id,day_index' })
  if (progressError) return NextResponse.json({ error: 'Could not complete day' }, { status: 500 })

  const { error: rewardError } = await context.supabase.from('love_reward_ledger').upsert({
    space_id: context.space.id,
    user_id: context.userId,
    day_index: day,
    snowflakes: 1,
  }, { onConflict: 'space_id,user_id,day_index', ignoreDuplicates: true })
  if (rewardError) return NextResponse.json({ error: 'Could not record reward' }, { status: 500 })

  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
}
