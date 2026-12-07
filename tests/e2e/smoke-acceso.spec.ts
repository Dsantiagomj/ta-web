import { expect, test } from '@playwright/test'

import { sendAccessToken } from './cloudflare-access'

// En producción, Cloudflare Access está delante de /admin: el smoke entra con el service
// token (SMOKE_CF_ACCESS_CLIENT_ID y SMOKE_CF_ACCESS_CLIENT_SECRET). Sin él, Access
// redirige a su pantalla de acceso y la URL deja de ser /admin.
//
// Sin traza en este archivo: la de un reintento guardaría las cabeceras con el secreto, y CI
// sube el informe si falla. La traza solo se puede cambiar por archivo, no por bloque.
test.use({ trace: 'off' })

test('el panel de Payload responde en /admin @smoke', async ({ page, baseURL }) => {
  await sendAccessToken(page, baseURL)
  const response = await page.goto('/admin')

  expect(response?.status()).toBeLessThan(400)
  // Sin usuarios, Payload pide crear el primero; con ellos, iniciar sesión.
  await expect(page).toHaveURL(/\/admin(\/create-first-user|\/login)?/)
})
