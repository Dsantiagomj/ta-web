import { Bone, Skeleton } from './Skeleton'

// Los esqueletos de carga (DESIGN.md, Components: Skeleton; SA-08): la forma de cada
// página mientras llega, con utilidades y nada más, porque la hoja de una página llega con ella.
//
// Solo van donde el esqueleto no cambia lo que responde el servidor. Un loading.tsx empieza la
// respuesta con un 200 antes de que la página decida: un notFound() o un redirect() de la página
// llegan después, como un 200 con un meta refresh, y el contenido llega escondido hasta que un
// script lo pone en su sitio, así que sin JavaScript no se ve. Por eso no hay esqueleto en /<slug>
// (sin JavaScript las guías y las checklists no se verían), en /buscar (su formulario funciona sin
// JavaScript), en /grupo/<código> (un enlace caducado es un 404) ni en /cuenta o /guardadas (sin
// sesión, el 307 a /entrar pasaría a ser un 200). Las pestañas de /cuenta lo pintan desde el
// cliente, mientras el enlace de la pestaña está pendiente (AccountTabsFrame).

/** Varias líneas de texto, la última más corta. */
function Lines({ count }: { count: number }) {
  return (
    <span className="grid max-w-[60ch] gap-2.5">
      {Array.from({ length: count }, (_, index) => (
        <Bone key={index} className="h-4 last:w-3/5" />
      ))}
    </span>
  )
}

/** /planificador: la cabecera de las guías de Dofus, «Tus Dofus» y la rejilla de tarjetas. */
export function PlannerSkeleton() {
  return (
    <Skeleton
      as="main"
      id="contenido"
      className="grid grid-cols-[minmax(0,1fr)] content-start gap-3.5 px-(--frame-pad) pt-7 pb-14 lg:pt-10"
    >
      <Bone className="h-4 w-20" />
      <Bone className="h-10 w-[min(36rem,85%)] lg:h-12" />
      <Lines count={3} />
      <Bone className="mt-8 h-7 w-36" />
      <Bone className="h-4 w-[min(40rem,90%)]" />
      <span className="mt-2 grid grid-cols-2 gap-3.5 sm:grid-cols-[repeat(3,minmax(0,12.5rem))] lg:gap-4">
        {Array.from({ length: 6 }, (_, index) => (
          <Bone key={index} className="h-48 rounded-xl sm:h-56" />
        ))}
      </span>
    </Skeleton>
  )
}

/**
 * El panel de una pestaña de /cuenta mientras llega, al cambiar de pestaña (next/link): la
 * tarjeta de la cuenta y las pestañas ya están.
 */
export function AccountPanelSkeleton() {
  return (
    <Skeleton className="grid gap-6">
      <Bone className="h-7 w-48" />
      <Bone className="h-44 rounded-xl" />
      <Bone className="h-28 rounded-xl" />
    </Skeleton>
  )
}
