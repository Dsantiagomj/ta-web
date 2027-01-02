'use client'

import { lazy } from 'react'

// El layout también se sirve sin anuncios. En ese caso no descargamos la medición.
const Measurement = lazy(() => import('./AdMeasurementClient'))

export function AdMeasurement() {
  return <Measurement />
}
