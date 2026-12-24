import type { ReactNode } from 'react'

import { Card } from '@/components/ui/Card'
import { Picture } from '@/components/ui/Picture'
import type { ImageAsset } from '@/components/ui/types'
import { StaticImg } from '@/components/site/StaticImg'
import type { Invitation } from '@/lib/members/groups'

import { ENTRAR, withNext } from '../entrar/links'

import { grupoStrings as s } from './grupo-strings'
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
  return (
    <h1 className="gp-title" id="gp-title" tabIndex={-1}>
      {children}
    </h1>
  )
}

/**
 * La tarjeta de /grupo/<código> (S5, prototipo `invitacion.html`): el huevo de la checklist, un
 * título, las caras con «N de 8 en el grupo» y un estado: abierto (con sesión, el formulario
 * para entrar; sin ella, «Crear cuenta» y «Entrar»), caducado, lleno, en pausa (sin decir por
 * qué) o ya dentro. Es del servidor: solo el formulario de entrar es del cliente.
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
    <a className="gp-b gp-b--ghost" href={href}>
      {s.expired.seeChecklist}
    </a>
  )

  let body: ReactNode
  switch (invitation.state) {
    case 'member':
      body = (
        <>
          <Title>{s.member.title}</Title>
          <Mates invitation={invitation} />
          <p className="gp-p">
            {s.member.lead} <b>{invitation.joinedAs}</b>. {s.member.tail}
          </p>
          <div className="gp-acts">
            <a className="gp-b gp-b--solid" href={href}>
              {s.member.go}
            </a>
          </div>
        </>
      )
      break
    case 'expired':
      body = (
        <>
          <Title>{s.expired.title}</Title>
          <p className="gp-p">{s.expired.lead(owner)}</p>
          <div className="gp-acts">{seeChecklist}</div>
        </>
      )
      break
    case 'full':
      body = (
        <>
          <Title>{s.full.title}</Title>
          <Mates invitation={invitation} />
          <p className="gp-p">{s.full.lead(owner, invitation.max)}</p>
          <div className="gp-acts">{seeChecklist}</div>
        </>
      )
      break
    case 'paused':
      body = (
        <>
          <Title>{s.paused.title}</Title>
          <Mates invitation={invitation} />
          <p className="gp-p">{s.paused.lead(owner)}</p>
          <div className="gp-acts">{seeChecklist}</div>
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
              <p className="gp-p">{s.signedOut.lead}</p>
              <div className="gp-acts">
                <a className="gp-b gp-b--solid" href={withNext(ENTRAR.signUp, here)}>
                  {s.signedOut.signUp}
                </a>
                <a className="gp-b gp-b--ghost" href={withNext(ENTRAR.signIn, here)}>
                  {s.signedOut.signIn}
                </a>
              </div>
              <p className="gp-note">{s.signedOut.note}</p>
            </>
          ) : viewer.characters.length === 0 ? (
            <>
              <p className="gp-p">{s.noCharacter.lead}</p>
              <div className="gp-acts">
                <a className="gp-b gp-b--solid" href={viewer.welcomeHref}>
                  {s.noCharacter.create}
                </a>
                <a className="gp-b gp-b--ghost" href={href}>
                  {s.open.notNow}
                </a>
              </div>
            </>
          ) : (
            <>
              <p className="gp-p">{s.open.lead}</p>
              <JoinForm code={code} checklistHref={href} characters={viewer.characters} />
            </>
          )}
        </>
      )
      break
  }

  return (
    <div className="gp-wrap">
      <Card as="section" className="gp-card" aria-labelledby="gp-title">
        <p className="gp-kicker">{s.eyebrow}</p>
        <a className="gp-ck" href={href}>
          <span className="gp-egg">
            {checklist.egg && <Picture image={checklist.egg} alt="" sizes="2.75rem" />}
          </span>
          <span>
            <b>{checklist.name}</b>
            <small>{s.siteName}</small>
          </span>
        </a>
        {body}
      </Card>
    </div>
  )
}
