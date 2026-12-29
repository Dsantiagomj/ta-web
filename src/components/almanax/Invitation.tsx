import { PREMIUM_HREF, SEE_PREMIUM } from '@/components/members/premium/premium-link'
import { ButtonLink } from '@/components/ui/Button'

import { finderStrings } from './finder-strings'
import { invitationText } from './page-strings'

/** Qué hace el buscador de bonus, para quien no tiene Premium. Lo pinta el servidor. */
export const Invitation = () => (
  <div className="ax-invite__text">
    <h2 id="ax-find">{finderStrings.title}</h2>
    <p>{invitationText}</p>
    <ButtonLink href={PREMIUM_HREF}>{SEE_PREMIUM}</ButtonLink>
  </div>
)
