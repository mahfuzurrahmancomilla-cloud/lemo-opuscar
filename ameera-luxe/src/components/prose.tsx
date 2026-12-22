import { Fragment } from 'react'
/** Renders the tiny subset of Markdown used by editable pages: "## heading", "- list", "1. list" and paragraphs. */
export function Prose({ text }: { text: string }) {
  return <div className="space-y-5 text-lg leading-relaxed [&_h2]:mt-12 [&_h2]:font-serif [&_h2]:text-2xl">{text.trim().split(/\n{2,}|\n(?=## )|(?<=^## .*)\n/m).map((b, i) => {
    const lines = b.trim().split('\n')
    if (b.startsWith('## ')) return <h2 key={i}>{b.slice(3)}</h2>
    if (lines.every((l) => l.startsWith('- '))) return <ul key={i} className="list-disc space-y-1 pl-6">{lines.map((l) => <li key={l}>{l.slice(2)}</li>)}</ul>
    if (lines.every((l) => /^\d+\. /.test(l))) return <ol key={i} className="list-decimal space-y-1 pl-6">{lines.map((l) => <li key={l}>{l.replace(/^\d+\. /, '')}</li>)}</ol>
    return <p key={i}>{lines.map((l, k) => <Fragment key={k}>{k > 0 && <br />}{l}</Fragment>)}</p>
  })}</div>
}
