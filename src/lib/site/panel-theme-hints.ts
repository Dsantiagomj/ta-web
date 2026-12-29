import type { NextConfig } from 'next'

const THEME_HINT = 'Sec-CH-Prefers-Color-Scheme'

/** Las tres cabeceras de withPayload: Accept-CH, Critical-CH y Vary, con esa pista de valor. */
const asksTheme = ({ value }: { value: string }) => value === THEME_HINT

/**
 * La pregunta del tema del sistema, solo en el panel. withPayload la pone en todas las rutas
 * para que el panel salga ya en claro u oscuro, y lleva `Critical-CH`: Chrome tira la primera
 * respuesta y pide la página otra vez con la pista. En la web, que decide su modo con un script
 * y no lee esa cabecera, era una ida y vuelta entera antes de pintar nada en cada primera visita
 * (unos 570 ms con el 4G lento del presupuesto).
 */
export function panelThemeHints(config: NextConfig): NextConfig {
  return {
    ...config,
    headers: async () => {
      const rules = (await config.headers?.()) ?? []
      return rules.flatMap((rule) => {
        const hints = rule.headers.filter(asksTheme)
        if (hints.length === 0) return [rule]
        const rest = rule.headers.filter((header) => !asksTheme(header))
        return [
          ...(rest.length > 0 ? [{ ...rule, headers: rest }] : []),
          { ...rule, source: '/admin/:path*', headers: hints },
        ]
      })
    },
  }
}
