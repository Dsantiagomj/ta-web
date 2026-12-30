import type { MemberPlan } from '@/components/members/premium/PremiumLock'

/** «29 de enero de 2027», con la hora de España, como el fin del regalo de Navidad. */
const day = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'Europe/Madrid' })

// Los textos de cómo se consigue Premium: con una donación en Ko-fi.
export const supportStrings = {
  title: {
    free: 'Cómo tener Premium',
    lapsed: 'Cómo volver a Premium',
    premium: 'Suma más días',
  } satisfies Record<MemberPlan, string>,
  lead: 'Una donación a Torre en Ko-fi, desde 3,99 dólares o euros, te da 30 días de Premium.',
  until: (end: Date) =>
    `Tu Premium va hasta el ${day.format(end)}. Cada donación en Ko-fi, desde 3,99 dólares o euros, suma 30 días más.`,
  code: 'Pega este código en el mensaje de tu donación, así sabemos que es tuya:',
  copy: 'Copiar',
  copyLabel: 'Copiar el código',
  copied: 'Código copiado',
  failed: 'No se pudo copiar. Selecciónalo y cópialo a mano.',
  cta: 'Ir a Ko-fi',
  hint: 'Si donas con el correo de tu cuenta, también vale sin el código.',
} as const
