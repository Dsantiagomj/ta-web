import Link from 'next/link'
import type { ReactNode } from 'react'

import { landscape, npc, placeArt, type Npc, type SceneArt } from '@/components/home/scene-art'
import { PREMIUM_HREF, type MemberPlan } from '@/components/members/premium/PremiumLock'
import { premiumFeatures } from '@/components/premium/premium-strings'
import { ArrowIcon } from '@/components/site/icons'
import { StaticImg } from '@/components/site/StaticImg'

import { CutArt } from '../room/CutArt'
import { suscripcionStrings as s } from './suscripcion-strings'
import './suscripcion.css'

function Tick() {
  return (
    <svg className="mb-stroke mb-tag__tick" viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}

/** Tres de los que podrías tener. */
const PARTY = ['sram-hombre', 'xelor-mujer', 'sadida-hombre']

const PartyArt = () =>
  PARTY.map((who) => (
    <StaticImg key={who} src={`/img/game/cuerpos/${who}.avif`} width={92} height={92} />
  ))

const DevicesArt = () => (
  <svg className="mb-stroke" viewBox="0 0 64 48">
    <rect x="4" y="6" width="38" height="25" rx="3" />
    <path d="M16 41h14M23 31v10" />
    <rect className="mb-plan__near" x="46" y="16" width="14" height="26" rx="3" />
    <path d="M52 37h2" />
  </svg>
)

/** Una página con el hueco de un anuncio. */
const AdsArt = () => (
  <svg className="mb-stroke" viewBox="0 0 64 48">
    <rect x="8" y="6" width="48" height="34" rx="4" />
    <path d="M8 15h48M16 24h18M16 31h12" />
    <rect x="40" y="21" width="10" height="13" rx="2" strokeDasharray="4 4" />
  </svg>
)

/** Un dato del plan: el de hoy y, sin Premium, el que tendría con él. */
function Fact({
  title,
  art,
  now,
  premium,
}: {
  title: string
  art: ReactNode
  now: string | null
  premium: string
}) {
  return (
    <li className="mb-plan__fact">
      <span className="mb-plan__art" aria-hidden="true">
        {art}
      </span>
      <h3>{title}</h3>
      <p>
        {now && (
          <>
            <span>{now}</span>
            <span className="sr-only">{s.withPremium}</span>
            <ArrowIcon />
          </>
        )}
        <em>{premium}</em>
      </p>
    </li>
  )
}

const PLACES: { feature: keyof typeof premiumFeatures; art?: [place: SceneArt, who: Npc] }[] = [
  { feature: 'planner', art: [placeArt('paso-1'), 'crunchidor'] },
  // El suyo es tu propio merkasako, con quien juegas.
  { feature: 'import' },
  { feature: 'overlay', art: [landscape('xelorium'), 'chonayu'] },
  { feature: 'offline', art: [landscape('astrub'), 'fallanster'] },
]

/**
 * La pestaña «Suscripción»: el plan con sus datos y algo de lo que abre Premium. `devices` es el
 * límite de la cuenta gratis (`freeSessionLimit`). Con Premium terminado no hay fecha de fin: la
 * cuenta aún no la guarda. `support` es cómo se consigue (KofiSupport), si se puede: va
 * justo debajo, así que sobra el botón a /premium.
 */
export function PlanCard({
  plan,
  devices,
  importArt,
  support,
}: {
  plan: MemberPlan
  devices: number
  importArt: ReactNode
  support?: ReactNode
}) {
  const copy = s[plan]
  const today = (value: string) => (plan === 'premium' ? null : value)
  return (
    <>
      <section className="mb-plan" data-plan={plan} aria-labelledby="plan-h">
        <div className="mb-plan__head">
          <h2 id="plan-h">
            <small>
              {s.title}
              <span className="sr-only">: </span>
            </small>
            {copy.name}
          </h2>
          <span className={`mb-tag ${plan === 'premium' ? 'mb-tag--ok' : 'mb-tag--line'}`}>
            {plan === 'premium' && <Tick />}
            {copy.tag}
          </span>
        </div>
        <ul className="mb-plan__facts">
          <Fact
            title={s.facts.characters}
            art={<PartyArt />}
            now={today(plan === 'lapsed' ? s.values.readOnly : s.values.one)}
            premium={s.values.upToCharacters}
          />
          <Fact
            title={s.facts.devices}
            art={<DevicesArt />}
            now={today(String(devices))}
            premium={s.values.allDevices}
          />
          <Fact
            title={s.facts.ads}
            art={<AdsArt />}
            now={today(s.values.yes)}
            premium={s.values.none}
          />
        </ul>
        {'line' in copy && (
          <div className="mb-plan__foot">
            <p>{support ? copy.supported : copy.line}</p>
            {!support && (
              <Link className="mb-btn mb-btn--primary" href={PREMIUM_HREF}>
                {copy.cta}
              </Link>
            )}
          </div>
        )}
      </section>
      {support}
      <section className="mb-part" aria-labelledby="plan-more">
        <div className="mb-part__head">
          <h2 className="mb-h2" id="plan-more">
            {copy.more}
          </h2>
          <Link className="mb-part__all" href={PREMIUM_HREF}>
            {s.all}
          </Link>
        </div>
        <ul className="mb-extras">
          {PLACES.map(({ feature, art }) => {
            const { name, hint } = premiumFeatures[feature]
            return (
              <li key={feature} className="mb-extra">
                {art ? (
                  <CutArt
                    place={art[0]}
                    sizes="(min-width: 40rem) 18rem, 14rem"
                    npc={npc(art[1]).src}
                  />
                ) : (
                  importArt
                )}
                <div>
                  <h3>{name}</h3>
                  <p>{hint}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </>
  )
}
