import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { grupoStrings as s } from '@/components/members/grupo/grupo-strings'
import { InvitationCard, type InvitationViewer } from '@/components/members/grupo/InvitationCard'
import '@/components/members/grupo/grupo.css'
import { breedById } from '@/lib/members/breeds'
import { hasCharacter, welcomeHref } from '@/lib/members/client/character'
import { membersEnabled } from '@/lib/members/flags'
import { isInviteCode, readInvitation } from '@/lib/members/groups'
import { currentAccount } from '@/lib/members/require-member'
import { memberDb } from '@/lib/members/viewer'

import { readChecklistCard } from './checklist-card'

// Invitación a un grupo de checklist (PREM-7, S5): por petición, nunca en caché y sin indexar.
// 404 con las cuentas apagadas, con un código que no existe y con una checklist que ya no está
// publicada. Lee la base con las mismas funciones que la API; solo el formulario de entrar es
// del cliente. Sin sesión, «Crear cuenta» y «Entrar» vuelven aquí con `?next=`.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: s.metaTitle,
  robots: { index: false, follow: false },
}

type Props = { params: Promise<{ codigo: string }> }

export default async function GrupoPage({ params }: Props) {
  const { codigo } = await params
  if (!membersEnabled(process.env) || !isInviteCode(codigo)) notFound()

  const db = await memberDb()
  const account = await currentAccount()
  const mine = account.signedIn ? account.profiles.map((profile) => profile.id) : []
  const invitation = await readInvitation(db, codigo, mine, new Date())
  if (!invitation) notFound()
  const checklist = await readChecklistCard(invitation.checklistId)
  if (!checklist) notFound()

  const here = `/grupo/${codigo}`
  const viewer: InvitationViewer = account.signedIn
    ? {
        signedIn: true,
        welcomeHref: welcomeHref(here),
        // Los personajes ya creados en los que la cuenta puede escribir: sin Premium, el primero.
        characters: hasCharacter(account.profiles)
          ? account.profiles
              .filter((profile) => profile.breedId !== null && !profile.readOnly)
              .map((profile) => ({
                id: profile.id,
                name: profile.name,
                detail: [breedById(profile.breedId)?.name, profile.server]
                  .filter(Boolean)
                  .join(' · '),
                head: profile.head,
              }))
          : [],
      }
    : { signedIn: false }

  return (
    <main id="contenido" className="side">
      <InvitationCard code={codigo} checklist={checklist} invitation={invitation} viewer={viewer} />
    </main>
  )
}
