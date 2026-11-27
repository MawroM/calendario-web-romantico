import { NextResponse } from 'next/server'
import type { LoveProgress, LoveTravelPostcard } from '@/lib/love/types'
import { getGuestContext } from '@/lib/guest/server'

export async function GET() {
  const context = await getGuestContext()
  if (!context) return NextResponse.json({ error: 'Invalid or revoked invite' }, { status: 401 })

  const [progressResult, rewardsResult, postcardsResult] = await Promise.all([
    context.supabase
      .from('love_day_progress')
      .select('space_id,user_id,day_index,completed_at,answer,photo_path,owner_seen_at')
      .eq('space_id', context.space.id)
      .order('day_index'),
    context.supabase
      .from('love_reward_ledger')
      .select('user_id,snowflakes')
      .eq('space_id', context.space.id),
    context.supabase
      .from('love_travel_postcards')
      .select('id,space_id,user_id,photo_path,caption,created_at,owner_seen_at')
      .eq('space_id', context.space.id)
      .order('created_at', { ascending: false }),
  ])

  if (progressResult.error || rewardsResult.error || postcardsResult.error) {
    return NextResponse.json({ error: 'Could not load shared memories' }, { status: 500 })
  }

  const signPhoto = async (path: string) => {
    const { data, error } = await context.supabase.storage.from('couple-moments').createSignedUrl(path, 60 * 60)
    return error ? '' : data.signedUrl
  }

  const progress = await Promise.all(((progressResult.data ?? []) as LoveProgress[]).map(async (item) => ({
    ...item,
    photo_url: item.photo_path ? await signPhoto(item.photo_path) : undefined,
  })))
  const travelPostcards = await Promise.all(((postcardsResult.data ?? []) as LoveTravelPostcard[]).map(async (item) => ({
    ...item,
    photo_url: await signPhoto(item.photo_path),
  })))

  return NextResponse.json({
    progress,
    rewards: rewardsResult.data ?? [],
    travelPostcards,
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}
