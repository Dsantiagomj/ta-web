import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

import { freshEmail, mailCount, mailFor } from './fixtures/cuentas-api'
import { signedInMember } from './fixtures/cuentas-perfil'

// UX-3, Perfil (S1, S3, S4): la pestaña /cuenta de un miembro, en un navegador contra el
// servidor de producción con las cuentas encendidas. El miembro y su sesión salen de la API
// HTTP; el correo es el transporte falso (la carpeta del servidor). Sin proveedores OAuth en
// este servidor, la sección de cuentas vinculadas no sale: su lógica está en
// tests/unit/perfil-island.test.tsx y su frontera con Better Auth en
// tests/integration/member-perfil.test.ts.
test('sin sesión, /cuenta manda a /entrar con la vuelta a /cuenta', async ({ page }) => {
  await page.goto('/cuenta')
  await expect(page).toHaveURL(/\/entrar\?next=%2Fcuenta$/)
})

test('cambiar el nombre se guarda y sigue ahí tras recargar', async ({ playwright, browser }) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.goto('/cuenta')
  const name = page.getByLabel('Nombre visible')
  await expect(name).toHaveValue('Aventurera de pruebas')

  await name.fill('Mariana la Sram')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Nombre guardado.' })).toBeVisible()

  await page.reload()
  await expect(page.getByLabel('Nombre visible')).toHaveValue('Mariana la Sram')
  await context.close()
})

test('un nombre vacío se corrige en el campo, sin salir al servidor', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.goto('/cuenta')
  await page.getByLabel('Nombre visible').fill('   ')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByLabel('Nombre visible')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Escribe un nombre.')).toBeVisible()
  await context.close()
})

test('con la contraseña actual equivocada, el cambio muestra el error en su campo', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.goto('/cuenta')
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
  await page.getByLabel('Contraseña actual').fill('no-es-la-que-es-123')
  await page.getByLabel('Contraseña nueva').fill('una-clave-nueva-larga-9z')
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()

  await expect(page.getByLabel('Contraseña actual')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('La contraseña actual no es correcta.')).toBeVisible()
  await context.close()
})

test('el cambio de correo avisa de que está pendiente y manda el enlace a la dirección nueva', async ({
  playwright,
  browser,
}) => {
  const { context, page, email } = await signedInMember(playwright, browser)
  const newEmail = freshEmail()
  await page.goto('/cuenta')
  await page.getByRole('button', { name: 'Cambiar correo' }).click()
  await page.getByLabel('Correo nuevo').fill(newEmail)
  await page.getByRole('button', { name: 'Enviar enlace' }).click()

  await expect(
    page.getByRole('status').filter({ hasText: `Te hemos enviado un enlace a ${newEmail}` }),
  ).toBeVisible()
  const mail = await mailFor(newEmail, 'change-email')
  expect(mail.to).toBe(newEmail)
  // Nada va a la dirección de ahora, que sigue siendo la de la cuenta.
  expect(mailCount(email)).toBe(1)
  await page.reload()
  await expect(page.getByText(email, { exact: true })).toBeVisible()
  await context.close()
})

test('la pestaña Perfil pasa axe (WCAG 2.2 AA) con y sin formularios abiertos', async ({
  playwright,
  browser,
}) => {
  const { context, page } = await signedInMember(playwright, browser)
  await page.goto('/cuenta')
  await expect(page.getByRole('heading', { name: 'Acceso' })).toBeVisible()
  await page.getByRole('button', { name: 'Cambiar correo' }).click()
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
  await page.getByRole('button', { name: 'Guardar contraseña' }).click()
  await expect(page.getByText('Escribe tu contraseña actual.')).toBeVisible()

  const results = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
  ).toEqual([])
  await context.close()
})
