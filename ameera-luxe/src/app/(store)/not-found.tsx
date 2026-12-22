import Link from 'next/link'
export default function NotFound() {
  return <div className="wrap grid min-h-[70svh] place-content-center py-32 text-center"><h1 className="display-2">This page has moved on</h1><p className="mx-auto mt-4 max-w-md text-cocoa">The piece may have sold out or the link may be old. The rest of the collection is still here.</p><Link href="/shop" className="btn mx-auto mt-8">See the collection</Link></div>
}
