import { Bone } from '@/components/ui/Skeleton'
import { stepPagePath } from '@/lib/checklists/step-url'
import { checklistPageStrings as s } from '@/lib/checklists/strings'

import { checklistIslandStrings as island } from './island-strings'

/**
 * El esqueleto del paso que llega del servidor al abrirlo, con su forma (DESIGN.md, Components:
 * Skeleton), y el aviso si no llega. Lo enseña la isla o, antes de que llegue ella, el CSS con
 * #paso-N en la dirección: si la isla no llega nunca, deja de latir y sale `stepLate`. Con
 * `open` va a la vista desde el servidor: la página no lleva ningún paso.
 */
export function StepPlaceholder({ open = false }: { open?: boolean }) {
  return (
    <div className="ck-hold" data-ck-placeholder {...(open && { 'data-open': '' })}>
      <p className="sr-only" role="status" data-ck-placeholder-status />
      <div className="ck-hold__bones" aria-hidden="true">
        <div className="ck-dh">
          <Bone className="ck-hold__ban" />
          <div className="ck-hold__lines">
            <Bone className="ck-hold__t" />
            <Bone className="ck-hold__p" />
            <Bone className="ck-hold__p" />
            <Bone className="ck-hold__p ck-hold__p--end" />
          </div>
        </div>
        <Bone className="ck-hold__h" />
        <Bone className="ck-hold__q" />
        <Bone className="ck-hold__q" />
        <Bone className="ck-hold__q" />
      </div>
      <p className="ck-hold__late">{s.stepLate}</p>
      <div className="ck-hold__fail">
        <p role="alert" data-ck-placeholder-alert />
        <button type="button" className="ck-btn" data-ck-retry>
          {s.retry}
        </button>
      </div>
    </div>
  )
}

/** El aviso de la página de un paso que no se pudo leer, el mismo de la isla: «Reintentar» la recarga. */
export function StepFailed({ slug, n }: { slug: string; n: number }) {
  return (
    <div className="ck-hold__fail ck-solo__fail">
      <p role="alert">{island.stepFailed(n)}</p>
      <a className="ck-btn" href={stepPagePath(slug, n)} rel="nofollow">
        {s.retry}
      </a>
    </div>
  )
}
