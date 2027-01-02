import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { InvitationCard, type InvitationViewer } from '@/components/members/grupo/InvitationCard'
import type { Invitation, InvitationState } from '@/lib/members/groups'

// PREM-7, S5. La tarjeta de /grupo/<código> en cada estado: los textos del prototipo, los
// enlaces y qué se enseña a quien mira.
const CODE = 'AbCdEfGhIjKlMnOp'
const checklist = { name: 'Checklist del Dofus Silvestre', slug: 'dofus-silvestre', egg: null }
const faces = [
  { name: 'Lin', head: '/img/game/cabezas/ocra-mujer.webp' },
  { name: 'Kiwi', head: null },
]

const invitation = (state: InvitationState, extra: Partial<Invitation> = {}): Invitation => ({
  checklistId: 1,
  owner: { name: 'Lin', head: faces[0]!.head },
  faces,
  count: 2,
  max: 8,
  state,
  joinedAs: null,
  ...extra,
})

const render = (
  state: InvitationState,
  viewer: InvitationViewer,
  extra: Partial<Invitation> = {},
) =>
  renderToStaticMarkup(
    <InvitationCard
      code={CODE}
      checklist={checklist}
      invitation={invitation(state, extra)}
      viewer={viewer}
    />,
  )

const signedIn: InvitationViewer = {
  signedIn: true,
  welcomeHref: '/cuenta/bienvenida?next=%2Fgrupo%2F' + CODE,
  characters: [
    {
      id: 'a',
      name: 'Rui',
      detail: 'Yopuka · Tal Kasha',
      head: '/img/game/cabezas/yopuka-hombre.webp',
    },
    { id: 'b', name: 'Mora', detail: 'Xelor', head: null },
  ],
}

describe('InvitationCard', () => {
  it('con sesión y enlace abierto: título, caras, personajes, aviso y los dos botones', () => {
    const html = render('open', signedIn)
    expect(html).toContain('Lin te invita a hacer esta checklist en grupo')
    expect(html).toContain('2 de 8 en el grupo')
    expect(html).toContain('Checklist del Dofus Silvestre')
    expect(html).toContain('¿Con qué personaje entras?')
    expect(html).toContain('<input type="radio" name="profile" checked="" value="a"/>')
    expect(html).toContain('<input type="radio" name="profile" value="b"/>')
    expect(html).toContain('Rui')
    expect(html).toContain('Yopuka · Tal Kasha')
    expect(html).toContain(
      'El grupo verá el nombre del personaje, su cara y su avance en esta checklist. Nada más: ni tu correo ni tus otros personajes.',
    )
    expect(html).toContain('Unirme al grupo')
    expect(html).toMatch(/<a[^>]*href="\/dofus-silvestre"[^>]*>Ahora no<\/a>/)
  })

  it('sin sesión: «Crear cuenta» y «Entrar» vuelven a la invitación con ?next=', () => {
    const html = render('open', { signedIn: false })
    const next = encodeURIComponent(`/grupo/${CODE}`)
    expect(html).toContain(`href="/entrar/registro?next=${next}">Crear cuenta`)
    expect(html).toContain(`href="/entrar?next=${next}">Entrar`)
    expect(html).not.toContain('Unirme al grupo')
  })

  it('con sesión pero sin personaje creado lleva a crearlo y volver', () => {
    const html = render('open', { ...signedIn, characters: [] })
    expect(html).toContain('Crear mi personaje')
    expect(html).toContain(`href="${signedIn.welcomeHref}"`)
    expect(html).not.toContain('Unirme al grupo')
  })

  it('caducado: lo dice y pide uno nuevo al dueño, sin formulario', () => {
    const html = render('expired', signedIn)
    expect(html).toContain('Este enlace caducó')
    expect(html).toContain('Pídele a Lin uno nuevo.')
    expect(html).toContain('Ver la checklist')
    expect(html).not.toContain('Unirme al grupo')
  })

  it('lleno: dice 8 personas y el dueño puede mandar otro enlace', () => {
    const html = render('full', signedIn, { count: 8 })
    expect(html).toContain('El grupo está lleno')
    expect(html).toContain('8 de 8 en el grupo')
    expect(html).toContain(
      'Un grupo tiene hasta 8 personas. Si alguien sale, Lin te puede mandar otro enlace.',
    )
  })

  it('en pausa: no dice que a Lin se le terminó Premium', () => {
    const html = render('paused', signedIn)
    expect(html).toContain('Ahora no se puede entrar')
    expect(html).toContain('no acepta gente nueva por ahora')
    expect(html).not.toMatch(/Premium/)
    expect(html).not.toContain('Unirme al grupo')
  })

  it('ya dentro: con qué personaje entró y a la checklist', () => {
    const html = render('member', signedIn, { joinedAs: 'Kiwi' })
    expect(html).toContain('Ya estás en este grupo')
    expect(html).toContain('Entraste con <b>Kiwi</b>')
    expect(html).toMatch(/<a[^>]*href="\/dofus-silvestre"[^>]*>Ir a la checklist<\/a>/)
  })

  it('una cara sin cabeza enseña la inicial del personaje', () => {
    expect(render('open', { signedIn: false })).toMatch(/title="Kiwi">K</)
  })

  // La isla: quienes ya están, de cuerpo entero, y el sitio de quien mira.
  const scene = (html: string) => html.slice(html.indexOf('side__scene'))
  const bodies = (html: string) => scene(html).match(/cuerpos\/[\w-]+\.avif/g) ?? []
  const people = (html: string) => scene(html).match(/class="gp-in/g)?.length ?? 0

  it('en la isla están los del grupo y queda un sitio libre', () => {
    const html = render('open', signedIn)
    expect(bodies(html)).toEqual(['cuerpos/ocra-mujer.avif'])
    // Lin, la sombra de Kiwi, que no tiene clase, y el sitio libre.
    expect(people(html)).toBe(3)
    expect(html).toContain('id="gp-seat"')
  })

  it('lleno o en pausa no hay sitio libre; caducado, la isla está vacía', () => {
    const crowd = Array.from({ length: 8 }, (_, i) => ({ name: `P${i}`, head: faces[0]!.head }))
    const full = render('full', signedIn, { faces: crowd, count: 8 })
    expect(bodies(full)).toHaveLength(8)
    expect(new Set(scene(full).match(/--x:[\d.]+;--y:[\d.]+/g)).size).toBe(8)
    for (const html of [full, render('paused', signedIn), render('expired', signedIn)]) {
      expect(html).not.toContain('gp-seat')
    }
    expect(people(render('expired', signedIn))).toBe(0)
  })

  it('ya dentro, su personaje está en el sitio de delante y una sola vez', () => {
    const html = render('member', signedIn, { joinedAs: 'Lin' })
    expect(bodies(html)).toEqual(['cuerpos/ocra-mujer.avif'])
    expect(people(html)).toBe(2)
    expect(scene(html)).toMatch(/--x:0\.525;--y:0\.645[^>]*><img[^>]*ocra-mujer/)
  })
})
