import { parseAdScript } from './networks'
import { adsStrings as s } from './strings'

// Las reglas de los campos de texto de «Publicidad»: las mismas en el servidor (validate del
// campo) y en el navegador (src/components/admin/ValidatedTextField.tsx).

/** El script de una red: una dirección https o la etiqueta <script src> que da la red. */
export function validateAdScript(value: unknown): true | string {
  const parsed = parseAdScript(typeof value === 'string' ? value : '')
  return 'problem' in parsed ? s.script.problems[parsed.problem] : true
}

/** El panel de la red: vacío, o una dirección https. */
export function validateAdDashboard(value: unknown): true | string {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) return true
  try {
    return new URL(text).protocol === 'https:' ? true : s.dashboard.invalid
  } catch {
    return s.dashboard.invalid
  }
}
