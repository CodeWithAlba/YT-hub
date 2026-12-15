import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Hoja que sube desde abajo (en ordenador, centrada).
 *  El fondo no se mueve mientras está abierta y se cierra deslizando hacia abajo. */
export function Sheet({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const start = useRef<number | null>(null)
  const [dy, setDy] = useState(0)

  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', on)
    // Bloquear el fondo (también en iPhone)
    const y = window.scrollY
    const b = document.body.style
    const prev = { position: b.position, top: b.top, left: b.left, right: b.right, overflow: b.overflow }
    Object.assign(b, { position: 'fixed', top: `-${y}px`, left: '0', right: '0', overflow: 'hidden' })
    return () => {
      window.removeEventListener('keydown', on)
      Object.assign(b, prev)
      window.scrollTo(0, y)
    }
  }, [onClose])

  const onStart = (e: React.TouchEvent) => {
    // Solo arrastra si la hoja está arriba del todo
    start.current = (ref.current?.scrollTop ?? 0) <= 0 ? e.touches[0].clientY : null
  }
  const onMove = (e: React.TouchEvent) => {
    if (start.current === null) return
    const d = e.touches[0].clientY - start.current
    setDy(d > 0 ? d : 0)
  }
  const onEnd = () => {
    if (dy > 110) onClose()
    setDy(0); start.current = null
  }

  return (
    <div className="sheet-back" onClick={onClose} style={{ opacity: dy ? Math.max(0.35, 1 - dy / 400) : 1 }}>
      <div ref={ref} className="sheet" role="dialog" aria-modal="true" aria-label={label}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onStart} onTouchMove={onMove} onTouchEnd={onEnd}
        style={{ transform: dy ? `translateY(${dy}px)` : undefined, transition: dy ? 'none' : 'transform .2s ease-out' }}>
        <button className="grab" onClick={onClose} aria-label="Cerrar" />
        {children}
      </div>
    </div>
  )
}
