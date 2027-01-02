import type { MemberPlan } from '@/components/members/premium/PremiumLock'
import { SocialIcon } from '@/components/site/icons'
import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'

import { CopyCode } from './CopyCode'
import { supportStrings as s, supportTiers } from './support-strings'

/**
 * Cómo se consigue Premium: una donación en Ko-fi con el código de la cuenta. La página solo lo
 * pinta con las donaciones encendidas (src/lib/support/config.ts).
 */
export function KofiSupport({
  plan,
  endsAt,
  code,
  url,
}: {
  plan: MemberPlan
  /** Hasta cuándo es Premium; `null` si no lo es o no tiene fin. */
  endsAt: Date | null
  code: string
  url: string
}) {
  return (
    <section className="mb-part" aria-labelledby="support-h">
      <div>
        <h2 className="mb-h2" id="support-h">
          {s.title[plan]}
        </h2>
        <p className="mb-kofi__lead">{endsAt ? s.until(endsAt) : s.lead}</p>
        <ul className="mb-kofi__tiers">
          {supportTiers.map(({ amount, time }) => (
            <li key={amount}>
              <b>{amount}</b> {time}
            </li>
          ))}
        </ul>
      </div>
      <div className="mb-kofi">
        <p>{s.code}</p>
        <div className="mb-kofi__code">
          <code>{code}</code>
          <CopyCode code={code} />
        </div>
        <div className="mb-kofi__do">
          <a className="mb-btn mb-btn--primary" href={url} {...NEW_TAB}>
            <SocialIcon name="kofi" />
            {s.cta}
            <NewTabNote />
          </a>
          <p>{s.hint}</p>
        </div>
      </div>
    </section>
  )
}
