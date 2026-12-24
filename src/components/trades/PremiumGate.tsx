import type { ReactNode } from 'react'

import { Lock } from '@/components/board/icons'

import { tradeStrings as s } from './strings'

/** Qué da Premium aquí, y qué se puede hacer sin él. */
export const PremiumGate = ({
  title,
  text,
  children,
}: {
  title: string
  text: string
  children?: ReactNode
}) => (
  <div className="tb-gate">
    <Lock />
    <div>
      <h3>{title}</h3>
      <p>{text}</p>
      <div className="tb-acts">
        {/* Navegación completa: next/link no está en el trozo del panel. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="tb-btn" data-tone="primary" href="/premium">
          {s.premium}
        </a>
        {children}
      </div>
    </div>
  </div>
)
