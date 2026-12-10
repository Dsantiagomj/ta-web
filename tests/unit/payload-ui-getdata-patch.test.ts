import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

import { describe, expect, it } from 'vitest'

// patches/@payloadcms__ui@3.92.1.patch: el getData del formulario (useForm().getData) aplanaba y
// rearmaba todo el formulario en cada llamada, y cada campo montado lo llama al validarse. Con una
// checklist de 200 pasos eso son miles de llamadas sobre ~18 mil campos al abrir un paso. El parche
// guarda el resultado por estado del formulario. El panel usa el bundle minificado; si una
// actualización de Payload pierde el parche, este test falla.

const require = createRequire(import.meta.url)
const uiDir = join(dirname(require.resolve('@payloadcms/ui')), '../../..')
const read = (file: string) => readFileSync(join(uiDir, file), 'utf8')

describe('@payloadcms/ui: getData una vez por estado del formulario', () => {
  it('el bundle del panel guarda getData por estado', () => {
    const bundle = read('dist/exports/client/index.js')
    expect(bundle).not.toContain('De=Wo(()=>hy(H.current.fields,!0),[])')
    expect(bundle).toContain(
      'De=Wo(()=>{let f=H.current.fields;return H.taData?.fields===f?H.taData.data:(H.taData={fields:f,data:hy(f,!0)}).data},[])',
    )
  })

  it('el Form sin minificar hace lo mismo', () => {
    const form = read('dist/forms/Form/index.js')
    expect(form).not.toContain(
      'const getData = useCallback(() => reduceFieldsToValues(contextRef.current.fields, true), []);',
    )
    expect(form).toContain('contextRef.taData')
  })
})
