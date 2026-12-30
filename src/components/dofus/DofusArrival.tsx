import { GuideRichText } from '@/components/game/GuideRichText'
import { TORRE_CUTOUT } from '@/components/game/game-icons'
import { Breadcrumb } from '@/components/site/Breadcrumb'
import { ArrowIcon } from '@/components/site/icons'
import { SiteOrWebLink } from '@/components/site/NewTab'
import { Picture } from '@/components/ui/Picture'
import type { ImageAsset } from '@/components/ui/types'
import { UpdatedDate } from '@/components/ui/UpdatedDate'
import type { DofusGuideView } from '@/lib/dofus-guides/page'
import type { DofusPlace } from '@/lib/dofus-guides/places'
import { dofusPageStrings as s } from '@/lib/dofus-guides/strings'
import { youtubeEmbedUrl, youtubeWatchUrl } from '@/lib/guides/video'
import { PLANNER_HREF, plannerStrings } from '@/lib/planner/client/strings'

import { DofusBefore } from './DofusNeeds'
import { hasQuests, marksQuest } from './DofusQuests'
import { PlaceImage } from './PlaceImage'

/** El huevo en grande; un Dofus sin su arte, el de su objeto. */
export function EggArt({
  place,
  egg,
  lazy = false,
}: {
  place?: DofusPlace
  egg?: ImageAsset
  lazy?: boolean
}) {
  if (place) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- huevo ya convertido
      <img src={place.egg} width={512} height={512} alt="" loading={lazy ? 'lazy' : undefined} />
    )
  }
  return egg ? <Picture image={egg} alt="" priority={!lazy} /> : null
}

/**
 * La escena de la guía, la de la galería por dentro: el lugar del Dofus y su huevo, quietos
 * detrás de todo el camino. La isla añade los paisajes de las misiones (path-island.ts).
 */
export function DofusBackdrop({ place, egg }: { place?: DofusPlace; egg?: ImageAsset }) {
  return (
    <div className="dback" aria-hidden="true">
      <div className="dback__stage">
        <div className="dback__places">
          <div className="dback__place" data-on="">
            {place && <PlaceImage place={place} first />}
          </div>
        </div>
        <div className="dback__shade" />
        <div className="dback__in">
          <div className="dback__egg">
            <div className="dback__float">
              <EggArt place={place} egg={egg} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** El vídeo de Torre, con su presentación: al pulsarlo se ve ahí mismo (PageEnhancements). */
function DofusVideo({ video }: { video: NonNullable<DofusGuideView['video']> }) {
  return (
    <section className="dvid" aria-labelledby="dg-video">
      <div className="dvid__frame">
        <a
          href={youtubeWatchUrl(video.id)}
          data-video-embed={youtubeEmbedUrl(video.id)}
          data-video-title={s.video}
          aria-label={s.watch(video.title)}
        >
          {video.poster && (
            <Picture image={video.poster} alt="" sizes="(min-width: 64rem) 32rem, 100vw" />
          )}
          <span className="dvid__play" aria-hidden="true">
            <svg viewBox="0 0 16 16">
              <path d="M5 3.2v9.6l8-4.8z" />
            </svg>
          </span>
        </a>
      </div>
      <div className="dvid__t">
        <h2 id="dg-video">{s.video}</h2>
        <p>{s.videoLead}</p>
      </div>
    </section>
  )
}

/**
 * La llegada (DESIGN.md, Dofus guide page): a la izquierda, el Dofus y por dónde empezar; a la
 * derecha, Torre, su vídeo y lo que hace falta antes de salir. En el móvil, una debajo de otra.
 */
export function DofusArrival({
  view,
  updated,
  slug,
  overlay,
}: {
  view: DofusGuideView
  /** La fecha en que Torre cambió la guía. */
  updated?: string | null
  /** El slug de la guía: con él, el enlace «Planificar este Dofus» (PREM-10). Sin él, no sale. */
  slug?: string
  /** «Encima del juego»: su hueco, vacío; lo llena el botón de la cuenta solo con Premium. */
  overlay?: { slug: string }
}) {
  const start = (view.first ?? view.stops[0]) ? (view.first ?? `#${view.stops[0]!.id}`) : undefined
  return (
    <header className="darr">
      <div className="darr__id">
        <Breadcrumb {...view.breadcrumb} />
        <h1 className="darr__n">{view.title}</h1>
        <p className="darr__facts">
          {view.work && <b>{view.work}</b>}
          {view.level && <span>{view.level}</span>}
        </p>
        {/* Con Premium, con quién juegas y cuánto llevas (path-progress.ts). */}
        {view.stops.some((stop) => stop.quests.some(marksQuest)) && <div className="dwho" />}
        <div className="darr__a">
          {start && (
            <SiteOrWebLink className="darr__go" href={start}>
              <span>{s.start}</span>
              <ArrowIcon />
            </SiteOrWebLink>
          )}
          {overlay && hasQuests(view.stops) && (
            <div className="darr__enc" data-overlay-dofus={overlay.slug} />
          )}
          {view.checklist && (
            <SiteOrWebLink className="darr__link" href={view.checklist.href}>
              {s.openChecklist}
            </SiteOrWebLink>
          )}
          {slug && (
            <a className="darr__link" href={`${PLANNER_HREF}?dofus=${encodeURIComponent(slug)}`}>
              {plannerStrings.planThis}
            </a>
          )}
        </div>
      </div>
      <div className="darr__side">
        {(view.intro || updated) && (
          <div className="darr__torre">
            {/* eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en WebP */}
            <img src={TORRE_CUTOUT.src} width={160} height={160} alt="Torre" />
            <div className="darr__says">
              {view.intro && <GuideRichText content={view.intro} />}
              <UpdatedDate value={updated} className="darr__date" />
            </div>
          </div>
        )}
        {view.video && <DofusVideo video={view.video} />}
        <DofusBefore prerequisites={view.prerequisites} needs={view.needs} />
      </div>
    </header>
  )
}
