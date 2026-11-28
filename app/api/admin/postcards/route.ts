import { NextRequest, NextResponse } from 'next/server'
import { createClient as createAuthClient } from '@/lib/supabase/server'
import { createServiceClient, isSameOrigin } from '@/lib/guest/server'

export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const authClient = await createAuthClient()
  const { data: { user }, error: authError } = await authClient.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let payload: { kind?: unknown; id?: unknown; dayIndex?: unknown; userId?: unknown }
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  if (payload.kind !== 'travel' && payload.kind !== 'activity') {
    return NextResponse.json({ error: 'Invalid postcard type' }, { status: 400 })
  }

  const serviceClient = createServiceClient()
  const { data: space, error: spaceError } = await serviceClient
    .from('love_spaces')
    .select('id')
    .eq('created_by', user.id)
    .maybeSingle()
  if (spaceError) return NextResponse.json({ error: 'Could not find the space' }, { status: 500 })
  if (!space) return NextResponse.json({ error: 'Space not found' }, { status: 404 })

  if (payload.kind === 'travel') {
    if (typeof payload.id !== 'string' || payload.id.length > 100) {
      return NextResponse.json({ error: 'Invalid postcard' }, { status: 400 })
    }
    const { data: postcard, error: readError } = await serviceClient
      .from('love_travel_postcards')
      .select('id,photo_path')
      .eq('id', payload.id)
      .eq('space_id', space.id)
      .maybeSingle()
    if (readError) return NextResponse.json({ error: 'Could not load postcard' }, { status: 500 })
    if (!postcard) return NextResponse.json({ error: 'Postcard not found' }, { status: 404 })

    const { error: deleteError } = await serviceClient
      .from('love_travel_postcards')
      .delete()
      .eq('id', postcard.id)
      .eq('space_id', space.id)
    if (deleteError) return NextResponse.json({ error: 'Could not delete postcard' }, { status: 500 })
    await serviceClient.storage.from('couple-moments').remove([postcard.photo_path])
    return NextResponse.json({ success: true })
  }

  if (!Number.isInteger(payload.dayIndex) || (payload.dayIndex as number) < 1 || (payload.dayIndex as number) > 32
    || typeof payload.userId !== 'string' || !/^[0-9a-f-]{36}$/i.test(payload.userId)) {
    return NextResponse.json({ error: 'Invalid activity postcard' }, { status: 400 })
  }

  const { data: activity, error: activityReadError } = await serviceClient
    .from('love_day_progress')
    .select('photo_path')
    .eq('space_id', space.id)
    .eq('user_id', payload.userId)
    .eq('day_index', payload.dayIndex)
    .maybeSingle()
  if (activityReadError) return NextResponse.json({ error: 'Could not load activity' }, { status: 500 })
  if (!activity?.photo_path) return NextResponse.json({ error: 'Postcard not found' }, { status: 404 })

  const { error: activityDeleteError } = await serviceClient
    .from('love_day_progress')
    .delete()
    .eq('space_id', space.id)
    .eq('user_id', payload.userId)
    .eq('day_index', payload.dayIndex)
  if (activityDeleteError) return NextResponse.json({ error: 'Could not delete postcard' }, { status: 500 })
  await serviceClient.storage.from('couple-moments').remove([activity.photo_path])
  return NextResponse.json({ success: true })
}
