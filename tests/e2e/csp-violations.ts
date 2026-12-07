import type { Page } from '@playwright/test'

/** Escucha las violaciones de la política en la página y en sus marcos; las devuelve a medida que llegan. */
export async function watchViolations(page: Page): Promise<string[]> {
  const violations: string[] = []
  await page.exposeFunction('__reportCspViolation', (violation: string) => {
    violations.push(violation)
  })
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (window as unknown as Record<string, (value: string) => void>)
        .__reportCspViolation
      report?.(
        `${event.disposition} ${event.effectiveDirective} ${event.blockedURI} en ${event.sourceFile}:${event.lineNumber}`,
      )
    })
  })
  return violations
}
