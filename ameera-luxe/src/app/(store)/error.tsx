'use client'
export default function Error({ reset }: { reset: () => void }) {
  return <div className="wrap grid min-h-[70svh] place-content-center py-32 text-center"><h1 className="display-3">Something went wrong on our side</h1><p className="mx-auto mt-3 max-w-md text-mauve">Your bag is safe. Please try again in a moment.</p><button className="btn mx-auto mt-8" onClick={reset}>Try again</button></div>
}
