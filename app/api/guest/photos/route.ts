import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getGuestContext, isGuestPhotoPath, isSameOrigin } from '@/lib/guest/server'

const allowedTypes: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}
const maxBytes = 10 * 1024 * 1024

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const context = await getGuestContext()
  if (!context) return NextResponse.json({ error: 'Invalid or revoked invite' }, { status: 401 })

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: 'Invalid upload' }, { status: 400 })
  }

  const file = formData.get('file')
  const kind = formData.get('kind')
  const dayValue = formData.get('day')
  if (!(file instanceof File) || !allowedTypes[file.type] || file.size < 1 || file.size > maxBytes) {
    return NextResponse.json({ error: 'Unsupported image' }, { status: 400 })
  }

  let prefix: string
  if (kind === 'travel') {
    prefix = 'travel'
  } else if (kind === 'day') {
    const day = Number(dayValue)
    if (!Number.isInteger(day) || day < 1 || day > 32) {
      return NextResponse.json({ error: 'Invalid day' }, { status: 400 })
    }
    prefix = `day-${day}`
  } else {
    return NextResponse.json({ error: 'Invalid photo type' }, { status: 400 })
  }

  const path = `${context.space.id}/${context.userId}/${prefix}-${randomUUID()}.${allowedTypes[file.type]}`
  const { error: uploadError } = await context.supabase.storage
    .from('couple-moments')
    .upload(path, file, { contentType: file.type, upsert: false })
  if (uploadError) return NextResponse.json({ error: 'Could not upload photo' }, { status: 500 })

  const { data: signedUrl, error: signError } = await context.supabase.storage
    .from('couple-moments')
    .createSignedUrl(path, 60 * 60)
  if (signError || !signedUrl) {
    await context.supabase.storage.from('couple-moments').remove([path])
    return NextResponse.json({ error: 'Could not prepare photo' }, { status: 500 })
  }

  return NextResponse.json({ photoPath: path, photoUrl: signedUrl.signedUrl }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const context = await getGuestContext()
  if (!context) return NextResponse.json({ error: 'Invalid or revoked invite' }, { status: 401 })

  let body: { photoPath?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  if (!isGuestPhotoPath(body.photoPath, context)) {
    return NextResponse.json({ error: 'Invalid photo' }, { status: 400 })
  }

  const { error } = await context.supabase.storage.from('couple-moments').remove([body.photoPath])
  if (error) return NextResponse.json({ error: 'Could not remove photo' }, { status: 500 })
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
}
