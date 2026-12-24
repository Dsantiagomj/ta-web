import Link from 'next/link'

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
    cta: 'Ver Premium',
  },
  premium: { name: 'Premium', tag: 'Activo', cta: 'Ver Premium' },
  lapsed: { name: 'Gratis', tag: 'Premium terminado', cta: 'Volver a Premium' },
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
 */
export function PlanCard({ plan, devices }: { plan: MemberPlan; devices: number }) {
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
  const copy = s[plan === 'free' ? 'free' : plan]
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
        {plan === 'free' && <p className="mb-plan__line">{s.free.line}</p>}
        <div className="mb-actions">
          <Link
            className={`mb-btn ${plan === 'premium' ? 'mb-btn--secondary' : 'mb-btn--primary'}`}
            href={PREMIUM_HREF}
          >
            {copy.cta}
          </Link>
        </div>
      </Card>
    </>
  )
}
