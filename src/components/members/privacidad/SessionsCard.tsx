'use client'

import { useState, type ReactNode } from 'react'

import { authPost } from '@/lib/members/client/auth-api'

import { askSignOut } from '@/components/progress-sync/askSignOut'
import { PremiumLock, type MemberPlan } from '@/components/members/premium/PremiumLock'
import { DesktopIcon, LineIcon, PhoneIcon } from '@/components/members/row-icons'

import { Dialog } from './Dialog'
import { privacidadStrings } from './strings'

const s = privacidadStrings.sessions

export type SessionRow = {
  id: string
  device: string
  /** El icono: teléfono (o tableta) u ordenador. */
  kind: 'phone' | 'desktop'
  lastActive: string
  current: boolean
}

type Phase = 'idle' | 'pending' | 'failed' | 'not-sent'

/**
 * Las sesiones abiertas y «Cerrar sesión en todos». La lista llega hecha del servidor: solo
 * lleva el dispositivo y la fecha, nunca el token de una sesión. No hay cierre sesión a sesión
 * (DESIGN.md): un solo botón, con su confirmación. Sin Premium, el candado en línea dice que el
 * límite de dispositivos es de la cuenta gratis.
 */
export function SessionsCard({
  sessions,
  plan,
  limit,
}: {
  sessions: SessionRow[]
  plan: MemberPlan
  /** Cuántos dispositivos tiene la cuenta gratis (`freeSessionLimit`). */
  limit: number
}) {
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  // La pregunta por el progreso que quedó fuera de la cuenta, encima de la confirmación.
  const [question, setQuestion] = useState<ReactNode>(null)

  async function signOutAll() {
    setPhase('pending')
    // Igual que «Cerrar sesión» de la cabecera (PROG-7): primero se envía el progreso y se borra
    // el del navegador; si no se pudo enviar, no se sale.
    const ready = await import('@/lib/progress-sync/signout').then(
      (m) => m.beforeSignOut({ ask: () => askSignOut(setQuestion) }),
      () => true,
    )
    if (ready === 'cancelled') return setPhase('idle')
    if (!ready) return setPhase('not-sent')
    const result = await authPost('/revoke-sessions', {})
    if (!result.ok && result.status !== 401) return setPhase('failed')
    // La página cambia de dueño: se vuelve a cargar desde el inicio.
    window.location.replace('/')
  }

  const busy = phase === 'pending'
  const close = () => {
    if (busy) return
    setOpen(false)
    setPhase('idle')
  }

  return (
    <section className="mb-card mb-acc-card" aria-labelledby="priv-sesiones">
      <h2 className="mb-h2" id="priv-sesiones">
        {s.title}
      </h2>
      <p className="mb-copy">{s.intro}</p>
      <p className="mb-copy">{plan === 'premium' ? s.leadPremium : s.leadFree(limit)}</p>
      {sessions.length > 0 ? (
        <ul className="mb-sessions" aria-label={s.listLabel}>
          {sessions.map((session) => (
            <li className="mb-session" key={session.id}>
              <LineIcon>{session.kind === 'phone' ? <PhoneIcon /> : <DesktopIcon />}</LineIcon>
              <span className="mb-session__main">
                <strong>{session.device}</strong>
                <span>{s.lastActive(session.lastActive)}</span>
              </span>
              {session.current && <span className="mb-tag">{s.current}</span>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-copy">{s.empty}</p>
      )}
      {plan !== 'premium' && <PremiumLock>{s.lock}</PremiumLock>}
      <div className="mb-actions">
        <button type="button" className="mb-btn mb-btn--secondary" onClick={() => setOpen(true)}>
          {s.signOutAll}
        </button>
      </div>

      <Dialog open={open} onClose={close} titleId="priv-todos-t" busy={busy}>
        <div className="mb-dialog__in">
          <h2 className="mb-dialog__title" id="priv-todos-t">
            {s.dialogTitle}
          </h2>
          <p className="mb-copy">{s.dialogBody}</p>
          {phase === 'not-sent' && (
            <p className="mb-field__error" role="alert">
              {s.progressNotSent}
            </p>
          )}
          {phase === 'failed' && (
            <p className="mb-field__error" role="alert">
              {s.failed}
            </p>
          )}
          <div className="mb-dialog__act">
            <button type="button" className="mb-btn mb-btn--ghost" onClick={close} disabled={busy}>
              {s.cancel}
            </button>
            <button
              type="button"
              className="mb-btn mb-btn--primary"
              onClick={signOutAll}
              disabled={busy}
              aria-busy={busy}
            >
              {busy ? s.pending : s.confirm}
            </button>
          </div>
        </div>
      </Dialog>
      {question}
    </section>
  )
}
