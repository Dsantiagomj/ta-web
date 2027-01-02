import type { MemberPlan } from '@/components/members/premium/PremiumLock'
import { SUPPORT_TIERS } from '@/lib/support/rules'

/** «29 de enero de 2027», con la hora de España, como el fin del regalo de Navidad. */
const day = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'Europe/Madrid' })

/** «4 €» y «30 días»: lo que da cada importe (src/lib/support/rules.ts). */
const TIMES: Record<(typeof SUPPORT_TIERS)[number]['days'], string> = {
  30: '30 días',
  90: '3 meses',
  180: '6 meses',
  365: '12 meses',
}
export const supportTiers = SUPPORT_TIERS.map(({ cents, days }) => ({
  days,
  amount: `${cents / 100} €`,
  time: TIMES[days],
}))

// Los textos de cómo se consigue Premium: con una donación en Ko-fi.
export const supportStrings = {
  title: {
    free: 'Cómo tener Premium',
    lapsed: 'Cómo volver a Premium',
    premium: 'Suma más días',
  } satisfies Record<MemberPlan, string>,
  lead: 'Una donación a Torre en Ko-fi te da Premium. Según el importe:',
  until: (end: Date) =>
    `Tu Premium va hasta el ${day.format(end)}. Cada donación en Ko-fi suma más tiempo, según el importe:`,
  code: 'Pega este código en el mensaje de tu donación, así sabemos que es tuya:',
  copy: 'Copiar',
  copyLabel: 'Copiar el código',
  copied: 'Código copiado',
  failed: 'No se pudo copiar. Selecciónalo y cópialo a mano.',
  cta: 'Ir a Ko-fi',
  hint: 'Si donas con el correo de tu cuenta, también vale sin el código.',
} as const
