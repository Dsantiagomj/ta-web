import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

import { describe, expect, it } from 'vitest'

// patches/@payloadcms__ui@3.92.1.patch: el getData del formulario (useForm().getData) aplanaba y
// rearmaba todo el formulario en cada llamada, y cada campo montado lo llama al validarse. Con una
// checklist de 200 pasos eso son miles de llamadas sobre ~18 mil campos al abrir un paso. El parche
// guarda el resultado por estado del formulario. El panel usa el bundle minificado; si una
// actualización de Payload pierde el parche, este test falla. El mismo parche hace que la etiqueta de
// cada fila (RowLabelProvider) lea solo su fila con useFormFields y rowLabelData (parche de payload)
// en vez de suscribirse a todo el formulario, que la repintaba con cada tecla en cualquier campo. Y una
// fila de array plegada no monta sus campos hasta que se abre por primera vez: con 200 pasos plegados
// el panel montaba miles de selectores que nadie veía.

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

  it('la etiqueta de fila del bundle lee solo su fila', () => {
    const bundle = read('dist/exports/client/index.js')
    expect(bundle).toContain("import { rowLabelData as taRowLabelData } from 'payload/shared';")
    expect(bundle).toContain(
      'Qb=({children:t,path:e,rowNumber:o})=>{let c=qb.useRef(null),l=Mt(([f])=>taRowLabelData(f,e,c)),a=qb.useMemo(()=>({data:l,path:e,rowNumber:o}),[l,e,o]);return AL(r2,{value:a,children:t})}',
    )
  })

  it('la etiqueta de fila sin minificar hace lo mismo', () => {
    const context = read('dist/forms/RowLabel/Context/index.js')
    expect(context).not.toContain('useWatchForm()')
    expect(context).toContain('rowLabelData(fields, path, memo)')
  })

  it('una fila de array plegada no monta sus campos hasta abrirla', () => {
    const bundle = read('dist/exports/client/index.js')
    expect(bundle).toContain('w6=t=>{let taOpened=qb.useRef(!1),e=jX(41),')
    expect(bundle).toContain(
      'children:L?Ti(Et,{}):x.collapsed&&!taOpened.current?null:(taOpened.current=!0,Ti(ko,{className:`${qd}__fields`,fields:a,forceRender:E,',
    )
    // Un registro global se compartiría entre peticiones en el servidor y rompería la hidratación.
    expect(bundle).not.toContain('taOpenedRows')
    const row = read('dist/fields/Array/ArrayRow.js')
    expect(row).toContain('row.collapsed && !opened.current ? null')
  })
})
