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
  options: { value: string; label: string }[]
}) {
  return (
    <fieldset className="lo-seg" data-seg={kind}>
      <legend className={hiddenLegend ? 'sr-only' : undefined}>{legend}</legend>
      <div className="lo-seg__f">
        {options.map(({ value, label }, index) => (
          <label key={value}>
            <input
              type="radio"
              name={`${idPrefix}${kind}`}
              value={value}
              defaultChecked={index === 0}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
