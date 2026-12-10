// Un cálculo sobre el estado del formulario de Payload, hecho una vez por estado. Los selectores
// de useFormFields corren en cada componente montado y con cada cambio: con una checklist de 200
// pasos (~18 mil campos) recorrer el formulario en cada uno dejaba el panel colgado. El reducer
// de Payload devuelve un objeto nuevo con cada cambio y nunca toca el anterior, así que el
// objeto sirve de clave: mismo objeto, mismo resultado. Sin React.

/** `compute` envuelto: con el mismo estado devuelve lo ya calculado. No mutes lo devuelto. */
export function perFormState<Fields extends object, T>(
  compute: (fields: Fields) => T,
): (fields: Fields) => T {
  const results = new WeakMap<Fields, T>()
  return (fields) => {
    if (results.has(fields)) return results.get(fields) as T
    const result = compute(fields)
    results.set(fields, result)
    return result
  }
}
