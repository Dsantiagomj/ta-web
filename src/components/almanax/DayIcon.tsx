import { Picture } from '@/components/ui/Picture'
import type { AlmanaxDay } from '@/lib/almanax/types'

/** El icono de la ofrenda. Sin él queda su hueco: el nombre va siempre al lado. */
export const DayIcon = ({
  day,
  priority,
}: {
  day: Pick<AlmanaxDay, 'icon'>
  priority?: boolean
}) => (
  <span className="ax-ico" aria-hidden="true">
    {day.icon && <Picture image={day.icon} alt="" priority={priority} sizes="96px" />}
  </span>
)
