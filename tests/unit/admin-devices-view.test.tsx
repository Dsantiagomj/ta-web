// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// La vista «Cuentas por dispositivo», con la plantilla de Payload y el informe sustituidos. Lo
// que importa aquí: un editor no consulta nada, y un administrador ve cada navegador con sus
// cuentas y el botón de bloquear o desbloquear de cada una.

const template = vi.hoisted(() => ({ props: {} as Record<string, unknown> }))
const report = vi.hoisted(() => ({ sharedDevices: vi.fn() }))

vi.mock('@payloadcms/next/templates', () => ({
  DefaultTemplate: (props: Record<string, unknown> & { children: React.ReactNode }) => {
    template.props = props
    return <div data-template>{props.children}</div>
  },
}))
vi.mock('@payloadcms/ui', () => ({
  Gutter: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
}))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`)
  },
}))
vi.mock('@/lib/members/device-report', () => ({ sharedDevices: report.sharedDevices }))
vi.mock('@/components/admin/devices/actions', () => ({
  blockMemberAction: 'block-action',
  unblockMemberAction: 'unblock-action',
}))

const { DevicesView } = await import('@/components/admin/devices/DevicesView')

function props({
  user = { id: 1, role: 'admin' } as unknown,
  searchParams = {} as Record<string, string>,
} = {}) {
  const req = {
    user,
    i18n: { language: 'es', fallbackLanguage: 'es' },
    payload: { config: { routes: { admin: '/admin' } }, db: { drizzle: 'db' } },
  }
  return {
    initPageResult: {
      req,
      locale: { code: 'es' },
      permissions: {},
      visibleEntities: Object.freeze({
        collections: Object.freeze([]),
        globals: Object.freeze([]),
      }),
    },
    params: {},
    searchParams,
  } as never
}

const day = new Date('2026-12-14T15:00:00.000Z')

beforeEach(() => {
  report.sharedDevices.mockReset()
  report.sharedDevices.mockResolvedValue([])
})

describe('DevicesView', () => {
  it('sin sesión del panel, manda al inicio de sesión', async () => {
    await expect(DevicesView(props({ user: null }))).rejects.toThrow(
      'redirect:/admin/login?redirect=/admin/dispositivos',
    )
  })

  it('un editor ve que no es para él y no consulta el informe', async () => {
    const html = renderToStaticMarkup(await DevicesView(props({ user: { id: 2, role: 'editor' } })))
    expect(html).toContain('Esta página es solo para administradores.')
    expect(html).not.toContain('<form')
    expect(report.sharedDevices).not.toHaveBeenCalled()
  })

  it('sin navegadores compartidos lo dice', async () => {
    const html = renderToStaticMarkup(await DevicesView(props()))
    expect(report.sharedDevices).toHaveBeenCalledWith('db', { id: 1, role: 'admin' })
    expect(html).toContain('Ningún navegador tiene más de una cuenta.')
    expect(template.props.viewType).toBe('devices')
  })

  it('un administrador ve cada navegador con sus cuentas y bloquea o desbloquea', async () => {
    report.sharedDevices.mockResolvedValue([
      {
        deviceHash: 'abcdefgh-resto-del-hmac',
        label: 'abcdefgh',
        lastSeenAt: day,
        members: [
          {
            id: 'm1',
            name: 'Ana',
            email: 'ana@example.com',
            memberSince: day,
            signedUpHere: true,
            lastSeenAt: day,
            lastVisitAt: new Date('2026-12-27T18:00:00Z'),
            blocked: false,
          },
          {
            id: 'm2',
            name: 'Ana 2',
            email: 'ana2@example.com',
            memberSince: day,
            signedUpHere: false,
            lastSeenAt: day,
            lastVisitAt: day,
            blocked: true,
          },
        ],
      },
    ])
    const html = renderToStaticMarkup(
      await DevicesView(props({ searchParams: { notice: 'blocked' } })),
    )
    expect(html).toContain('Navegador abcdefgh')
    expect(html).not.toContain('resto-del-hmac')
    expect(html).toContain('ana@example.com')
    expect(html).toContain('se registró aquí')
    expect(html).toContain('solo entró aquí')
    expect(html).toContain('última visita el 27 de diciembre de 2026')
    expect(html).toContain('Bloquear cuenta')
    expect(html).toContain('Desbloquear')
    expect(html).toContain('Listo: la cuenta está bloqueada y sus sesiones se cerraron.')
  })

  it('un aviso desconocido no se pinta', async () => {
    const html = renderToStaticMarkup(await DevicesView(props({ searchParams: { notice: '<b>' } })))
    expect(html).not.toContain('role="status"')
  })
})
