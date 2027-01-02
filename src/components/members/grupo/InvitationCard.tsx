import type { ReactNode } from 'react'

import { ButtonLink } from '@/components/ui/Button'
import { Picture } from '@/components/ui/Picture'
import type { ImageAsset } from '@/components/ui/types'
import { StaticImg } from '@/components/site/StaticImg'
import type { Invitation } from '@/lib/members/groups'

import { ENTRAR, withNext } from '../entrar/links'

import { grupoStrings as s } from './grupo-strings'
import { GroupScene } from './GroupScene'
import { JoinForm, type JoinCharacter } from './JoinForm'

export type InvitationViewer =
  { signedIn: false } | { signedIn: true; characters: JoinCharacter[]; welcomeHref: string }

type Face = { name: string; head: string | null }

function Faces({ faces }: { faces: Face[] }) {
  return (
    <span className="gp-faces" role="img" aria-label={s.facesLabel}>
      {faces.map((face, index) => (
        <span key={index} className="gp-face" title={face.name}>
          {face.head ? <StaticImg src={face.head} width={64} height={64} /> : face.name.slice(0, 1)}
        </span>
      ))}
    </span>
  )
}

const Mates = ({ invitation }: { invitation: Invitation }) => (
  <div className="gp-mates">
    <Faces faces={invitation.faces} />
    <span>{s.count(invitation.count, invitation.max)}</span>
  </div>
)

function Title({ children }: { children: ReactNode }) {
  return <h1 className="side__t">{children}</h1>
}

/**
 * /grupo/<código> (S5; docs/agents/design/premium.md, Checklists en grupo): la checklist, un
 * título, las caras con «N de 8 en el grupo», al lado la isla con el grupo (GroupScene), y un
 * estado: abierto (con sesión, el formulario para entrar; sin ella, «Crear cuenta» y «Entrar»),
 * caducado, lleno, en pausa (sin decir por qué) o ya dentro. Es del servidor: solo el formulario de
 * entrar es del cliente.
 */
export function InvitationCard({
  code,
  checklist,
  invitation,
  viewer,
}: {
  code: string
  checklist: { name: string; slug: string; egg: ImageAsset | null }
  invitation: Invitation
  viewer: InvitationViewer
}) {
  const owner = invitation.owner.name
  const href = `/${checklist.slug}`
  const here = `/grupo/${code}`
  const seeChecklist = (
    <ButtonLink variant="secondary" href={href}>
      {s.expired.seeChecklist}
    </ButtonLink>
  )

  let body: ReactNode
  switch (invitation.state) {
    case 'member':
      body = (
        <>
          <Title>{s.member.title}</Title>
          <Mates invitation={invitation} />
          <p className="side__l">
            {s.member.lead} <b>{invitation.joinedAs}</b>. {s.member.tail}
          </p>
          <div className="side__go">
            <ButtonLink href={href}>{s.member.go}</ButtonLink>
          </div>
        </>
      )
      break
    case 'expired':
      body = (
        <>
          <Title>{s.expired.title}</Title>
          <p className="side__l">{s.expired.lead(owner)}</p>
          <div className="side__go">{seeChecklist}</div>
        </>
      )
      break
    case 'full':
      body = (
        <>
          <Title>{s.full.title}</Title>
          <Mates invitation={invitation} />
          <p className="side__l">{s.full.lead(owner, invitation.max)}</p>
          <div className="side__go">{seeChecklist}</div>
        </>
      )
      break
    case 'paused':
      body = (
        <>
          <Title>{s.paused.title}</Title>
          <Mates invitation={invitation} />
          <p className="side__l">{s.paused.lead(owner)}</p>
          <div className="side__go">{seeChecklist}</div>
        </>
      )
      break
    case 'open':
      body = (
        <>
          <Title>{s.title(owner)}</Title>
          <Mates invitation={invitation} />
          {!viewer.signedIn ? (
            <>
              <p className="side__l">{s.signedOut.lead}</p>
              <div className="side__go">
                <ButtonLink href={withNext(ENTRAR.signUp, here)}>{s.signedOut.signUp}</ButtonLink>
                <ButtonLink variant="secondary" href={withNext(ENTRAR.signIn, here)}>
                  {s.signedOut.signIn}
                </ButtonLink>
              </div>
              <p className="gp-note">{s.signedOut.note}</p>
            </>
          ) : viewer.characters.length === 0 ? (
            <>
              <p className="side__l">{s.noCharacter.lead}</p>
              <div className="side__go">
                <ButtonLink href={viewer.welcomeHref}>{s.noCharacter.create}</ButtonLink>
                <ButtonLink variant="secondary" href={href}>
                  {s.open.notNow}
                </ButtonLink>
              </div>
            </>
          ) : (
            <>
              <p className="side__l">{s.open.lead}</p>
              <JoinForm code={code} checklistHref={href} characters={viewer.characters} />
            </>
          )}
        </>
      )
      break
  }

  // Ya dentro, el suyo va en su sitio y no con los demás.
  const mine =
    invitation.state === 'member'
      ? invitation.faces.find((face) => face.name === invitation.joinedAs)
      : undefined
  return (
    <>
      <div className="side__col gp">
        <a className="gp-ck" href={href}>
          {checklist.egg && (
            <span className="gp-egg">
              <Picture image={checklist.egg} alt="" sizes="2.75rem" />
            </span>
          )}
          <b>{checklist.name}</b>
        </a>
        {body}
      </div>
      <GroupScene
        people={invitation.state === 'expired' ? [] : invitation.faces.filter((f) => f !== mine)}
        seat={invitation.state === 'open' ? 'open' : (mine ?? null)}
      />
    </>
  )
}
