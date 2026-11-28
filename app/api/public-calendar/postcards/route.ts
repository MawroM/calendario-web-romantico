import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/guest/server'

const allowedTypes: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}
const maxBytes = 10 * 1024 * 1024

type PublicSpace = { id: string; guest_user_id: string }

async function hasValidImageSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (file.type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (file.type === 'image/png') return bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10'
  if (file.type === 'image/webp') return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  return false
}

export async function POST(request: NextRequest) {
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: 'No se pudo leer la postal.' }, { status: 400 })
  }

  const file = formData.get('file')
  const captionValue = formData.get('caption')
  if (!(file instanceof File) || !allowedTypes[file.type] || file.size < 1 || file.size > maxBytes || !(await hasValidImageSignature(file))) {
    return NextResponse.json({ error: 'Elige una imagen JPG, PNG o WebP de hasta 10 MB.' }, { status: 400 })
  }
  if (typeof captionValue !== 'string' || captionValue.length > 500) {
    return NextResponse.json({ error: 'La nota no puede superar los 500 caracteres.' }, { status: 400 })
  }

  const supabase = createServiceClient()
  const { data: spaces, error: spaceError } = await supabase
    .from('love_spaces')
    .select('id,guest_user_id')
    .limit(2)

  if (spaceError || !spaces || spaces.length !== 1) {
    return NextResponse.json({ error: 'El calendario público no está disponible para recibir postales.' }, { status: 503 })
  }

  const space = spaces[0] as PublicSpace
  const { error: membershipError } = await supabase
    .from('love_space_members')
    .upsert(
      { space_id: space.id, user_id: space.guest_user_id, role: 'member' },
      { onConflict: 'space_id,user_id', ignoreDuplicates: true },
    )

  if (membershipError) {
    console.error('[v0] Public postcard membership setup failed:', membershipError.code)
    return NextResponse.json({ error: 'El calendario público no está listo para recibir postales.' }, { status: 503 })
  }

  const photoPath = `${space.id}/${space.guest_user_id}/travel-${randomUUID()}.${allowedTypes[file.type]}`
  const storage = supabase.storage.from('couple-moments')
  const { error: uploadError } = await storage.upload(photoPath, file, { contentType: file.type, upsert: false })
  if (uploadError) return NextResponse.json({ error: 'No pudimos subir la foto. Inténtalo de nuevo.' }, { status: 500 })

  const { error: insertError } = await supabase.from('love_travel_postcards').insert({
    space_id: space.id,
    user_id: space.guest_user_id,
    photo_path: photoPath,
    caption: captionValue.trim() || null,
  })

  if (insertError) {
    await storage.remove([photoPath])
    return NextResponse.json({ error: 'No pudimos guardar la postal. Inténtalo de nuevo.' }, { status: 500 })
  }

  return NextResponse.json({ photoPath }, { headers: { 'Cache-Control': 'no-store' } })
}
