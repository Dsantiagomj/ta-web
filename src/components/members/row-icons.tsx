// Los iconos de las filas de /cuenta (S8): trazo de 1.75 en `currentColor`, dentro de un
// cuadrado redondeado (`.mb-line__icon`). Son decorativos: la fila ya dice qué es.
import type { ReactNode } from 'react'

function Stroke({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="mb-stroke" focusable="false">
      {children}
    </svg>
  )
}

export function MailIcon() {
  return (
    <Stroke>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </Stroke>
  )
}

export function LockIcon() {
  return (
    <Stroke>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </Stroke>
  )
}

export function PencilIcon() {
  return (
    <Stroke>
      <path d="M15.5 4.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
      <path d="m13.5 6.5 3 3" />
    </Stroke>
  )
}

export function DesktopIcon() {
  return (
    <Stroke>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16.5V20" />
    </Stroke>
  )
}

export function PhoneIcon() {
  return (
    <Stroke>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </Stroke>
  )
}

export function DownloadIcon() {
  return (
    <Stroke>
      <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" />
    </Stroke>
  )
}

/** El cuadrado redondeado de la izquierda de una fila. */
export function LineIcon({ children, brand }: { children: ReactNode; brand?: 'discord' }) {
  return (
    <span className={brand ? `mb-line__icon mb-line__icon--${brand}` : 'mb-line__icon'}>
      {children}
    </span>
  )
}
