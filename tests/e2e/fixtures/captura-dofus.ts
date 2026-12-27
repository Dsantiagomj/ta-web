import type { Browser } from '@playwright/test'

type Row = { name: string; level: number }

/**
 * Una captura de la ventana de Misiones de Dofus, dibujada: las pestañas (la abierta, en dorado) y
 * las misiones con su «Niv.» a la derecha. No es una captura de un jugador: aquí solo hay lo que el
 * lector mira, con los nombres de la semilla.
 */
export async function questJournal(
  browser: Browser,
  { rows, tab = 'Terminadas' }: { rows: Row[]; tab?: 'Terminadas' | 'En proceso' },
): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const color = (name: string) => (name === tab ? '#e8b84a' : '#b9b9b4')
  await page.setContent(`
    <style>
      body { margin: 0; background: #14150f; font: 17px Arial, 'Liberation Sans', sans-serif; }
      main { position: absolute; left: 300px; top: 60px; width: 560px; height: 560px;
             padding: 20px 30px; background: #24251f; color: #dcdcd4; }
      nav { display: flex; gap: 60px; margin: 20px 0 30px; }
      p { display: flex; justify-content: space-between; margin: 0; line-height: 44px; }
    </style>
    <main>
      <div>Misiones</div>
      <nav>
        <span style="color: ${color('En proceso')}">En proceso (4)</span>
        <span style="color: ${color('Terminadas')}">Terminadas (${rows.length + 1})</span>
      </nav>
      ${rows.map(({ name, level }) => `<p><span>${name}</span><span>Niv. ${level}</span></p>`).join('')}
    </main>`)
  const buffer = await page.screenshot()
  await page.close()
  return { name: `${tab}.png`, mimeType: 'image/png', buffer }
}
