'use client'

import { lazy, Suspense, type ComponentProps } from 'react'

import { importStrings as s } from './import-strings'
import type { Importer } from './Importer'

// La isla en su propio archivo, como la del planificador: sin Premium no se descarga nada de ella.
const Island = lazy(() => import('./Importer'))

export const MemberImporter = (props: ComponentProps<typeof Importer>) => (
  <Suspense
    fallback={
      <div className="imp">
        <div className="imp-side">
          {props.head}
          <p role="status">{s.loading}</p>
        </div>
      </div>
    }
  >
    <Island {...props} />
  </Suspense>
)
