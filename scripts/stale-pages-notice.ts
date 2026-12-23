// El aviso de los scripts que escriben contenido público: lo escrito no se ve en las páginas que
// el servidor ya guardó (AGENTS.md, Revalidate on publish). Cada uno llama a
// noticeStalePagesOnExit() antes de arrancar Payload; tests/unit/stale-pages-notice.test.ts falla
// si uno nuevo no lo hace.
import { pagesLeftStale } from '@/lib/site/stale-pages'

export const STALE_PAGES_NOTICE =
  'Aviso: las páginas que el sitio ya tenía guardadas siguen con el contenido anterior; un ' +
  'script no puede caducarlas. Cambian con un redeploy del servicio web (reiniciarlo no basta: ' +
  'conserva las páginas guardadas) o cuando caduquen, en un día.'

interface Options {
  onExit?: (listener: () => void) => void
  log?: (message: string) => void
}

/**
 * Al terminar el proceso, también si falla a medias, avisa de que hace falta un redeploy, solo si
 * se guardó algo que se ve en la web: ni en seco, ni sin cambios, ni si todo fueron borradores.
 */
export function noticeStalePagesOnExit({
  onExit = (listener) => process.once('exit', listener),
  log = console.log,
}: Options = {}): void {
  onExit(() => {
    if (pagesLeftStale()) log(STALE_PAGES_NOTICE)
  })
}
