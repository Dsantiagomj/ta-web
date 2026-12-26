import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import sharp from 'sharp'

import { MODES } from '../../src/lib/theme/theme.ts'
import { expectFilledButton } from './filled-button.ts'
import { formatDefects, lintLayout } from './layout-lint.ts'
import { locationOf } from './location.ts'
import { seedAchievement } from './seed/achievements.ts'
import { seedChecklists } from './seed/checklists.ts'
import { seedDofus } from './seed/dofus-guides.ts'
import { seedGuide } from './seed/guides.ts'

// La página de una checklist (prototipo A), sobre el Nebuloso que siembra scripts/seed-e2e.ts:
// tres pasos con un logro, un «detente aquí» y un «aquí se resuelve». El progreso tiene su
// propio archivo (checklist-progreso.spec.ts): aquí no se marca nada.

const neb = seedChecklists.nebuloso
const url = `/${neb.slug}`

async function axe(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  return results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }))
}

const step = (page: Page, n: number) => page.locator(`article#paso-${n}`)

// El paso abierto entra con un fundido: axe mide el contraste cuando ya ha terminado.
const settled = (page: Page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      // Sin los bucles infinitos del ambiente (DESIGN.md, Ambience), que nunca acaban.
      .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
      .every((a) => a.playState !== 'running'),
  )

test.describe('página de una checklist', () => {
  test('las migas, la cabecera con el huevo y la lista de pasos con el primero abierto', async ({
    page,
  }) => {
    const response = await page.goto(url)
    expect(response?.status()).toBe(200)
    await expect(page).toHaveTitle(new RegExp(neb.title))
    const crumbs = page.getByRole('navigation', { name: 'Ruta de navegación' })
    await expect(crumbs.getByRole('link', { name: neb.guide.name })).toHaveAttribute(
      'href',
      `/${neb.guide.slug}`,
    )
    await expect(page.getByRole('heading', { level: 1, name: neb.title })).toBeVisible()
    // El menú también enseña la descripción de cada checklist: se busca en la página.
    await expect(page.locator('#contenido').getByText(neb.description)).toBeVisible()
    await expect(page.locator('.ck-egg img')).toBeVisible()

    const rows = page.getByRole('list', { name: 'Pasos' }).getByRole('listitem')
    await expect(rows).toHaveCount(3)
    await expect(rows.first()).toContainText(seedAchievement.name)
    await expect(rows.first()).toContainText(neb.zone)
    await expect(step(page, 1).locator('.ck-dh__zone')).toHaveText(neb.zone)
    await expect(step(page, 1)).toBeVisible()
    await expect(step(page, 2)).toBeHidden()
  })

  test('«Siguiente» y «Completar» son los botones rellenos', async ({ page }) => {
    await page.goto(url)
    const next = page.locator('.ck-next')
    const complete = step(page, 1).locator('.ck-complete')
    await expect(next).toBeEnabled()
    await expect(complete).toBeEnabled()
    await expectFilledButton(next)
    await expectFilledButton(complete)
  })

  // Opción D de Torre: una checklist va en un solo color, el acento; ningún tono por elemento.
  test('un solo color: los números y el paso abierto en el acento, las misiones con su línea', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(url)
    const token = (name: string) =>
      page.evaluate((n) => {
        const probe = document.createElement('span')
        probe.style.color = `var(${n})`
        document.body.append(probe)
        const value = getComputedStyle(probe).color
        probe.remove()
        return value
      }, name)
    const accent = await token('--color-accent')
    for (const n of await page.locator('.ck-row__n').all())
      await expect(n).toHaveCSS('color', accent)
    await expect(page.locator('.ck-row__z').first()).toHaveCSS(
      'color',
      await token('--color-muted'),
    )
    await expect(page.locator('.ck-row[aria-current="true"]')).toHaveCSS(
      'box-shadow',
      `${accent} 0px 0px 0px 2px inset`,
    )
    const quest = step(page, 1).locator('.ck-q').first()
    await expect(quest).toHaveCSS('border-top-width', '1px')
    await expect(quest).toHaveCSS('border-top-color', await token('--color-line'))
    await quest.hover()
    await expect(quest).toHaveCSS('border-top-color', accent)
    await expect(page.locator('.ck .progress__fill')).toHaveCSS('background-color', accent)
    // Ningún elemento de la página lleva un tono de la variedad.
    expect(
      await page.evaluate(
        () =>
          [...document.querySelectorAll('main *')].filter(
            (el) => getComputedStyle(el).getPropertyValue('--v').trim() !== '',
          ).length,
      ),
    ).toBe(0)
  })

  test('el texto de Torre tal cual, con el logro enlazado, y la misión con su guía y su nivel', async ({
    page,
  }) => {
    await page.goto(url)
    const first = step(page, 1)
    await expect(first.locator('.ck-text')).toHaveText(neb.steps.first)
    await expect(
      first.locator('.ck-text').getByRole('link', { name: seedAchievement.name }),
    ).toHaveAttribute('href', `/${seedAchievement.slug}`)
    const quest = first.locator('.ck-q').first()
    const guideLink = quest.getByRole('link', {
      name: `${seedGuide.title} (se abre en otra pestaña)`,
    })
    await expect(guideLink).toHaveAttribute('href', `/${seedGuide.slug}`)
    // La guía se abre en otra pestaña: la checklist se queda donde estaba.
    await expect(guideLink).toHaveAttribute('target', '_blank')
    await expect(guideLink).toHaveAttribute('rel', 'noopener')
    await expect(quest).toContainText(`Niv. ${seedGuide.level}`)
    // Sin sección de logros debajo de Necesitarás: el logro ya va enlazado en el texto.
    await expect(first.getByRole('region', { name: 'Logros' })).toHaveCount(0)
  })

  test('Necesitarás: los objetos copian su nombre; «Kama» y «Captura de almas» son texto', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto(url)
    const needs = step(page, 1).getByRole('region', { name: 'Necesitarás' })
    await expect(needs.getByRole('heading', { name: 'Recursos' })).toBeVisible()
    await expect(needs.getByText(neb.labels.kama, { exact: true })).toBeVisible()
    await expect(needs.getByText(neb.labels.spell, { exact: true })).toBeVisible()
    await expect(needs.getByText(neb.labels.spellNote)).toBeVisible()
    await expect(needs.getByRole('button', { name: `Copiar ${neb.labels.kama}` })).toHaveCount(0)
    const item = seedDofus.ocre.needsItems[0]!.name
    await needs.getByRole('button', { name: `Copiar ${item}` }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(item)
  })

  test('un tramo resaltado nunca se sale de su párrafo, ancho a ancho', async ({ page }) => {
    await page.goto(url)
    await expect(step(page, 1)).toBeVisible()
    // El texto del paso 23 del Nebuloso de dev, en un párrafo del paso de 180 a 420px.
    const worst = await page.evaluate(() => {
      const p = document.createElement('p')
      p.className = 'ck-text'
      p.innerHTML =
        'Logro "El pozo del loco", misión 5: Las arenas del tiempo. ' +
        '<mark class="hl hl--stop">Avanza hasta tener que pasar la mazmorra de Vórtex.</mark> ' +
        '<mark class="hl hl--resolve">Pasa la mazmorra y termina las etapas 22 y 23.</mark>'
      document.querySelector('article#paso-1 .ck-dh__main')!.append(p)
      let out = -Infinity
      for (let width = 180; width <= 420; width++) {
        p.style.width = `${width}px`
        const right = p.getBoundingClientRect().right
        for (const mark of p.querySelectorAll('mark')) {
          for (const rect of mark.getClientRects()) out = Math.max(out, rect.right - right)
        }
      }
      return out
    })
    expect(worst).toBeLessThanOrEqual(0.5)
  })

  test('el nombre de cada paso en la lista se lee entero, sin puntos suspensivos', async ({
    page,
  }) => {
    for (const width of [390, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      // El nombre más largo del Nebuloso de dev.
      await page
        .locator('.ck-row__t')
        .first()
        .evaluate((title) => {
          title.textContent = 'Misión: Hablar con el dios Anutrof'
        })
      const defects = await lintLayout(page, '.ck-rows')
      expect(defects, `${width}px:\n${formatDefects(defects)}`).toEqual([])
    }
  })

  test('el título del paso nunca va una palabra por línea, en ningún ancho', async ({ page }) => {
    for (const width of [390, 768, 1024, 1100, 1200, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(`${url}#paso-1`)
      await expect(step(page, 1)).toBeVisible()
      for (const title of ['Las apariencias engañan', 'El perforar se va a acabar']) {
        await step(page, 1)
          .locator('.ck-dh__t')
          .evaluate((h2, text) => {
            h2.lastChild!.textContent = text
            // Con el icono del paso al lado, como en dev: el título se queda con menos ancho.
            if (!h2.parentElement!.querySelector('.well')) {
              h2.insertAdjacentHTML('beforebegin', '<span class="well" aria-hidden="true"></span>')
            }
          }, title)
        const defects = await lintLayout(page, 'article#paso-1 .ck-dh__title')
        expect(defects, `${width}px, «${title}»:\n${formatDefects(defects)}`).toEqual([])
      }
      await page.goto('about:blank')
    }
  })

  test('Necesitarás: la cantidad y el nombre en una línea, y la alternativa debajo a todo lo ancho', async ({
    page,
  }) => {
    const { noteRow } = neb
    for (const width of [1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(`${url}#paso-3`)
      const row = step(page, 3).locator('.ck-need', { hasText: noteRow.name })
      await expect(row).toBeVisible()
      // Las tres cajas en el mismo fotograma: el paso entra moviéndose (a 768px sube desde
      // abajo) y, medidas de una en una, cada caja sale de un momento distinto.
      const { amount, name, note } = await row.evaluate((el, text) => {
        const box = (part: Element | null | undefined) => {
          const { x, y, height } = part!.getBoundingClientRect()
          return { x, y, height }
        }
        const holders = [...el.querySelectorAll('*')].filter((part) =>
          part.textContent.includes(text),
        )
        return {
          amount: box(el.querySelector('b')),
          name: box(el.querySelector('.copyname__t')),
          note: box(holders.at(-1)),
        }
      }, noteRow.note)
      const where = `${width}px`
      expect(Math.abs(amount.y - name.y), `${where}: «1 ×» en la línea del nombre`).toBeLessThan(3)
      expect(note.y, `${where}: la alternativa, debajo`).toBeGreaterThanOrEqual(
        name.y + name.height - 1,
      )
      expect(Math.abs(note.x - amount.x), `${where}: desde el borde del texto`).toBeLessThan(1)
      expect(note.height, `${where}: «${noteRow.note}» en una línea`).toBeLessThan(24)
      await page.goto('about:blank')
    }
  })

  test('el paso que para: su rojo, los objetivos de la misión con la línea y sus coordenadas', async ({
    page,
  }) => {
    await page.goto(url)
    await page.getByRole('list', { name: 'Pasos' }).getByRole('link', { name: /^2/ }).click()
    const second = step(page, 2)
    await expect(second).toBeVisible()
    await expect(page).toHaveURL(/#paso-2$/)
    await expect(second.locator('mark.hl--stop')).toHaveText(neb.steps.stop)
    await expect(second.getByText('Hasta dónde llegar')).toBeVisible()
    await expect(second.getByText('se cierra en el 3')).toBeVisible()

    const route = second.locator('.ck-route > li')
    const { objectives, stopObjective } = neb.stopQuest
    await expect(route).toHaveCount(objectives.length + 1)
    await expect(route.nth(stopObjective)).toHaveClass(/ck-line--stop/)
    await expect(route.nth(stopObjective)).toHaveText(neb.steps.stop)
    await expect(route.nth(stopObjective + 1)).toContainText('Muestra de sangre')

    // Quién la da y las coordenadas, como chips que copian /travel.
    const quest = second.locator('.ck-q').first()
    await expect(quest.locator('[data-ck-npc]')).toHaveText(neb.stopQuest.npc)
    await expect(
      quest.getByRole('button', { name: /\[-8,-4\], copiar \/travel -8,-4/ }),
    ).toBeVisible()
    // Y la subzona de cada objetivo, solo cuando cambia
    const [first, last] = neb.stopQuest.subareas
    await expect(quest.locator('.ck-o__a')).toHaveText([first!.name, last!.name])
    await expect(quest.locator('.ck-o').last().locator('.ck-o__a')).toHaveText(last!.name)
  })

  test('el paso que resuelve: su verde y a qué paso lleva', async ({ page }) => {
    await page.goto(`${url}#paso-3`)
    const third = step(page, 3)
    await expect(third).toBeVisible()
    await expect(third.locator('mark.hl--resolve')).toHaveText(neb.steps.resolve)
    await third.getByRole('link', { name: 'cierra el 2' }).click()
    await expect(step(page, 2)).toBeVisible()
    await expect(third).toBeHidden()
  })

  test('Objetos suma lo que piden los pasos y deja fuera lo que no cuenta', async ({ page }) => {
    await page.goto(url)
    await page.getByRole('tab', { name: /Objetos/ }).click()
    const panel = page.getByRole('tabpanel', { name: /Objetos/ })
    await expect(panel).toBeVisible()
    const pico = panel.locator('.ck-slot', { hasText: seedDofus.ocre.needsItems[0]!.name })
    await expect(pico).toContainText('5')
    await expect(pico).toContainText('Pasos 1 y 3')
    await expect(panel.getByText(neb.labels.kama, { exact: true })).toBeVisible()
    await expect(panel.getByText(neb.labels.spell, { exact: true })).toHaveCount(0)
    // Los grupos de Torre filtran los objetos
    await panel.getByRole('button', { name: 'Almas' }).click()
    await expect(pico).toBeHidden()
  })

  test('Objetos: un nombre largo no va una palabra por línea', async ({ page }) => {
    for (const width of [390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(url)
      await page.getByRole('tab', { name: /Objetos/ }).click()
      const name = page.locator('#ck-p-obj .ck-slot__n').first()
      await expect(name).toBeVisible()
      await name.evaluate((text) => {
        text.textContent = 'Hongos micosianos congelados'
      })
      const defects = await lintLayout(page, '#ck-p-obj')
      expect(defects, `${width}px:\n${formatDefects(defects)}`).toEqual([])
    }
  })

  test('Objetos: el buscador deja los objetos que tienen lo escrito en su nombre', async ({
    page,
  }) => {
    await page.goto(url)
    await page.getByRole('tab', { name: /Objetos/ }).click()
    const panel = page.getByRole('tabpanel', { name: /Objetos/ })
    const search = panel.getByRole('searchbox', { name: 'Buscar un objeto por su nombre' })
    const pico = panel.locator('.ck-slot', { hasText: seedDofus.ocre.needsItems[0]!.name })
    const kama = panel.locator('.ck-slot', { hasText: neb.labels.kama })
    await expect(kama).toBeVisible()
    // Sin importar mayúsculas ni tildes
    await search.fill('PÍCO')
    await expect(pico).toBeVisible()
    await expect(kama).toBeHidden()
    await search.fill('nada parecido')
    await expect(panel.locator('.ck-slot:not([hidden])')).toHaveCount(0)
    await expect(panel.getByText('Ningún objeto tiene «nada parecido».')).toBeVisible()
    await search.fill('')
    await expect(kama).toBeVisible()
    await expect(panel.getByText('Ningún objeto tiene «nada parecido».')).toBeHidden()
  })

  test('Prerrequisitos: la introducción y los grupos de Torre', async ({ page }) => {
    await page.goto(url)
    await page.getByRole('tab', { name: /Prerrequisitos/ }).click()
    const panel = page.getByRole('tabpanel', { name: /Prerrequisitos/ })
    await expect(panel.getByText(neb.intro)).toBeVisible()
    for (const group of neb.prerequisites) {
      await expect(panel.getByRole('heading', { name: group.title })).toBeVisible()
      // Cada prerrequisito es una tarjeta cuya casilla lleva el texto de Torre tal cual.
      await expect(panel.getByRole('checkbox', { name: group.rows[0]!.text })).toBeVisible()
    }
    // La tarjeta parte el texto: «Captura de almas» y, debajo, «Obligatorio».
    const spell = panel.locator('.ck-pre', { hasText: 'Captura de almas' })
    await expect(spell.locator('.ck-pre__t')).toHaveText('Captura de almas')
    await expect(spell.locator('.ck-pre__d')).toHaveText('Obligatorio')
    await expect(page.getByRole('searchbox')).toBeHidden()
  })

  test('Prerrequisitos: pulsar la tarjeta la marca y el grupo cuenta los hechos', async ({
    page,
  }) => {
    await page.goto(url)
    await page.getByRole('tab', { name: /Prerrequisitos/ }).click()
    const panel = page.getByRole('tabpanel', { name: /Prerrequisitos/ })
    const group = panel.locator('.ck-pg', { hasText: neb.prerequisites[0]!.title })
    const box = group.getByRole('checkbox', { name: neb.prerequisites[0]!.rows[0]!.text })
    await expect(box).toBeEnabled()
    await expect(group.locator('.ck-pg__n')).toHaveText('0/1')
    // En cualquier punto de la tarjeta: aquí su icono, luego su centro.
    await group
      .locator('.ck-pre')
      .first()
      .click({ position: { x: 24, y: 24 } })
    await expect(box).toBeChecked()
    await expect(group.locator('.ck-pg__n')).toHaveText('1/1')
    await group.locator('.ck-pre').first().click()
    await expect(box).not.toBeChecked()
    await expect(group.locator('.ck-pg__n')).toHaveText('0/1')
  })

  test('el buscador deja los pasos que tienen lo escrito, o el número', async ({ page }) => {
    await page.goto(url)
    const search = page.getByRole('searchbox', { name: 'Buscar un paso por número o texto' })
    const rows = page.locator('.ck-row:not([hidden])')
    await search.fill('rey')
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toHaveAttribute('data-n', '3')
    await search.fill('2')
    await expect(rows).toHaveCount(1)
    await search.fill('nada parecido')
    await expect(rows).toHaveCount(0)
    await expect(page.getByText('Ningún paso tiene «nada parecido».')).toBeVisible()
  })

  test('en el móvil el paso se abre en una hoja y al cerrarla vuelve a la lista', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url)
    await expect(step(page, 1)).toBeHidden()
    const row = page.getByRole('list', { name: 'Pasos' }).getByRole('link', { name: /^2/ })
    await row.click()
    const sheet = page.getByRole('dialog', { name: 'Paso 2' })
    await expect(sheet).toBeVisible()
    await expect(sheet.locator('mark.hl--stop')).toHaveText(neb.steps.stop)
    await settled(page)
    expect(await axe(page)).toEqual([])
    await sheet.getByRole('button', { name: 'Cerrar el paso' }).click()
    await expect(sheet).toBeHidden()
    await expect(row).toBeFocused()
  })

  test('un enlace a una pestaña la abre, también en el escritorio, y no cambia la dirección', async ({
    page,
  }) => {
    await page.goto(`${url}#ck-p-obj`)
    await expect(page.getByRole('tab', { name: /Objetos/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(page.getByRole('tabpanel', { name: /Objetos/ })).toBeVisible()
    await expect(page).toHaveURL(/#ck-p-obj$/)
    await page.getByRole('tab', { name: 'Diario' }).click()
    await expect(step(page, 1)).toBeVisible()
  })

  test('en el móvil, el banner del paso lleva en la hoja su fondo y su borde', async ({ page }) => {
    // Los mismos que al lado de la lista: la hoja va fuera de .ck, que era quien daba el color.
    const look = (banner: Locator) =>
      banner.evaluate((el) => {
        const { backgroundImage, borderTopColor } = getComputedStyle(el)
        return { backgroundImage, borderTopColor }
      })
    for (const mode of ['dark', 'light']) {
      await page.setViewportSize({ width: 1280, height: 844 })
      await page.goto(`${url}#paso-2`)
      await page.evaluate((value) => (document.documentElement.dataset.mode = value), mode)
      const beside = page.locator('[data-ck-pane] .ck-step[data-open][data-step="2"] .ck-dh__ban')
      await expect(beside).toBeVisible()
      const wanted = await look(beside)
      expect(wanted.backgroundImage).toContain('gradient')

      await page.setViewportSize({ width: 390, height: 844 })
      await page.getByRole('list', { name: 'Pasos' }).getByRole('link', { name: /^2/ }).click()
      const inSheet = page.locator('[data-ck-sheet][open] .ck-dh__ban')
      await expect(inSheet).toBeVisible()
      expect(await look(inSheet)).toEqual(wanted)
    }
  })

  test('en el móvil, un toque dentro de la hoja no la cierra; uno fuera, sí', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url)
    await page.getByRole('list', { name: 'Pasos' }).getByRole('link', { name: /^2/ }).click()
    const sheet = page.getByRole('dialog', { name: 'Paso 2' })
    await expect(sheet).toBeVisible()
    await settled(page)
    // La esquina de arriba de la hoja, al lado del asa: el clic cae en el propio <dialog>.
    // Al cerrarse sigue pintada un momento (su transición): se mira el atributo open.
    const dialog = page.locator('[data-ck-sheet]')
    await sheet.click({ position: { x: 8, y: 8 } })
    await page.waitForTimeout(300)
    await expect(dialog).toHaveAttribute('open', '')
    // Encima de la hoja, en el fondo.
    await page.mouse.click(195, 20)
    await expect(dialog).not.toHaveAttribute('open')
  })

  test('en el móvil, «Más opciones» va en la fila del buscador, no sola debajo', async ({
    page,
  }) => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(url)
      const search = (await page.locator('.ck-tabsrow .ck-find').boundingBox())!
      const more = page.locator('[data-ck-more]')
      await expect(more).toBeEnabled()
      const button = (await more.boundingBox())!
      expect(Math.abs(button.y + button.height / 2 - (search.y + search.height / 2))).toBeLessThan(
        2,
      )
      expect(button.x).toBeGreaterThan(search.x + search.width)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
    }
  })

  test('en el móvil, las flechas recorren la lista y Intro abre el paso', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(url)
    // La isla llega con import(): las pestañas pasan a serlo cuando ya escucha el teclado.
    await expect(page.getByRole('tablist')).toBeVisible()
    const links = page.getByRole('list', { name: 'Pasos' }).getByRole('link')
    await links.first().focus()
    await page.keyboard.press('ArrowDown')
    await expect(links.nth(1)).toBeFocused()
    await expect(page.getByRole('dialog')).toBeHidden()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Paso 2' })).toBeVisible()
  })

  // El Diario mide casi toda la pantalla y empieza a media altura, así que su parte de abajo
  // queda fuera de la vista. La rueda sobre el paso abierto o sobre la lista recorre el panel
  // y, al llegar a su final, mueve la página: no hace falta ir a un lateral para bajar.
  test('en el escritorio, la rueda sobre el paso o sobre la lista acaba moviendo la página', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 800 })
    for (const pane of ['.ck-step[data-open] .ck-step__scroll', '.ck-list']) {
      await page.goto(url)
      await settled(page)
      const box = await page.locator(pane).boundingBox()
      if (!box) throw new Error(`${pane} no está en la página`)
      await page.mouse.move(box.x + box.width / 2, box.y + 40)
      for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 400)
      await expect.poll(() => page.evaluate(() => scrollY), { message: pane }).toBeGreaterThan(0)
    }
  })

  test('sin JavaScript se ven el primer paso y las tres partes, cada paso enlaza su página, y no sale el buscador', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto(url)
    await expect(step(page, 1)).toBeVisible()
    await expect(page.locator('[data-ck-placeholder]')).toBeHidden()
    const rows = page.getByRole('list', { name: 'Pasos' })
    await expect(rows.getByRole('link', { name: /^2/ })).toHaveAttribute('href', `${url}/paso/2`)
    await expect(page.locator('#ck-p-pre')).toBeVisible()
    await expect(page.locator('#ck-p-obj')).toBeVisible()
    await expect(page.locator('#ck-p-obj').getByRole('link')).toHaveAttribute(
      'href',
      `${url}/objetos`,
    )
    await expect(page.locator('.ck-hold--totals')).toBeHidden()
    await expect(page.locator('.ck-find')).toHaveCount(1)
    await expect(page.locator('.ck-find')).toBeHidden()
    await context.close()
  })

  for (const mode of MODES) {
    test(`pasa axe (WCAG 2.2 AA) en Arcano ${mode}`, async ({ page, context, baseURL }) => {
      await context.addCookies([{ name: 'ta-mode', value: mode, url: baseURL! }])
      await page.goto(`${url}#paso-2`)
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      await expect(step(page, 2).locator('.coord').first()).toBeVisible()
      await settled(page)
      expect(await axe(page)).toEqual([])
      await page.getByRole('tab', { name: /Objetos/ }).click()
      await expect(page.locator('#ck-p-obj .ck-slot').first()).toBeVisible()
      await settled(page)
      expect(await axe(page)).toEqual([])
    })
  }
})

test('una checklist En preparación lleva a la de Squarespace', async ({ request }) => {
  const { silvestre } = seedChecklists
  const response = await request.get(`/${silvestre.slug}`, { maxRedirects: 0 })
  expect(response.status()).toBe(307)
  expect(locationOf(response.headers())).toBe(silvestre.legacyHref)
})

// Una checklist es de un solo color (DESIGN.md, Dofus checklist): un jefe sin imagen lleva el
// icono de combate, que fuera de las checklists va en un rombo del tono 1, y aquí en el neutro.
test('el hueco del combate de un jefe sin imagen lleva el rombo neutro', async ({ page }) => {
  await page.goto(url)
  const [frame, neutral] = await page.locator('main.ck').evaluate((main) => {
    const well = document.createElement('span')
    well.className = 'well'
    well.dataset.icon = 'combat'
    const probe = document.createElement('i')
    probe.style.color = 'var(--color-well-line)'
    main.append(well, probe)
    const out = [getComputedStyle(well, '::before').borderTopColor, getComputedStyle(probe).color]
    well.remove()
    probe.remove()
    return out
  })
  expect(frame).toBe(neutral)
})

test('la ventana lleva el radio de 8px y el filete de las líneas, como el prototipo', async ({
  page,
}) => {
  await page.goto(url)
  const look = await page.locator('.ck-win').evaluate((win) => {
    const probe = document.createElement('i')
    probe.style.color = 'var(--color-line)'
    win.append(probe)
    const line = getComputedStyle(probe).color
    probe.remove()
    const s = getComputedStyle(win)
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    return { border: s.borderTopColor, line, radius: parseFloat(s.borderTopLeftRadius) / rem }
  })
  expect(look.border).toBe(look.line)
  expect(look.radius).toBeCloseTo(0.5)
})

// «Marcar todo», la copia de seguridad y reiniciar son botones secundarios (DESIGN.md,
// Components): relleno raised y tinta, no el contorno en el acento de antes de la opción D.
test('«Marcar todo» es el botón secundario, sin el contorno en el acento', async ({ page }) => {
  await page.goto(url)
  const button = page.locator('[data-ck-pre="all"]')
  await expect(button).toBeAttached()
  const look = await button.evaluate((el) => {
    const probe = document.createElement('i')
    el.parentElement!.append(probe)
    const token = (name: string) => {
      probe.style.color = `var(${name})`
      return getComputedStyle(probe).color
    }
    const out = {
      raised: token('--color-raised'),
      ink: token('--color-ink'),
      accent: token('--color-accent'),
      background: getComputedStyle(el).backgroundColor,
      color: getComputedStyle(el).color,
      border: getComputedStyle(el).borderTopColor,
    }
    probe.remove()
    return out
  })
  expect(look.background).toBe(look.raised)
  expect(look.color).toBe(look.ink)
  expect(look.border).not.toBe(look.accent)
})

// La × de borrar de los campos de búsqueda salía azul del navegador en el modo claro. Chrome no
// da su estilo calculado, así que se mira la captura: ningún píxel azul en el campo.
test('la × del buscador va en el color del tema, no en el azul del navegador', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([{ name: 'ta-mode', value: 'light', url: baseURL! }])
  await page.goto(url)
  const search = page.locator('input[type="search"]:visible').first()
  await search.fill('ab')
  const { data, info } = await sharp(await search.screenshot())
    .raw()
    .toBuffer({ resolveWithObject: true })
  let blue = 0
  for (let at = 0; at < data.length; at += info.channels) {
    const [r, g, b] = [data[at], data[at + 1], data[at + 2]]
    if (b > r + 60 && b > g + 30) blue += 1
  }
  expect(blue).toBe(0)
})

test('a 390px un número de paso de tres cifras no toca el nombre del paso', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(url)
  const row = page.locator('.ck-row__b').first()
  await expect(row).toBeVisible()
  const gap = await row.evaluate((button) => {
    const number = button.querySelector('.ck-row__n')!
    number.textContent = '188'
    const name = button.querySelector('.ck-row__x')!
    const range = document.createRange()
    range.selectNodeContents(number)
    return name.getBoundingClientRect().left - range.getBoundingClientRect().right
  })
  // El número cabe en su columna: entre él y el nombre queda al menos el hueco de la rejilla.
  expect(gap).toBeGreaterThanOrEqual(8)
})

test('el nivel de una misión cae en la misma columna tenga casilla o no', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(url)
  const quest = step(page, 1).locator('.ck-q').first()
  await expect(quest.locator('.ck-q__hit')).toBeEnabled()
  // Una de «Solo tomarla» se pinta sin casilla: la misma fila sin el botón, al lado.
  const edges = await quest.evaluate((row) => {
    const take = row.cloneNode(true) as HTMLElement
    take.querySelector('.ck-q__hit')?.remove()
    row.after(take)
    const right = (el: Element) => el.querySelector('.ck-q__lv')!.getBoundingClientRect().right
    return [right(row), right(take)]
  })
  expect(edges[1]).toBeCloseTo(edges[0], 0)
})

test('el texto de ejemplo del buscador cabe entero: en el móvil, «Buscar paso» (UX-17)', async ({
  page,
}) => {
  const search = page.getByRole('searchbox', { name: 'Buscar un paso por número o texto' })
  for (const [width, placeholder] of [
    [390, 'Buscar paso'],
    [1280, 'Buscar paso por número o texto'],
  ] as const) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(url)
    await expect(search).toHaveAttribute('placeholder', placeholder)
    // Cabe en la caja del campo, sin cortarse.
    const room = await search.evaluate((input: HTMLInputElement) => {
      const style = getComputedStyle(input)
      const context = document.createElement('canvas').getContext('2d')!
      context.font = style.font
      const free =
        input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      return free - context.measureText(input.placeholder).width
    })
    expect(room, `a ${width}px`).toBeGreaterThanOrEqual(0)
  }
})
