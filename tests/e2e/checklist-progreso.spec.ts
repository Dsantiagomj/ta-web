import { readFileSync } from 'node:fs'

import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'

import { seedChecklists } from './seed/checklists.ts'
import { seedDofus } from './seed/dofus-guides.ts'
import { seedGuide } from './seed/guides.ts'

// El progreso de la checklist, guardado en el navegador (ta-web:progress) sobre el Nebuloso que
// siembra scripts/seed-e2e.ts: el paso 1 lleva «Seis pies bajo tierra», que también lleva la
// checklist del Dofus de los Hielos; el 2 para en el segundo objetivo de «Sangre fría», que
// pide terminada la del paso 1; el 3 cierra el 2.

const neb = seedChecklists.nebuloso
const url = `/${neb.slug}`
const KEY = 'ta-web:progress'

const step = (page: Page, n: number) => page.locator(`article#paso-${n}`)
const quest = (page: Page, n: number, name: string) =>
  step(page, n).locator('.ck-q', { has: page.locator('.ck-q__t', { hasText: name }) })
const questButton = (page: Page, n: number, name: string) =>
  quest(page, n, name).locator('[data-q-hit]')
const pct = (page: Page) => page.locator('[data-ck-pct]')
const stepBox = (page: Page, n: number) => page.getByRole('checkbox', { name: `Paso ${n} hecho` })
const stored = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), KEY)

/** El huevo de la cabecera: si está en gris, la opacidad de su brillo y sus animaciones. */
const egg = (page: Page) =>
  page.locator('.ck-head .ck-egg').evaluate((el) => {
    const img = getComputedStyle(el.querySelector('img')!)
    const glow = getComputedStyle(el, '::before')
    return {
      gray: img.filter.includes('grayscale(1)'),
      glow: glow.opacity,
      animation: img.animationName,
      glowAnimation: glow.animationName,
      // Con movimiento reducido duran 0,01 ms y no se repiten: nada se ve moverse.
      still: [img, glow].every(
        (style) =>
          style.animationName === 'none' ||
          (parseFloat(style.animationDuration) <= 0.00001 && style.animationIterationCount === '1'),
      ),
    }
  })

// El paso abierto entra con un fundido: axe mide el contraste cuando ya ha terminado.
const settled = (page: Page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      // Sin los bucles infinitos del ambiente (DESIGN.md, Ambience), que nunca acaban.
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((a) => a.playState !== 'running'),
  )

async function axe(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  return results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }))
}

/** Una misión en lo guardado: sin Premium cada checklist guarda la suya, `<checklist>:<misión>`. */
function questIn({ quests }: Awaited<ReturnType<typeof stored>>, id: number) {
  return quests[Object.keys(quests).find((key) => key.split(':').at(-1) === String(id)) ?? '']
}

/** Las checklists comparten lo hecho solo con Premium: la pista que deja /api/me. */
const sharing = (page: Page) =>
  page
    .context()
    .addCookies([{ name: 'ta-premium', value: '1', url: test.info().project.use.baseURL! }])

test.describe('progreso de una checklist', () => {
  test('marcar una misión la da por hecha, completa su paso y sobrevive a recargar', async ({
    page,
  }) => {
    await page.goto(url)
    await expect(pct(page)).toHaveText('0 %')
    const button = questButton(page, 1, seedGuide.title)
    await expect(button).toHaveAttribute('aria-pressed', 'false')
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    // Su única misión hecha: el paso queda hecho solo
    await expect(stepBox(page, 1)).toBeChecked()
    await expect(pct(page)).not.toHaveText('0 %')
    const saved = await stored(page)
    expect(saved.v).toBe(1)
    expect(questIn(saved, 1976).o).toBe('done')

    await page.reload()
    await expect(stepBox(page, 1)).toBeChecked()
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('1/3 pasos')).toBeVisible()
  })

  test('marcar o desmarcar una misión lo confirma con un aviso que lo deshace', async ({
    page,
  }) => {
    await page.goto(url)
    const row = quest(page, 1, seedGuide.title)
    const button = questButton(page, 1, seedGuide.title)
    const toast = page.locator('.toast[data-visible]')
    const undo = toast.getByRole('button', { name: 'Deshacer' })

    await button.click()
    await expect(toast).toContainText(`«${seedGuide.title}» hecha`)
    // Hecha se ve conseguida, no apagada: borde continuo y el nombre sin tachar
    const look = await row.evaluate((el) => ({
      border: getComputedStyle(el).borderTopStyle,
      struck: getComputedStyle(el.querySelector('.ck-q__t')!).textDecorationLine.includes(
        'line-through',
      ),
    }))
    expect(look).toEqual({ border: 'solid', struck: false })

    await undo.click()
    await expect(button).toHaveAttribute('aria-pressed', 'false')
    await expect(stepBox(page, 1)).not.toBeChecked()
    await expect(toast).toBeHidden()
    expect(questIn(await stored(page), 1976)).toBeUndefined()

    await button.click()
    await button.click()
    await expect(toast).toContainText(`«${seedGuide.title}» sin hacer`)
    await undo.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(stepBox(page, 1)).toBeChecked()
  })

  test('el destello de una misión marcada no se repite y su «Deshacer» se va si el progreso cambia', async ({
    page,
  }) => {
    await page.goto(url)
    const row = quest(page, 1, seedGuide.title)
    const toast = page.locator('.toast[data-visible]')

    await questButton(page, 1, seedGuide.title).click()
    await expect(row).toHaveAttribute('data-just', '')
    // Acabado el destello, se quita: al volver a mostrar el paso no destella otra vez
    await expect(row).not.toHaveAttribute('data-just')

    await expect(toast).toContainText(`«${seedGuide.title}» hecha`)
    // Otro cambio del progreso: deshacer ya no volvería al de antes, así que el aviso se va
    await stepBox(page, 2).check()
    await expect(toast).toBeHidden()
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'true')
  })

  test('«Completar paso» marca el paso y abre el siguiente; desmarcarlo lo deja como estaba', async ({
    page,
  }) => {
    await page.goto(url)
    await step(page, 1).getByRole('button', { name: 'Completar paso 1' }).click()
    await expect(stepBox(page, 1)).toBeChecked()
    await expect(step(page, 2)).toBeVisible()
    await page.locator('.ck-row[data-n="1"] a').click()
    await step(page, 1).getByRole('button', { name: 'Desmarcar paso 1' }).click()
    await expect(stepBox(page, 1)).not.toBeChecked()
    expect(questIn(await stored(page), 1976)).toBeUndefined()
  })

  test('el «detente aquí» deja su misión en la parada y la termina el paso que lo cierra', async ({
    page,
  }) => {
    await page.goto(`${url}#paso-2`)
    await stepBox(page, 2).check()
    const sangre = quest(page, 2, neb.stopQuest.name)
    // En el paso que para, hecha; guardada en el objetivo de la parada
    await expect(sangre).toHaveAttribute('data-state', 'done')
    expect(questIn(await stored(page), neb.stopQuest.dofusId).o).toBe(neb.stopQuest.stopObjective)
    await stepBox(page, 3).check()
    expect(questIn(await stored(page), neb.stopQuest.dofusId).o).toBe('done')
    await page.locator('.ck-row[data-n="2"] a').click()
    await expect(sangre.locator('[data-ck-lock]')).toHaveText('Hecha en el paso 3')
    await expect(sangre.locator('[data-q-hit]')).toBeDisabled()
  })

  test('la misión que pide terminada otra hecha sale hecha y dice cuál', async ({ page }) => {
    await page.goto(url)
    // El 3 cierra el 2 y termina «Sangre fría», que pide la del paso 1
    await stepBox(page, 3).check()
    const giver = quest(page, 1, seedGuide.title)
    await expect(giver).toHaveAttribute('data-state', 'done')
    await expect(giver.locator('[data-ck-lock]')).toHaveText(`La pide “${neb.stopQuest.name}”`)
    await expect(giver.locator('[data-q-hit]')).toBeDisabled()
    // Su paso está hecho con ella: no se desmarca y dice por qué. La terminó el 3, así que
    // desmarcarla en el 2 no se puede: manda al 3
    await stepBox(page, 1).click()
    await expect(page.locator('.toast[data-visible]')).toHaveText(
      `No puedes desmarcar el paso 1: «${neb.stopQuest.name}» ya está hecha en el paso 3 y necesita la de este paso. Desmarca antes el paso 3.`,
    )
    await expect(stepBox(page, 1)).toBeChecked()
    await stepBox(page, 3).uncheck()
    await stepBox(page, 1).uncheck()
    await expect(stepBox(page, 1)).not.toBeChecked()
  })

  test('un paso cuya misión terminó otro no se desmarca: el aviso manda a ese paso, y después se puede', async ({
    page,
  }) => {
    await page.goto(url)
    await stepBox(page, 3).check()
    await expect(stepBox(page, 2)).toBeChecked()
    await stepBox(page, 2).click()
    await expect(page.locator('.toast[data-visible]')).toHaveText(
      'No puedes desmarcar el paso 2: su misión también cuenta para el paso 3. Desmarca antes el paso 3.',
    )
    await expect(stepBox(page, 2)).toBeChecked()
    await stepBox(page, 3).uncheck()
    await stepBox(page, 2).uncheck()
    await expect(stepBox(page, 2)).not.toBeChecked()
  })

  test('un paso cuya misión pide otra hecha no se desmarca: el aviso manda a esa misión, y después se puede', async ({
    page,
  }) => {
    await page.goto(`${url}#paso-2`)
    await questButton(page, 2, neb.stopQuest.name).click()
    await expect(stepBox(page, 1)).toBeChecked()
    await stepBox(page, 1).click()
    await expect(page.locator('.toast[data-visible]')).toHaveText(
      `No puedes desmarcar el paso 1: «${neb.stopQuest.name}» ya está hecha y necesita la de este paso. Desmarca antes esa misión en el paso 2.`,
    )
    await expect(stepBox(page, 1)).toBeChecked()
    await questButton(page, 2, neb.stopQuest.name).click()
    await stepBox(page, 1).uncheck()
    await expect(stepBox(page, 1)).not.toBeChecked()
  })

  test('sin Premium, una misión hecha en una checklist se marca y se desmarca aparte en la otra', async ({
    page,
  }) => {
    const other = `/${seedChecklists.hielos.slug}#paso-1`
    await page.goto(other)
    await questButton(page, 1, seedGuide.title).click()
    await expect(stepBox(page, 1)).toBeChecked()

    await page.goto(url)
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'false')
    await expect(stepBox(page, 1)).not.toBeChecked()
    await expect(pct(page)).toHaveText('0 %')
    await questButton(page, 1, seedGuide.title).click()
    await expect(stepBox(page, 1)).toBeChecked()
    await questButton(page, 1, seedGuide.title).click()
    await expect(stepBox(page, 1)).not.toBeChecked()

    await page.goto(other)
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'true')
    await expect(stepBox(page, 1)).toBeChecked()
  })

  test('con Premium, lo hecho en otra checklist sale hecho, marca su paso, cuenta en el porcentaje y se desmarca aquí', async ({
    page,
  }) => {
    await sharing(page)
    await page.goto(`/${seedChecklists.hielos.slug}`)
    await questButton(page, 1, seedGuide.title).click()
    await expect(stepBox(page, 1)).toBeChecked()

    await page.goto(url)
    const giver = quest(page, 1, seedGuide.title)
    await expect(giver.locator('[data-ck-lock]')).toHaveText(
      `Hecha en la checklist del ${seedChecklists.hielos.name}`,
    )
    await expect(giver.locator('[data-q-hit]')).toHaveAttribute('aria-pressed', 'true')
    await expect(pct(page)).not.toHaveText('0 %')
    // Su única obligatoria ya estaba terminada al abrir esta: el paso sale marcado
    await expect(stepBox(page, 1)).toBeChecked()

    // Desmarcada aquí, también lo está allí, con su paso
    await giver.locator('[data-q-hit]').click()
    await expect(giver.locator('[data-q-hit]')).toHaveAttribute('aria-pressed', 'false')
    await expect(stepBox(page, 1)).not.toBeChecked()
    await expect(giver.locator('[data-ck-lock]')).toBeHidden()
    await page.goto(`/${seedChecklists.hielos.slug}`)
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'false')
    await expect(stepBox(page, 1)).not.toBeChecked()
  })

  test('con Premium, el paso que marca lo hecho en otra checklist se desmarca y se vuelve a marcar a mano', async ({
    page,
  }) => {
    await sharing(page)
    await page.goto(`/${seedChecklists.hielos.slug}`)
    await questButton(page, 1, seedGuide.title).click()
    await expect(stepBox(page, 1)).toBeChecked()

    await page.goto(url)
    await expect(stepBox(page, 1)).toBeChecked()
    await stepBox(page, 1).uncheck()
    // Desmarcar el paso desmarca su misión, también en el Hielos
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'false')
    await page.reload()
    await expect(stepBox(page, 1)).not.toBeChecked()
    await stepBox(page, 1).check()
    await page.reload()
    await expect(stepBox(page, 1)).toBeChecked()
  })

  test('con Premium, un paso desmarcado cuya misión se hizo después en otra checklist sale marcado', async ({
    page,
  }) => {
    await sharing(page)
    await page.goto(url)
    await stepBox(page, 1).check()
    await stepBox(page, 1).uncheck()
    await page.goto(`/${seedChecklists.hielos.slug}`)
    await questButton(page, 1, seedGuide.title).click()
    await page.goto(url)
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'true')
    await expect(stepBox(page, 1)).toBeChecked()
  })

  test('con Premium, el paso marcado por otra checklist vuelve a pendiente si allí se desmarca la misión', async ({
    page,
  }) => {
    await sharing(page)
    await page.goto(`/${seedChecklists.hielos.slug}`)
    await questButton(page, 1, seedGuide.title).click()
    await page.goto(url)
    await expect(stepBox(page, 1)).toBeChecked()

    // Con su paso en la dirección: sin él, abriría el siguiente por hacer.
    await page.goto(`/${seedChecklists.hielos.slug}#paso-1`)
    await questButton(page, 1, seedGuide.title).click()
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'false')
    await page.goto(url)
    await expect(stepBox(page, 1)).not.toBeChecked()
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'false')
  })

  test('los filtros Pendientes y Hechos', async ({ page }) => {
    await page.goto(url)
    await stepBox(page, 1).check()
    const rows = page.locator('.ck-row:not([hidden])')
    await page.getByRole('button', { name: /^Hechos/ }).click()
    await expect(rows).toHaveCount(1)
    await page.getByRole('button', { name: /^Pendientes/ }).click()
    // El que se está leyendo sigue en la lista hasta abrir otro.
    await expect(rows).toHaveCount(3)
    await page.locator('.ck-row[data-n="2"] .ck-row__b').click()
    await expect(rows).toHaveCount(2)
    await page.getByRole('button', { name: /^Todos/ }).click()
    await expect(rows).toHaveCount(3)
  })

  test('los prerrequisitos se marcan, cuentan en su pestaña y se guardan', async ({ page }) => {
    await page.goto(url)
    await page.getByRole('tab', { name: /Prerrequisitos/ }).click()
    const panel = page.getByRole('tabpanel', { name: /Prerrequisitos/ })
    await panel.getByRole('checkbox', { name: neb.prerequisites[0]!.rows[0]!.text }).check()
    await expect(page.getByRole('tab', { name: /Prerrequisitos/ }).locator('.ck-badge')).toHaveText(
      '1',
    )
    await panel.getByRole('button', { name: 'Marcar todo' }).click()
    await expect(page.getByRole('tab', { name: /Prerrequisitos/ }).locator('.ck-badge')).toHaveText(
      '✓',
    )
    await page.reload()
    await page.getByRole('tab', { name: /Prerrequisitos/ }).click()
    await expect(panel.getByRole('checkbox').first()).toBeChecked()
  })

  test('la casilla de un objeto del juego se marca con el ratón, por encima del nombre que se copia', async ({
    page,
  }) => {
    // Con el ratón en el centro de la casilla: el área que copia el nombre (copyname::after)
    // cubre la fila y no puede llevarse el clic.
    const clickCenter = async (box: Locator) => {
      await box.scrollIntoViewIfNeeded()
      const rect = (await box.boundingBox())!
      await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2)
    }
    const ojo = seedDofus.ocre.needsItems[1]!.name
    await page.goto(`${url}#paso-2`)
    const inStep = step(page, 2).getByRole('checkbox', { name: `Ya tengo ${ojo}` })
    await expect(inStep).toBeEnabled()
    await clickCenter(inStep)
    await expect(inStep).toBeChecked()

    await page.getByRole('tab', { name: /Objetos/ }).click()
    const slot = page
      .getByRole('tabpanel', { name: /Objetos/ })
      .locator('.ck-slot', { hasText: ojo })
      .getByRole('checkbox')
    await clickCenter(slot)
    await expect(slot).not.toBeChecked()
    await clickCenter(slot)
    await expect(slot).toBeChecked()
  })

  test('Objetos: lo conseguido se marca y lo de los pasos hechos pasa a «Ya utilizados»', async ({
    page,
  }) => {
    await page.goto(url)
    await step(page, 1)
      .getByRole('checkbox', { name: `Ya tengo ${neb.labels.kama}` })
      .check()
    await page.getByRole('tab', { name: /Objetos/ }).click()
    const panel = page.getByRole('tabpanel', { name: /Objetos/ })
    const kama = panel.locator('.ck-slot', { hasText: neb.labels.kama })
    await expect(kama.getByRole('checkbox')).toBeChecked()
    const soon = panel.locator('[data-ck-group="soon"]')
    await expect(soon.getByRole('heading', { name: /Tus próximos pasos/ })).toBeVisible()
    const ojo = seedDofus.ocre.needsItems[1]!.name
    await expect(soon.locator('.ck-slot', { hasText: ojo })).toBeVisible()

    // Hecho el paso 2, lo que solo pedía él está gastado
    await page.getByRole('tab', { name: 'Diario' }).click()
    await stepBox(page, 2).check()
    await page.getByRole('tab', { name: /Objetos/ }).click()
    await expect(panel.locator('[data-ck-group="used"]')).toBeHidden()
    await panel.getByText('Solo pasos pendientes').click()
    const used = panel.locator('[data-ck-group="used"]')
    await expect(used.locator('.ck-slot', { hasText: ojo })).toBeVisible()
  })

  test('la copia de seguridad se descarga y se restaura; reiniciar pide confirmación', async ({
    page,
  }) => {
    await page.goto(url)
    await stepBox(page, 1).check()
    const before = await pct(page).textContent()

    await page.getByRole('button', { name: 'Más opciones' }).click()
    await page.getByRole('button', { name: 'Copia de seguridad' }).click()
    const dialog = page.getByRole('dialog', { name: 'Copia de seguridad' })
    await expect(dialog.getByText('Aún no has descargado ninguna copia.')).toBeVisible()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByRole('button', { name: 'Descargar copia' }).click(),
    ])
    const file = await download.path()
    const backup = JSON.parse(readFileSync(file, 'utf8'))
    expect(backup).toMatchObject({ app: 'ta-web', kind: 'checklist-progress', v: 1 })
    await expect(dialog.getByText('Tu última copia es de hoy.')).toBeVisible()
    await dialog.getByRole('button', { name: 'Cerrar' }).click()

    await page.getByRole('button', { name: 'Más opciones' }).click()
    await page.getByRole('button', { name: 'Reiniciar el progreso' }).click()
    const reset = page.getByRole('dialog', { name: 'Reiniciar el progreso' })
    await reset.getByRole('button', { name: 'Cancelar' }).click()
    await expect(stepBox(page, 1)).toBeChecked()
    await page.getByRole('button', { name: 'Más opciones' }).click()
    await page.getByRole('button', { name: 'Reiniciar el progreso' }).click()
    await reset.getByRole('button', { name: 'Reiniciar', exact: true }).click()
    await expect(stepBox(page, 1)).not.toBeChecked()
    await expect(pct(page)).toHaveText('0 %')

    await page.getByRole('button', { name: 'Más opciones' }).click()
    await page.getByRole('button', { name: 'Copia de seguridad' }).click()
    await dialog.locator('[data-ck-restore]').setInputFiles(file)
    await expect(page.getByRole('status').filter({ hasText: 'Copia restaurada.' })).toBeVisible()
    await expect(stepBox(page, 1)).toBeChecked()
    await expect(pct(page)).toHaveText(before ?? '')
  })

  test('reiniciar respeta lo de otras checklists; con su casilla, borra todo el progreso', async ({
    page,
  }) => {
    await page.goto(url)
    await stepBox(page, 1).check()
    // Algo de otra checklist y un alma del Ocre, que esta página no enseña.
    await page.evaluate(() => {
      const progress = JSON.parse(localStorage.getItem('ta-web:progress')!)
      progress.quests['999999'] = { o: 'done', by: { c: 999, s: 'otro' }, at: 1 }
      progress.souls['7'] = 1
      localStorage.setItem('ta-web:progress', JSON.stringify(progress))
    })
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('ta-web:progress')!))
    const reset = page.getByRole('dialog', { name: 'Reiniciar el progreso' })
    const open = async () => {
      await page.getByRole('button', { name: 'Más opciones' }).click()
      await page.getByRole('button', { name: 'Reiniciar el progreso' }).click()
      await expect(reset).toBeVisible()
    }
    const all = reset.getByRole('checkbox', { name: 'Borrar absolutamente todo el progreso' })

    await open()
    await expect(all).not.toBeChecked()
    await reset.getByRole('button', { name: 'Reiniciar', exact: true }).click()
    await expect(stepBox(page, 1)).not.toBeChecked()
    expect(await stored()).toMatchObject({ quests: { 999999: { o: 'done' } }, souls: { 7: 1 } })

    await stepBox(page, 1).check()
    await open()
    await all.check()
    await expect(reset.getByRole('checkbox', { name: 'Pasos y misiones' })).toBeDisabled()
    await expect(reset.getByRole('button', { name: 'Reiniciar', exact: true })).toBeHidden()
    await reset.getByRole('button', { name: 'Borrar todo' }).click()
    await expect(
      page.getByRole('status').filter({ hasText: 'Se borró todo tu progreso.' }),
    ).toBeVisible()
    await expect(stepBox(page, 1)).not.toBeChecked()
    await expect(pct(page)).toHaveText('0 %')
    expect(await stored()).toMatchObject({ quests: {}, steps: {}, souls: {} })
    // Al recargar no vuelve nada.
    await page.reload()
    await expect(pct(page)).toHaveText('0 %')
  })

  test('un archivo que no es una copia no cambia nada', async ({ page }) => {
    await page.goto(url)
    await page.getByRole('button', { name: 'Más opciones' }).click()
    await page.getByRole('button', { name: 'Copia de seguridad' }).click()
    await page.locator('[data-ck-restore]').setInputFiles({
      name: 'otra.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"hola":1}'),
    })
    await expect(
      page.getByRole('status').filter({ hasText: 'Ese archivo no es una copia' }),
    ).toBeVisible()
  })

  test('lo marcado en una pestaña se ve en la otra, y ninguna pisa lo de la otra', async ({
    page,
    context,
  }) => {
    const other = await context.newPage()
    await page.goto(url)
    await other.goto(url)
    await expect(questButton(page, 1, seedGuide.title)).toBeEnabled()
    await expect(questButton(other, 1, seedGuide.title)).toBeEnabled()

    await questButton(page, 1, seedGuide.title).click()
    await expect(questButton(other, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'true')
    await expect(stepBox(other, 1)).toBeChecked()
    await expect(pct(other)).toHaveText(await pct(page).innerText())

    // La segunda marca otra cosa: en la primera salen las dos.
    await other.getByRole('tab', { name: /Prerrequisitos/ }).click()
    const prereq = '[data-pre-check]'
    await other.locator(prereq).first().check()
    await expect(page.locator(prereq).first()).toBeChecked()
    const saved = await stored(page)
    expect(questIn(saved, 1976)).toBeDefined()
    expect(Object.keys(saved.prereqs)).toHaveLength(1)
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'true')
    await other.close()
  })

  test('marcar no borra lo que otra pestaña guardó sin que esta se enterara', async ({
    page,
    context,
  }) => {
    // Como en Firefox al volver con «atrás»: la página revive y el aviso de la otra no le llega.
    await page.addInitScript(() => {
      window.addEventListener('storage', (event) => event.stopImmediatePropagation())
    })
    const other = await context.newPage()
    await page.goto(url)
    await other.goto(url)
    await questButton(other, 1, seedGuide.title).click()
    await expect(questButton(other, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'true')
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'false')

    await page.getByRole('tab', { name: /Prerrequisitos/ }).click()
    await page.locator('[data-pre-check]').first().check()
    const saved = await stored(page)
    expect(questIn(saved, 1976)).toBeDefined()
    expect(Object.keys(saved.prereqs)).toHaveLength(1)
    await expect(questButton(page, 1, seedGuide.title)).toHaveAttribute('aria-pressed', 'true')
    await other.close()
  })

  test('si el navegador no deja guardar, la checklist sigue funcionando', async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new Error('QuotaExceededError')
      }
    })
    await page.goto(url)
    await stepBox(page, 1).check()
    await expect(stepBox(page, 1)).toBeChecked()
    await expect(page.getByRole('status').filter({ hasText: 'no deja guardar' })).toBeVisible()
  })

  test('sin JavaScript no sale nada del progreso', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto(url)
    await expect(page.locator('.ck-strip')).toBeHidden()
    await expect(page.locator('[data-step-check]').first()).toBeHidden()
    await expect(page.locator('[data-q-hit]').first()).toBeHidden()
    // Sin saber cómo va, el huevo de la cabecera se queda apagado y quieto.
    expect(await egg(page)).toMatchObject({ gray: true, glow: '0', animation: 'none' })
    await context.close()
  })

  test('el huevo de la cabecera sigue apagado hasta el 100 % y entonces se enciende', async ({
    page,
  }) => {
    await page.goto(url)
    const state = page.locator('main.ck')
    await expect(state).toHaveAttribute('data-ck-state', 'todo')
    // Sin empezar y en curso: en gris, sin brillo, y solo flota.
    expect(await egg(page)).toMatchObject({ gray: true, glow: '0', animation: 'ck-egg-float' })
    await stepBox(page, 1).check()
    await expect(state).toHaveAttribute('data-ck-state', 'doing')
    expect(await egg(page)).toMatchObject({ gray: true, glow: '0', animation: 'ck-egg-float' })
    await stepBox(page, 2).check()
    await stepBox(page, 3).check()
    await expect(pct(page)).toHaveText('100 %')
    await expect(state).toHaveAttribute('data-ck-state', 'done')
    // Completa: en su color, con su brillo, y lo celebra.
    expect(await egg(page)).toMatchObject({ gray: false, animation: 'ck-egg-done' })
    expect((await egg(page)).glowAnimation).toBe('ck-egg-pulse')
    await stepBox(page, 3).uncheck()
    await expect(state).toHaveAttribute('data-ck-state', 'doing')
    expect(await egg(page)).toMatchObject({ gray: true, glow: '0' })
  })

  test('con movimiento reducido, el huevo completo se enciende sin moverse', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(url)
    expect(await egg(page)).toMatchObject({ gray: true, still: true })
    for (const n of [1, 2, 3]) await stepBox(page, n).check()
    await expect(page.locator('main.ck')).toHaveAttribute('data-ck-state', 'done')
    expect(await egg(page)).toMatchObject({ gray: false, still: true })
  })

  test('cerrar el reinicio sin elegir (Escape o un clic fuera) después de reiniciar no vuelve a borrar', async ({
    page,
  }) => {
    // Con la CPU seis veces más lenta, como el runner de CI: el clic o la tecla llegan antes
    // que cualquier script que la prueba mande a la vez, porque Chrome antepone la entrada.
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
    await page.goto(url)
    const reset = page.getByRole('dialog', { name: 'Reiniciar el progreso' })
    const open = async () => {
      await page.getByRole('button', { name: 'Más opciones' }).click()
      await page.getByRole('button', { name: 'Reiniciar el progreso' }).click()
      await expect(reset).toBeVisible()
    }
    /**
     * Cierra el diálogo y espera a su evento «close», que llega después, en otra tarea. El
     * oyente se pone, y se espera a que esté, antes de cerrar: puesto a la vez que el clic, el
     * «close» podía llegar antes que él y la prueba esperaba para siempre.
     */
    const closeBy = async (action: () => Promise<void>) => {
      await page.evaluate(() => {
        const dialog = document.querySelector<HTMLElement>('[data-ck-dialog="reset"]')!
        const flag = 'ckResetClosed'
        delete dialog.dataset[flag]
        dialog.addEventListener('close', () => setTimeout(() => (dialog.dataset[flag] = '')), {
          once: true,
        })
      })
      await action()
      await expect(page.locator('[data-ck-dialog="reset"][data-ck-reset-closed]')).toHaveCount(1)
    }
    await open()
    await closeBy(() => reset.getByRole('button', { name: 'Reiniciar', exact: true }).click())
    await stepBox(page, 1).check()
    await open()
    await closeBy(() => page.mouse.click(5, 5))
    await expect(stepBox(page, 1)).toBeChecked()
    await open()
    await closeBy(() => page.keyboard.press('Escape'))
    await expect(stepBox(page, 1)).toBeChecked()
  })

  test('una copia con el progreso roto no borra nada y lo dice', async ({ page }) => {
    await page.goto(url)
    await stepBox(page, 1).check()
    await page.getByRole('button', { name: 'Más opciones' }).click()
    await page.getByRole('button', { name: 'Copia de seguridad' }).click()
    await page.locator('[data-ck-restore]').setInputFiles({
      name: 'rota.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ app: 'ta-web', kind: 'checklist-progress', v: 1 })),
    })
    await expect(page.locator('.toast[data-visible]')).toHaveText(/no es una copia/)
    // El aviso sale por encima del diálogo abierto, donde se ve y se anuncia
    await expect(page.locator('dialog[open] .toast[data-visible]')).toHaveCount(1)
    await expect(stepBox(page, 1)).toBeChecked()
    expect((await stored(page)).steps).not.toEqual({})
  })

  test('desmarcar en Necesitarás un objeto marcado entero lo deja sin marcar en ese paso', async ({
    page,
  }) => {
    await page.addInitScript((key) => {
      if (localStorage.getItem(key)) return
      const owned = { 'x:kama': 1 }
      localStorage.setItem(
        key,
        JSON.stringify({ v: 1, quests: {}, steps: {}, prereqs: {}, owned, migrated: {} }),
      )
    }, KEY)
    await page.goto(url)
    const kama = step(page, 1).getByRole('checkbox', { name: `Ya tengo ${neb.labels.kama}` })
    await expect(kama).toBeChecked()
    await kama.uncheck()
    await expect(kama).not.toBeChecked()
    await page.reload()
    await expect(kama).not.toBeChecked()
  })

  test('«Completar paso» con el filtro Hechos abre el siguiente con su fila a la vista', async ({
    page,
  }) => {
    await page.goto(`${url}#paso-2`)
    await page.getByRole('button', { name: /^Hechos/ }).click()
    await step(page, 2).getByRole('button', { name: 'Completar paso 2' }).click()
    await expect(step(page, 3)).toBeVisible()
    const row = page.locator('.ck-row[data-n="3"]')
    await expect(row).toBeVisible()
    await expect(row).toHaveAttribute('aria-current', 'true')
  })

  // Un estado por prueba: tres pasadas de axe sobre la checklist en una sola rozaban el tiempo
  // de una prueba con la máquina cargada.
  const states = {
    'con progreso': async () => {},
    'con el menú abierto': async (page: Page) => {
      await page.getByRole('button', { name: 'Más opciones' }).click()
    },
    'con la copia de seguridad abierta': async (page: Page) => {
      await page.getByRole('button', { name: 'Más opciones' }).click()
      await page.getByRole('button', { name: 'Copia de seguridad' }).click()
    },
    'con el reinicio abierto, para borrar todo': async (page: Page) => {
      await page.getByRole('button', { name: 'Más opciones' }).click()
      await page.getByRole('button', { name: 'Reiniciar el progreso' }).click()
      await page.getByRole('checkbox', { name: 'Borrar absolutamente todo el progreso' }).check()
    },
  }
  for (const [state, open] of Object.entries(states)) {
    test(`pasa axe ${state}`, async ({ page }) => {
      await page.goto(url)
      // La casilla llega desactivada hasta que carga el progreso. Pulsarla antes hace que
      // Playwright reintente y, al reintentar, desplace la página con otra alineación: la fila 1
      // quedaba bajo la cabecera fija y axe la medía tapada (target-size).
      await expect(stepBox(page, 2)).toBeEnabled()
      await stepBox(page, 2).check()
      await open(page)
      await settled(page)
      expect(await axe(page)).toEqual([])
    })
  }
})
