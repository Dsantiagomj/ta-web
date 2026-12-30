import { StaticImg } from '@/components/site/StaticImg'
import type { City } from '@/lib/guides/city-lists'

/**
 * Un selector de pocas opciones, con botones de opción nativos: lo que cambia lo cambia el CSS
 * según el marcado (:has con data-seg, achievement-page.pcss), sin JavaScript.
 */
export function Segments({
  kind,
  idPrefix,
  legend,
  hiddenLegend = false,
  options,
}: {
  kind: 'via' | 'ver'
  idPrefix: string
  legend: string
  hiddenLegend?: boolean
  /** Con ciudad, el botón lleva su escudo y su color. */
  options: { value: string; label: string; city?: City }[]
}) {
  return (
    <fieldset
      className="lo-seg"
      data-seg={kind}
      data-cities={options.some(({ city }) => city) ? '' : undefined}
    >
      <legend className={hiddenLegend ? 'sr-only' : undefined}>{legend}</legend>
      <div className="lo-seg__f">
        {options.map(({ value, label, city }, index) => (
          <label key={value} data-city={city}>
            <input
              type="radio"
              name={`${idPrefix}${kind}`}
              value={value}
              defaultChecked={index === 0}
            />
            <span>
              {city && (
                <StaticImg src={`/img/game/ciudades/${city}.webp`} width={128} height={128} />
              )}
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
