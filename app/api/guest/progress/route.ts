import { NextRequest, NextResponse } from 'next/server'
import { getGuestContext, isGuestPhotoPath, isSameOrigin } from '@/lib/guest/server'

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const context = await getGuestContext()
  if (!context) return NextResponse.json({ error: 'Invalid or revoked invite' }, { status: 401 })

  let body: { day?: unknown; answer?: unknown; photoPath?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const day = Number(body.day)
  if (!Number.isInteger(day) || day < 1 || day > 32) {
    return NextResponse.json({ error: 'Invalid day' }, { status: 400 })
  }
  if (typeof body.answer !== 'string' || body.answer.length > 2000) {
    return NextResponse.json({ error: 'Invalid answer' }, { status: 400 })
  }
  if (body.photoPath != null && !isGuestPhotoPath(body.photoPath, context)) {
    return NextResponse.json({ error: 'Invalid photo' }, { status: 400 })
  }

  const { data: existing, error: readError } = await context.supabase
    .from('love_day_progress')
    .select('completed_at,photo_path')
    .eq('space_id', context.space.id)
    .eq('user_id', context.userId)
    .eq('day_index', day)
    .maybeSingle()
  if (readError) return NextResponse.json({ error: 'Could not save progress' }, { status: 500 })

  const { error } = await context.supabase.from('love_day_progress').upsert({
    space_id: context.space.id,
    user_id: context.userId,
    day_index: day,
    answer: body.answer.trim() || null,
    photo_path: body.photoPath ?? existing?.photo_path ?? null,
    completed_at: existing?.completed_at ?? null,
  }, { onConflict: 'space_id,user_id,day_index' })

  if (error) return NextResponse.json({ error: 'Could not save progress' }, { status: 500 })
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
}
