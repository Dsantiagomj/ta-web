import Link from 'next/link'
import type { ReactNode } from 'react'

import { Card } from '@/components/ui/Card'
import { PREMIUM_HREF, type MemberPlan } from '@/components/members/premium/PremiumLock'
import { PREMIUM_PROFILE_LIMIT } from '@/lib/members/client/character'

import './suscripcion.css'

// Los textos de «Suscripción», copiados del prototipo premium-bloqueos. Nada dice cómo se
// consiguió Premium: solo el plan y lo que da.
const s = {
  title: 'Tu plan',
  free: {
    name: 'Gratis',
    tag: 'Tu plan actual',
    line: 'Premium llega muy pronto: más personajes, todos tus dispositivos, sin anuncios y mucho más.',
    supported:
      'Con Premium tienes más personajes, todos tus dispositivos, la web sin anuncios y mucho más.',
    cta: 'Ver Premium',
  },
  premium: { name: 'Premium', tag: 'Activo', cta: 'Ver Premium' },
  lapsed: {
    name: 'Gratis',
    tag: 'Premium terminado',
    supported:
      'Tu progreso sigue guardado. Al volver, recuperas el control de todos tus personajes.',
    cta: 'Volver a Premium',
  },
  facts: {
    characters: 'Personajes',
    devices: 'Dispositivos a la vez',
    ads: 'Anuncios',
    extra: 'Tus personajes extra',
  },
  values: {
    one: '1',
    upToCharacters: `Hasta ${PREMIUM_PROFILE_LIMIT}`,
    allDevices: 'Todos',
    yes: 'Sí',
    none: 'Ninguno',
    readOnly: 'Se pueden ver, no editar',
  },
} as const

function Tick() {
  return (
    <svg className="mb-stroke mb-tag__tick" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}

/**
 * La pestaña «Suscripción»: el plan con sus datos. `devices` es el límite de la cuenta gratis
 * (`freeSessionLimit`). Con Premium terminado no hay fecha de fin: la cuenta aún no la guarda.
 * `support` es cómo se consigue (KofiSupport), si se puede: va justo debajo y lleva el botón principal.
 */
export function PlanCard({
  plan,
  devices,
  support,
}: {
  plan: MemberPlan
  devices: number
  support?: ReactNode
}) {
  const facts: [string, string][] =
    plan === 'premium'
      ? [
          [s.facts.characters, s.values.upToCharacters],
          [s.facts.devices, s.values.allDevices],
          [s.facts.ads, s.values.none],
        ]
      : plan === 'lapsed'
        ? [
            [s.facts.extra, s.values.readOnly],
            [s.facts.devices, String(devices)],
          ]
        : [
            [s.facts.characters, s.values.one],
            [s.facts.devices, String(devices)],
            [s.facts.ads, s.values.yes],
          ]
  const copy = s[plan]
  const line =
    plan === 'premium' ? null : support ? s[plan].supported : plan === 'free' && s.free.line
  return (
    <>
      <h2 className="mb-h2">{s.title}</h2>
      <Card as="section" className="mb-plan" aria-label={copy.name}>
        <div className="mb-plan__head">
          <h3>{copy.name}</h3>
          {plan === 'premium' ? (
            <span className="mb-tag mb-tag--ok">
              <Tick />
              {copy.tag}
            </span>
          ) : (
            <span className="mb-tag mb-tag--line">{copy.tag}</span>
          )}
        </div>
        <dl className="mb-plan__facts">
          {facts.map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {line && <p className="mb-plan__line">{line}</p>}
        <div className="mb-actions">
          <Link
            className={`mb-btn ${plan === 'premium' || support ? 'mb-btn--secondary' : 'mb-btn--primary'}`}
            href={PREMIUM_HREF}
          >
            {support ? s.free.cta : copy.cta}
          </Link>
        </div>
      </Card>
      {support}
    </>
  )
}
