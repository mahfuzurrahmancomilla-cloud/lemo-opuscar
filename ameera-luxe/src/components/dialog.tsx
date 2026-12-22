'use client'
import { useEffect, useRef, type ReactNode } from 'react'

/** Native dialog: the browser handles focus, Escape and the page behind it. */
export function Dialog({ open, onClose, label, className = '', children }: { open: boolean; onClose: () => void; label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose() }} className={`fixed bg-ivory text-espresso ${className}`}>
      {open && children}
    </dialog>
  )
}
