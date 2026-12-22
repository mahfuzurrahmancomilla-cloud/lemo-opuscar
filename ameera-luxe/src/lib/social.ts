import 'server-only'
export type Post = { image: string; href: string; alt: string }
/** Live posts when INSTAGRAM_ACCESS_TOKEN is set. Returns null otherwise, or if Instagram is unreachable. */
export async function instagram(): Promise<Post[] | null> {
  const t = process.env.INSTAGRAM_ACCESS_TOKEN
  if (!t) return null
  try {
    const r = await fetch(`https://graph.instagram.com/me/media?fields=caption,media_type,media_url,thumbnail_url,permalink&limit=6&access_token=${encodeURIComponent(t)}`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) })
    if (!r.ok) return null
    const { data } = (await r.json()) as { data: { caption?: string; media_type: string; media_url: string; thumbnail_url?: string; permalink: string }[] }
    return data.map((m) => ({ image: m.media_type === 'VIDEO' ? (m.thumbnail_url ?? m.media_url) : m.media_url, href: m.permalink, alt: m.caption?.slice(0, 120) ?? 'Instagram post' }))
  } catch { return null }
}
