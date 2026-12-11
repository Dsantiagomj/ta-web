import type { ReactNode } from 'react'

// A diferencia de la layout, la template se vuelve a montar en cada cambio de pestaña: el
// panel entra con `rise` cada vez (members.css, .mb-panel).
export default function CuentaTemplate({ children }: { children: ReactNode }) {
  return <div className="mb-panel">{children}</div>
}
