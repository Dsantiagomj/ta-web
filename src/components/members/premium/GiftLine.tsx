// El regalo de Navidad contado en una línea. Quien la pinta decide si toca (src/lib/members/gift.ts):
// aquí no se mira la fecha, para que el servidor y el navegador digan lo mismo.
import { giftStrings } from '@/lib/members/gift'

export function GiftLine({ where }: { where: Exclude<keyof typeof giftStrings, 'label'> }) {
  return (
    <p className="mb-gift">
      <strong>{giftStrings.label}</strong> {giftStrings[where]}
    </p>
  )
}
