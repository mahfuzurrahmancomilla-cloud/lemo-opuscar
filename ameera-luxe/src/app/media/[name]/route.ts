import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { UPLOADS } from '@/lib/storage'
/** Serves uploads kept on this server's own disk. Not used when Supabase Storage is configured. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params
  if (!/^[a-f0-9]{24}\.(webp|glb)$/.test(name)) return new Response('Not found', { status: 404 })
  try {
    const b = await readFile(join(UPLOADS, name))
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': name.endsWith('webp') ? 'image/webp' : 'model/gltf-binary', 'Cache-Control': 'public, max-age=31536000, immutable' } })
  } catch { return new Response('Not found', { status: 404 }) }
}
