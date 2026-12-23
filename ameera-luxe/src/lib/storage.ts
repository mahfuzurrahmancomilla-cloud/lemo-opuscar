import 'server-only'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'
import sharp from 'sharp'

/** New Supabase secret keys go in the apikey header only; the older service_role keys are also sent as a bearer token. */
export const supabaseHeaders = (key: string): Record<string, string> => (key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` })

export const UPLOADS = resolve(process.cwd(), 'uploads')

async function put(name: string, body: Buffer, type: string): Promise<string> {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env
  if (url && key) {
    const bucket = process.env.SUPABASE_BUCKET ?? 'products'
    const r = await fetch(`${url.replace(/\/+$/, '')}/storage/v1/object/${bucket}/${name}`, { method: 'POST', headers: { ...supabaseHeaders(key), 'Content-Type': type, 'Cache-Control': 'max-age=31536000' }, body: new Uint8Array(body) })
    if (!r.ok) throw new Error(`Image storage refused the file (HTTP ${r.status}). Check the Supabase bucket "${bucket}" exists and is public.`)
    return `${url.replace(/\/+$/, '')}/storage/v1/object/public/${bucket}/${name}`
  }
  if (process.env.VERCEL) throw new Error('Image storage is not set up. Add the SUPABASE_ settings before uploading.')
  await mkdir(UPLOADS, { recursive: true })
  await writeFile(join(UPLOADS, name), body)
  return `/media/${name}`
}

/** Re-encodes every upload, which also strips location data and anything that is not an image. */
export async function saveImage(file: File) {
  if (file.size > 15 * 1024 * 1024) throw new Error(`${file.name} is larger than 15 MB.`)
  const src = sharp(Buffer.from(await file.arrayBuffer()), { failOn: 'error', limitInputPixels: 60_000_000 }).rotate()
  let out
  try { out = await src.resize(1600, 2000, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true }) }
  catch { throw new Error(`${file.name} is not an image we can read. Use JPG, PNG or WebP.`) }
  const { data } = await sharp(out.data).resize(40, 40, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const white = [0, 39, 39 * 40, 40 * 40 - 1].every((i) => Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) > 240)
  const url = await put(`${randomBytes(12).toString('hex')}.webp`, out.data, 'image/webp')
  return { url, width: out.info.width, height: out.info.height, cutout: white }
}

export async function saveModel(file: File) {
  const b = Buffer.from(await file.arrayBuffer())
  if (b.length > 8 * 1024 * 1024) throw new Error('3D models must be under 8 MB.')
  if (b.subarray(0, 4).toString() !== 'glTF') throw new Error('The 3D model must be a .glb file.')
  return put(`${randomBytes(12).toString('hex')}.glb`, b, 'model/gltf-binary')
}
