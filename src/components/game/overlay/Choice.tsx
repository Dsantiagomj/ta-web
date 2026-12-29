import { useId } from 'react'

/** Unos radios en una fila, como los de los ajustes de la ventana (SettingsPanel). */
export function Choice<T extends string>({
  legend,
  value,
  options,
  onPick,
}: {
  legend: string
  /** `null` si no vale ninguna. */
  value: T | null
  options: Record<T, string>
  onPick: (value: T) => void
}) {
  const id = useId()
  return (
    <fieldset className="ovset__g">
      <legend>{legend}</legend>
      <div className="ovset__seg">
        {(Object.entries(options) as [T, string][]).map(([option, label]) => (
          <label key={option}>
            <input
              type="radio"
              name={id}
              checked={value === option}
              onChange={() => onPick(option)}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
