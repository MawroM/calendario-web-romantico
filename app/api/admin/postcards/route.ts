import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient, isSameOrigin } from '@/lib/guest/server'
import { createClient as createAuthClient } from '@/lib/supabase/server'

type Postcard = {
  id: string
  space_id: string
  user_id: string
  photo_path: string
  caption: string | null
  created_at: string
  owner_seen_at: string | null
}

const imageTypes: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function getOwnedPostcard(id: string, accessToken?: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { response: jsonError('Postal no encontrada', 404) } as const
  }

  const authClient = await createAuthClient()
  const { data: { user }, error: authError } = await authClient.auth.getUser(accessToken)
  if (authError || !user) return { response: jsonError('No autorizado', 401) } as const

  const serviceClient = createServiceClient()
  const { data: postcard, error: postcardError } = await serviceClient
    .from('love_travel_postcards')
    .select('id,space_id,user_id,photo_path,caption,created_at,owner_seen_at')
    .eq('id', id)
    .maybeSingle()
  if (postcardError) return { response: jsonError('No pudimos abrir la postal', 500) } as const
  if (!postcard) return { response: jsonError('Postal no encontrada', 404) } as const

  const { data: space, error: spaceError } = await serviceClient
    .from('love_spaces')
    .select('id,created_by')
    .eq('id', postcard.space_id)
    .maybeSingle()
  if (spaceError) return { response: jsonError('No pudimos verificar el espacio', 500) } as const
  if (!space || space.created_by !== user.id) return { response: jsonError('Postal no encontrada', 404) } as const

  const expectedPath = `${postcard.space_id}/${postcard.user_id}/travel-`
  if (!postcard.photo_path.startsWith(expectedPath) || postcard.photo_path.includes('..') || postcard.photo_path.includes('\\')) {
    return { response: jsonError('Postal no válida', 400) } as const
  }

  return { serviceClient, postcard: postcard as Postcard } as const
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character)
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id') ?? ''
  const accessToken = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  const owned = await getOwnedPostcard(id, accessToken)
  if ('response' in owned) return owned.response

  const { postcard, serviceClient } = owned
  const { data: image, error: imageError } = await serviceClient.storage
    .from('couple-moments')
    .download(postcard.photo_path)
  if (imageError || !image) return jsonError('No pudimos descargar la foto', 404)

  const extension = postcard.photo_path.split('.').pop()?.toLowerCase() ?? ''
  const contentType = imageTypes[extension] ?? 'image/jpeg'
  const imageData = Buffer.from(await image.arrayBuffer()).toString('base64')
  const date = new Date(postcard.created_at)
  const dateLabel = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('es-ES', { dateStyle: 'long' })
  const caption = escapeHtml(postcard.caption?.trim() || 'Un recuerdo de España')
  const safeDate = escapeHtml(dateLabel)
  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Postal de España${dateLabel ? ` · ${safeDate}` : ''}</title>
<style>
  *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f3eee3;padding:24px;color:#263b31;font-family:Georgia,'Times New Roman',serif}.postcard{width:min(100%,760px);overflow:hidden;border:1px solid #d8c9a9;background:#fffdf7;box-shadow:0 18px 54px #23392b20}.postcard img{display:block;width:100%;max-height:72vh;object-fit:contain;background:#1d2a24}.copy{padding:25px clamp(20px,6vw,48px) 32px}.eyebrow{margin:0 0 10px;color:#8b7447;font:700 10px/1.4 Arial,sans-serif;letter-spacing:.16em;text-transform:uppercase}.copy p:last-child{margin:0;color:#394a40;font-size:clamp(18px,3vw,25px);line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}.date{margin:14px 0 0;color:#8b8d80;font:11px/1.5 Arial,sans-serif}@media print{body{min-height:auto;background:#fff;padding:0}.postcard{width:100%;border:0;box-shadow:none}.postcard img{max-height:68vh}}
</style>
</head>
<body>
<main class="postcard">
<img src="data:${contentType};base64,${imageData}" alt="Foto de la postal del viaje">
<div class="copy"><p class="eyebrow">Un recuerdo de España</p><p>${caption}</p>${safeDate ? `<p class="date">${safeDate}</p>` : ''}</div>
</main>
</body>
</html>`
  const filenameDate = Number.isNaN(date.getTime()) ? 'postal' : `postal-${date.toISOString().slice(0, 10)}`

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filenameDate}.html"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Solicitud no permitida', 403)

  let body: { id?: unknown }
  try {
    body = await request.json()
  } catch {
    return jsonError('Solicitud no válida', 400)
  }
  if (typeof body.id !== 'string') return jsonError('Postal no encontrada', 404)

  const accessToken = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  const owned = await getOwnedPostcard(body.id, accessToken)
  if ('response' in owned) return owned.response

  const { postcard, serviceClient } = owned
  const storage = serviceClient.storage.from('couple-moments')
  const { data: file, error: downloadError } = await storage.download(postcard.photo_path)
  if (downloadError || !file) return jsonError('No pudimos preparar el borrado de la foto', 500)

  const { error: storageError } = await storage.remove([postcard.photo_path])
  if (storageError) return jsonError('No pudimos borrar la foto', 500)

  const { data: deleted, error: deleteError } = await serviceClient
    .from('love_travel_postcards')
    .delete()
    .eq('id', postcard.id)
    .eq('space_id', postcard.space_id)
    .select('id')
    .maybeSingle()

  if (deleteError || !deleted) {
    await storage.upload(postcard.photo_path, file, { contentType: file.type || imageTypes[postcard.photo_path.split('.').pop()?.toLowerCase() ?? ''] || 'image/jpeg', upsert: true })
    return jsonError('No pudimos borrar la postal', 500)
  }

  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
}
