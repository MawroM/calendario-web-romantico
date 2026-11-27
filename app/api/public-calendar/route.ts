import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/guest/server'
import type { LoveProgress, LoveTravelPostcard } from '@/lib/love/types'

export const dynamic = 'force-dynamic'

type PublicSpaceRecord = {
  id: string
  name: string
  guest_user_id: string
}

function publicUserId(userId: string, guestUserId: string) {
  return userId === guestUserId ? 'melissa' : 'owner'
}

export async function GET() {
  const supabase = createServiceClient()
  const { data: spaces, error: spaceError } = await supabase
    .from('love_spaces')
    .select('id,name,guest_user_id')
    .limit(2)

  if (spaceError) return NextResponse.json({ error: 'Could not load public calendar' }, { status: 500 })
  if (!spaces || spaces.length !== 1) {
    return NextResponse.json({ error: 'Public calendar is not configured' }, { status: 503 })
  }

  const space = spaces[0] as PublicSpaceRecord
  const [progressResult, rewardsResult, postcardsResult] = await Promise.all([
    supabase
      .from('love_day_progress')
      .select('space_id,user_id,day_index,completed_at,answer,photo_path,owner_seen_at')
      .eq('space_id', space.id)
      .order('day_index'),
    supabase
      .from('love_reward_ledger')
      .select('user_id,snowflakes')
      .eq('space_id', space.id),
    supabase
      .from('love_travel_postcards')
      .select('id,space_id,user_id,photo_path,caption,created_at,owner_seen_at')
      .eq('space_id', space.id)
      .order('created_at', { ascending: false }),
  ])

  if (progressResult.error || rewardsResult.error || postcardsResult.error) {
    return NextResponse.json({ error: 'Could not load shared memories' }, { status: 500 })
  }

  const signPhoto = async (path: string) => {
    const { data, error } = await supabase.storage.from('couple-moments').createSignedUrl(path, 60 * 60)
    return error ? '' : data.signedUrl
  }

  const progress = await Promise.all(((progressResult.data ?? []) as LoveProgress[]).map(async (item) => ({
    ...item,
    space_id: 'public-calendar',
    user_id: publicUserId(item.user_id, space.guest_user_id),
    photo_path: item.photo_path ? 'shared-photo' : null,
    photo_url: item.photo_path ? await signPhoto(item.photo_path) : undefined,
  })))
  const rewards = (rewardsResult.data ?? []).map((item) => ({
    user_id: publicUserId(item.user_id, space.guest_user_id),
    snowflakes: item.snowflakes,
  }))
  const travelPostcards = await Promise.all(((postcardsResult.data ?? []) as LoveTravelPostcard[]).map(async (item) => ({
    ...item,
    space_id: 'public-calendar',
    user_id: publicUserId(item.user_id, space.guest_user_id),
    photo_path: 'shared-photo',
    photo_url: await signPhoto(item.photo_path),
  })))

  return NextResponse.json({
    userId: 'melissa',
    displayName: 'Melissa',
    space: { id: 'public-calendar', name: space.name, created_by: '' },
    sharedData: { progress, rewards, travelPostcards },
  }, {
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=60' },
  })
}
