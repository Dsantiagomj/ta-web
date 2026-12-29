'use client'

import { heroMage } from '@/components/home/scene-art'
import { StaticImg } from '@/components/site/StaticImg'
import { breedById, breedImage, type Gender } from '@/lib/members/breeds'
import { characterFigure } from '@/lib/site/character-head'
import type { Theme } from '@/lib/theme/theme'

import { RoomScene } from '../room/RoomScene'
import { welcomeStrings as s } from './welcome-strings'
import './welcome.css'

type Person = { name: string; breedId: number | null; gender: Gender | null }

/**
 * La sala de la primera vez (S3): el merkasako vacío, donde cae el personaje en cuanto se escoge su
 * clase, y Torrente-Arcano, que lo recibe. Es la vista previa del formulario, que ya lo dice todo:
 * no se lee.
 */
export function WelcomeRoom({
  theme,
  premium,
  view = 'bienvenida',
  who,
}: {
  theme: Theme
  premium: boolean
  /** El encuadre: con `oferta`, el personaje ya está creado. */
  view?: 'bienvenida' | 'oferta'
  who: Person
}) {
  const breed = breedById(who.breedId)
  const figure = breed && characterFigure(breedImage(breed, who.gender))
  const name = who.name.trim()
  const step = view === 'oferta' ? 'offer' : !figure ? 'who' : name ? 'hello' : 'name'
  return (
    <div className="mb-hello__room" aria-hidden="true">
      <RoomScene theme={theme} premium={premium} view={view} party={figure ? 1 : 0}>
        <span className="mb-hello__mage">
          {/* Con cada letra del nombre no vuelve a entrar: solo cuando dice otra cosa. */}
          <span key={step} className="mb-room__voice">
            {step === 'who' ? (
              <>
                <span className="mb-hello__long">{s.who}</span>
                <span className="mb-hello__short">{s.whoShort}</span>
              </>
            ) : step === 'hello' ? (
              s.hello(name)
            ) : (
              s[step]
            )}
          </span>
          <StaticImg src={heroMage.src} width={heroMage.width} height={heroMage.height} />
        </span>
        {figure && (
          // Otra clase u otro sexo es otra figura: cae en su sitio.
          <span key={figure} className="mb-room__who mb-hello__who" data-at="0">
            <span className="mb-room__body">
              <StaticImg src={figure} />
            </span>
          </span>
        )}
      </RoomScene>
    </div>
  )
}
