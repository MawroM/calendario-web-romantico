import { NextRequest, NextResponse } from 'next/server'
import { getGuestContext, isGuestPhotoPath, isSameOrigin } from '@/lib/guest/server'

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const context = await getGuestContext()
  if (!context) return NextResponse.json({ error: 'Invalid or revoked invite' }, { status: 401 })

  let body: { photoPath?: unknown; caption?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  if (!isGuestPhotoPath(body.photoPath, context) || !String(body.photoPath).includes('/travel-')) {
    return NextResponse.json({ error: 'Invalid photo' }, { status: 400 })
  }
  if (typeof body.caption !== 'string' || body.caption.length > 500) {
    return NextResponse.json({ error: 'Invalid caption' }, { status: 400 })
  }

  const { error } = await context.supabase.from('love_travel_postcards').insert({
    space_id: context.space.id,
    user_id: context.userId,
    photo_path: body.photoPath,
    caption: body.caption.trim() || null,
  })
  if (error) return NextResponse.json({ error: 'Could not save postcard' }, { status: 500 })
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
}
