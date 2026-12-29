import { Emblem } from '@/components/brand/Emblem'
import { isCharacterHead } from '@/lib/site/character-head'

/** La imagen de la cuenta en la cabecera; con Premium, un aro. */
export function Avatar({ src, ring }: { src: string | null; ring: boolean }) {
  const head = isCharacterHead(src)
  const classes = ['acct-av']
  if (head) classes.push('acct-av--head')
  if (ring) classes.push('acct-av--ring')
  return (
    <span className={classes.join(' ')}>
      {src ? (
        // La cabeza del personaje, la imagen subida o la del proveedor: ni next/image ni tamaños.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" referrerPolicy="no-referrer" />
      ) : (
        <Emblem variant="simple" size={26} />
      )}
    </span>
  )
}
