import { type CSSProperties, useId } from 'react'

import { PREMIUM_HREF, premiumStrings } from '@/components/members/premium/PremiumLock'
import { Picture } from '@/components/ui/Picture'
import { formatCoordinates, splitCoordinates } from '@/lib/guides/coordinates'
import type { OverlayDemo } from '@/lib/guides/overlay-demo'
import { inlineCss } from '@/lib/site/inline-css'

import sheet from './overlay-promo.pcss?raw'
import { gameStrings } from './strings'

const s = gameStrings.overlayPromo

// Dentro del HTML y no en game.css: solo la usan las guías de misión (docs/agents/nextjs.md).
const SHEET = inlineCss(sheet)

const SHOT_SIZES = '(min-width: 64rem) 55vw, calc(100vw - 2rem)'

/** El texto de un paso, con sus coordenadas en negrita: la muestra no se pulsa. */
const StepLine = ({ text }: { text: string }) =>
  splitCoordinates(text).map((part, index) =>
    typeof part === 'string' ? part : <b key={index}>{formatCoordinates(part)}</b>,
  )

/**
 * «Esta guía, encima del juego» (DESIGN.md, Overlay promo): lo que da Premium en una guía, con una
 * ventana de muestra que pasa sus propios pasos sobre una de sus capturas. Es el único mensaje de
 * Premium de la página; `html[data-premium]` lo esconde con CSS.
 */
export function OverlayPromo({ title, demo }: { title: string; demo: OverlayDemo | null }) {
  const heading = useId()
  return (
    <section className="enc" aria-labelledby={heading} data-demo={demo ? '' : undefined}>
      <style href="overlay-promo" precedence="medium">
        {SHEET}
      </style>
      <div className="enc__txt">
        <h2 id={heading}>{s.title}</h2>
        {s.text.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <a className="enc__btn" href={PREMIUM_HREF}>
          {premiumStrings.seePremium}
        </a>
      </div>
      {demo && (
        <div className="enc__game" aria-hidden="true">
          <Picture image={demo.shot} alt="" sizes={SHOT_SIZES} />
          <div
            className="enc__win"
            style={
              Object.fromEntries(
                demo.steps.map(({ number }, index) => [`--enc-${index}`, number / demo.total]),
              ) as CSSProperties
            }
          >
            <p className="enc__title">{title}</p>
            <div className="enc__where">
              {demo.steps.map(({ number }) => (
                <span key={number}>{s.step(number, demo.total)}</span>
              ))}
            </div>
            <div className="enc__bar">
              <span />
            </div>
            <div className="enc__steps">
              {demo.steps.map(({ number, text }) => (
                <p key={number}>
                  <StepLine text={text} />
                </p>
              ))}
            </div>
            <div className="enc__nav">
              <span>{s.previous}</span>
              <span>{s.next}</span>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
