import type { ReactNode } from 'react'

import { Ambience } from '@/components/site/Ambience'
import { StaticImg } from '@/components/site/StaticImg'
import { CITY_NAMES, type City } from '@/lib/guides/city-lists'

/**
 * El panel de una ciudad en el texto (DESIGN.md, City lists): el escudo de la ciudad (los
 * objetos Escudo bontariano y Escudo brakmariano del juego, iconos 82182 y 82183 de DofusDB),
 * su nombre, su lista de misiones con los enlaces en su color y, detrás, su ambiente.
 */
export function CityList({ city, children }: { city: City; children: ReactNode }) {
  const shield = `/img/game/ciudades/${city}.webp`
  return (
    <div className={`city-list city-list--${city}`}>
      <Ambience demo />
      <StaticImg className="city-list__mark" src={shield} width={128} height={128} />
      <p className="city-list__name">
        <StaticImg className="city-list__emblem" src={shield} width={128} height={128} />
        {CITY_NAMES[city]}
      </p>
      {children}
    </div>
  )
}
