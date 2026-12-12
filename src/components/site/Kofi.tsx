import { SocialIcon } from './icons'
import { NEW_TAB, NewTabNote } from './NewTab'

/** El botón del Ko-fi flotante: la taza y el título del pie de Torre (solo la taza en el móvil). */
export function KofiFab({ url, label }: { url: string; label: string }) {
  return (
    <a className="kofi-fab" href={url} {...NEW_TAB}>
      <SocialIcon name="kofi" />
      <span className="kofi-fab__t">{label}</span>
      <NewTabNote />
    </a>
  )
}

/**
 * El Ko-fi flotante, abajo a la derecha de todo el sitio, con el enlace y el título del pie de
 * «Ajustes del sitio». Va justo antes del pie, pegado (sticky) al borde de abajo de la
 * pantalla: baja con ella por toda la página y, cuando llega el pie, donde está el grande, se
 * queda encima de él y se desvanece. Todo en CSS (site.css, que ya trae la cabecera: importarlo
 * aquí partía la hoja en una quinta): ni una línea de JavaScript.
 */
export function KofiFloat({ url, label }: { url: string; label: string }) {
  return (
    <div className="kofi-dock">
      <KofiFab url={url} label={label} />
    </div>
  )
}
