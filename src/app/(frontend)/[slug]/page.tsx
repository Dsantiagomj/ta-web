import type { Metadata } from 'next'

import { redirectOrNotFound } from './redirect-data'
import { SlugContent, slugMetadata } from './slug-page'
import { publishedSource } from './slug-source'

type Props = { params: Promise<{ slug: string }> }

// Las páginas de /<slug> se generan una vez y se regeneran cada día como mucho, o al
// guardar en el panel (las etiquetas de caché que caducan los hooks de las colecciones): la
// CDN de Railway guarda su HTML ese día y la base no se consulta en cada visita. Al caducar
// una etiqueta, el servidor vacía el HTML de la CDN (src/lib/site/cdn-purge.ts), así que lo
// publicado se ve en menos de un minuto. Ninguna lee la petición (cookies, headers, draft
// mode): el borrador sale de /vista-previa/<slug>. El build no tiene base de datos, así que no
// genera ninguna: la primera visita genera la suya, como la tarjeta al compartir (og/route.ts).
export const revalidate = 86400

export function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return slugMetadata((await params).slug, publishedSource)
}

/**
 * Una guía, un logro, una guía de Dofus, una página suelta o una checklist; si no, un 308 a
 * su dirección nueva si Torre la cambió, o 404.
 */
export default async function SlugPage({ params }: Props) {
  return (
    <SlugContent slug={(await params).slug} source={publishedSource} missing={redirectOrNotFound} />
  )
}
