import { notFound } from 'next/navigation'

// El destino de las direcciones desconocidas (src/proxy.ts): un 404 con el layout del sitio.
// Dinámica a propósito: así la respuesta no se guarda, ni en disco ni en la CDN, por muchas
// direcciones distintas que se pidan.
export const dynamic = 'force-dynamic'

export default function NoExistePage() {
  notFound()
}
