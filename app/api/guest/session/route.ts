import { NextResponse } from 'next/server'
import { getGuestContext } from '@/lib/guest/server'

export async function GET() {
  const context = await getGuestContext()
  if (!context) return NextResponse.json({ error: 'Invalid or revoked invite' }, { status: 401 })

  return NextResponse.json({
    userId: context.userId,
    displayName: 'Melissa',
    space: {
      id: context.space.id,
      name: context.space.name,
      created_by: context.space.created_by,
    },
  }, { headers: { 'Cache-Control': 'private, no-store' } })
}
