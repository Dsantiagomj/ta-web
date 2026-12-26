import FrontendLayout, {
  generateMetadata as layoutMetadata,
  generateViewport,
} from './(frontend)/layout'
import NotFound from './(frontend)/not-found'
import { notFoundStrings as s } from './(frontend)/strings'

// Dinámica a propósito: el build no tiene base de datos y el menú la lee, y así la respuesta no
// se guarda, ni en el servidor ni en la CDN, por muchas direcciones distintas que se pidan.
export const dynamic = 'force-dynamic'

export { generateViewport }

export async function generateMetadata() {
  return { ...(await layoutMetadata()), title: s.title }
}

/**
 * La 404 de una dirección que no es de ninguna página: el proxy las manda aquí (NOT_FOUND_PATH en
 * src/lib/redirects/known-slugs.ts). Next la pinta entera en el servidor, con su 404; la de un
 * `notFound()` lanzado por una página llega vacía y la pinta el navegador, así que sin JavaScript
 * no se ve. Es un documento completo: trae el layout del sitio.
 */
export default function GlobalNotFound() {
  return (
    <FrontendLayout>
      <NotFound />
    </FrontendLayout>
  )
}
