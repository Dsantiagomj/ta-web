/* eslint-disable @next/next/no-img-element -- arte decorativo con tamaño fijo, sin el optimizador
   de Next (como la columna de arte de /entrar) */
import { Card } from '@/components/ui/Card'
import astrub from '@/components/members/entrar/art/astrub-1200.webp'
import { ENTRAR, withNext } from '@/components/members/entrar/links'
import { PREMIUM_HREF } from '@/components/members/premium/PremiumLock'
import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'
import { Disclosure } from '@/components/ui/Disclosure'
import { PREMIUM_PROFILE_LIMIT } from '@/lib/members/client/character'
import { giftStrings } from '@/lib/members/gift'

import { GiftWindow } from './GiftWindow'
import './premium-page.css'
import { premiumStrings as s } from './premium-strings'

function Tick({ label }: { label?: string }) {
  return (
    <svg
      className="pr-tick"
      viewBox="0 0 24 24"
      aria-label={label}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
    >
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}

const HOW_HREF = '/cuenta/suscripcion'

/** Cómo se consigue Premium; se hace en «Suscripción», que pide entrar. */
function HowCard() {
  return (
    <Card as="section" className="pr__soon" aria-labelledby="how-t">
      <div className="pr__soon-head">
        <h2 id="how-t">{s.how.title}</h2>
      </div>
      <p>{s.how.text}</p>
      <div className="pr__actions">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion) */}
        <a className="pr__btn" href={HOW_HREF}>
          {s.how.cta}
        </a>
      </div>
    </Card>
  )
}

/** «Muy pronto», con las donaciones apagadas: lo que dice la página sin regalo. */
function SoonCard({ discordUrl }: { discordUrl: string }) {
  return (
    <Card as="section" className="pr__soon" aria-labelledby="soon-t">
      <div className="pr__soon-head">
        <h2 id="soon-t">{s.soon.title}</h2>
        <span className="pr__tag">{s.soon.tag}</span>
      </div>
      <p>{s.soon.text}</p>
      <div className="pr__actions">
        <a className="pr__btn" href={discordUrl} {...NEW_TAB}>
          {s.soon.cta}
          <NewTabNote />
        </a>
      </div>
    </Card>
  )
}

/** El regalo de Navidad: `new` a quien no ha entrado, `mine` a quien ya tiene Premium. */
function GiftCard({
  who,
  discordUrl,
  donations = false,
}: {
  who: 'new' | 'mine'
  discordUrl: string
  donations?: boolean
}) {
  const id = `gift-${who}-t`
  return (
    <Card as="section" className={`pr__soon pr__soon--${who}`} aria-labelledby={id}>
      <div className="pr__soon-head">
        <h2 id={id}>{s.gift[who]}</h2>
      </div>
      <p className="pr__gift">
        <strong>{giftStrings.label}</strong> {giftStrings.premium}
      </p>
      {who === 'new' && (
        <div className="pr__actions">
          <a className="pr__btn" href={withNext(ENTRAR.signUp, PREMIUM_HREF)}>
            {s.gift.signUp}
          </a>
          <a className="pr__btn2" href={withNext(ENTRAR.signIn, PREMIUM_HREF)}>
            {s.gift.signIn}
          </a>
        </div>
      )}
      {donations ? (
        <p className="pr__later">
          {s.gift.laterHow}{' '}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga entera a propósito (DESIGN.md, Motion) */}
          <a href={HOW_HREF}>{s.gift.how}</a>
        </p>
      ) : (
        <p className="pr__later">
          {s.gift.later}{' '}
          <a href={discordUrl} {...NEW_TAB}>
            {s.soon.cta}
            <NewTabNote />
          </a>
        </p>
      )}
    </Card>
  )
}

/**
 * /premium (DESIGN.md, Account and Premium components). Es la misma para todos (ISR): el servidor
 * nunca sabe quién mira. Con el regalo de Navidad abierto lleva las tres tarjetas, y el CSS enseña
 * la que toca. Con las donaciones encendidas (`donations`), cómo se consigue en lugar de «Muy pronto».
 * `freeDevices` y `discordUrl` llegan de la configuración y de los ajustes del sitio.
 */
export function PremiumPage({
  discordUrl,
  freeDevices,
  giftEnds,
  donations = false,
}: {
  discordUrl: string
  freeDevices: number
  /** El fin del regalo de Navidad, si sigue abierto (src/lib/members/gift.ts). */
  giftEnds?: Date
  donations?: boolean
}) {
  const usual = donations ? <HowCard /> : <SoonCard discordUrl={discordUrl} />
  return (
    <main className="pr" id="contenido" aria-labelledby="pr-title">
      <div className="pr__hero" aria-hidden="true">
        <img src={astrub.src} alt="" width={astrub.width} height={astrub.height} />
      </div>
      <div className="pr__col">
        <p className="pr__eyebrow">{s.eyebrow}</p>
        <h1 className="pr__title" id="pr-title">
          {s.title}
        </h1>
        <p className="pr__lead">{s.lead}</p>

        {giftEnds ? (
          <GiftWindow endsAt={giftEnds.toISOString()}>
            <GiftCard who="new" discordUrl={discordUrl} donations={donations} />
            <GiftCard who="mine" discordUrl={discordUrl} donations={donations} />
            {usual}
          </GiftWindow>
        ) : (
          usual
        )}

        <section className="pr__sec" aria-labelledby="cmp-t">
          <h2 className="pr__h2" id="cmp-t">
            {s.compare.title}
          </h2>
          <Card className="pr__cmp" role="table" aria-label={s.compare.label}>
            <div className="pr__row pr__row--head" role="row">
              <span role="columnheader" />
              <span role="columnheader">{s.compare.free}</span>
              <span role="columnheader" className="pr__prem">
                {s.compare.premium}
              </span>
            </div>
            {s.compare.rows(freeDevices, PREMIUM_PROFILE_LIMIT).map((row) => (
              <div
                className={row.words ? 'pr__row pr__row--words' : 'pr__row'}
                role="row"
                key={row.name}
              >
                <span role="rowheader">
                  <strong>{row.name}</strong>
                  {row.hint && <small>{row.hint}</small>}
                </span>
                <span role="cell">{row.free}</span>
                <span role="cell" className="pr__prem">
                  {row.premium ?? <Tick label={s.compare.included} />}
                </span>
              </div>
            ))}
          </Card>
        </section>

        <section className="pr__sec" aria-labelledby="inc-t">
          <h2 className="pr__h2" id="inc-t">
            {s.includes.title}
          </h2>
          <div className="pr__inc">
            <Card as="article" className="pr__card">
              <h3>{s.includes.profiles.title}</h3>
              <p>{s.includes.profiles.text}</p>
            </Card>
            <Card as="article" className="pr__card">
              <h3>{s.includes.anywhere.title}</h3>
              <p>{s.includes.anywhere.text}</p>
            </Card>
          </div>
        </section>

        <section className="pr__note pr__sec" role="note" aria-labelledby="dev-t">
          <strong id="dev-t">{s.devices.title(freeDevices)}</strong>
          <p>{s.devices.text(freeDevices)}</p>
        </section>

        <section className="pr__sec" aria-labelledby="free-t">
          <h2 className="pr__h2" id="free-t">
            {s.free.title}
          </h2>
          <ul className="pr__ticks">
            {s.free.items.map((item) => (
              <li key={item}>
                <Tick />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <section className="pr__sec" aria-labelledby="faq-t">
          <h2 className="pr__h2" id="faq-t">
            {s.faq.title}
          </h2>
          <div className="pr__faq">
            {[donations ? s.faq.renews : s.faq.soon, ...s.faq.items].map((item) => (
              <Disclosure key={item.q} summary={item.q}>
                <p>{item.a}</p>
              </Disclosure>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
