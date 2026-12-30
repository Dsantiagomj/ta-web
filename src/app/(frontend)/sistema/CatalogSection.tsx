import type { ReactNode } from 'react'

import { CityPicker } from '@/components/achievement/MetalogrosCities'
import { ClassQuests } from '@/components/achievement/MetalogrosClasses'
import { AchievementList, ZoneGuides, ZoneRow } from '@/components/achievement/MetalogrosIndex'
import { AchievementRewards } from '@/components/achievement/page/AchievementAside'
import { AchievementNeedList } from '@/components/achievement/page/AchievementNeedList'
import { AchievementQuestList } from '@/components/achievement/page/AchievementQuestList'
import { PageStyle } from '@/components/achievement/page/PageStyle'
import { Emblem } from '@/components/brand/Emblem'
import { Lockup } from '@/components/brand/Lockup'
import { CoordinatesText, TravelButton } from '@/components/game/Coordinates'
import { IconWell } from '@/components/game/IconWell'
import { ItemChip, ItemSlot } from '@/components/game/Item'
import { FightBlock } from '@/components/game/FightBlock'
import { GuideRichText } from '@/components/game/GuideRichText'
import { GuideTable } from '@/components/game/GuideTable'
import { NextQuestCard } from '@/components/game/NextQuestCard'
import { OverlayPromo } from '@/components/game/OverlayPromo'
import { QuestEnd } from '@/components/game/QuestEnd'
import { QuestHeader } from '@/components/game/QuestHeader'
import { QuestRoute } from '@/components/game/QuestRoute'
import { QuestSteps } from '@/components/game/QuestSteps'
import { mediaBaseUrl } from '@/lib/media/base-url'
import { TorreTips } from '@/components/game/TorreTips'
import { VideoFacade } from '@/components/game/VideoFacade'
import { ZoneBackground } from '@/components/game/ZoneBackground'
import { castOf } from '@/components/checklists/windows/cast'
import { DofusGuideSample } from '@/components/dofus/DofusGuidePage'
import { DofusBefore } from '@/components/dofus/DofusNeeds'
import { DofusPath } from '@/components/dofus/DofusPath'
import { Windows } from '@/components/checklists/windows/Windows'
import { DofusGallery, DofusSoon } from '@/components/dofus/DofusGallery'
import { CopyIcon } from '@/components/game/icons'
import { Amount } from '@/components/ui/Amount'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Callout } from '@/components/ui/Callout'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { Chip } from '@/components/ui/Chip'
import { Figure } from '@/components/ui/Figure'
import { IconButton } from '@/components/ui/IconButton'
import { Picture } from '@/components/ui/Picture'
import { AccountPanelSkeleton } from '@/components/ui/PageSkeletons'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { StatTile } from '@/components/ui/StatTile'
import { TagPill } from '@/components/ui/TagPill'
import { PlanTag, PremiumLock } from '@/components/members/premium/PremiumLock'
import { Ambience } from '@/components/site/Ambience'
import { KofiFab } from '@/components/site/Kofi'
import { KOFI_URL } from '@/components/site/nav'
import { ScenePreview } from '@/components/site/scenes/Scene'
import { SiteFooter } from '@/components/site/SiteFooter'
import { ThemePicker } from '@/components/theme-picker/ThemePicker'
import type { Mode, Theme } from '@/lib/theme/theme'

import {
  achievementAll,
  achievementCities,
  achievementFacts,
  achievementNeeds,
  achievementPaths,
  achievementQuests,
  dofusSampleBody,
  dofusStops,
  checklistCards,
  checklistTeaserCard,
  dofusIndex,
  cityLists,
  dofusNeeds,
  dofusPrerequisites,
  fight,
  endings,
  nextQuest,
  overlaySample,
  guide,
  header,
  headerWithout,
  imageAlt,
  images,
  items,
  metalogroGuides,
  metalogroCities,
  metalogroClasses,
  metalogroRows,
  metalogroTiles,
  prose,
  samples,
  route,
  routeSites,
  steps,
  table,
  video,
} from './catalog-data'
import { BlockThumbs } from './BlockThumbs'
import { catalogStrings as s } from './strings'
// Como todas las páginas que cargan game.css: si una no lleva las dos, el empaquetador deja de
// juntarlas y cada guía pide una hoja más (tests/e2e/hojas-de-estilo.spec.ts).
import '@/components/achievement/achievement.css'
import '@/components/members/members.css'

type GroupKey = keyof typeof s.groups

function Group({
  name,
  note,
  wide,
  children,
}: {
  name: GroupKey
  note?: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <div data-component={name} className={wide ? 'col-span-full min-w-0' : 'min-w-0'}>
      <h3 className="mb-1 font-ui text-xl font-bold text-ink">{s.groups[name]}</h3>
      {note && <p className="mb-3 text-sm text-ink-2">{note}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}

/**
 * Una sección del catálogo con su propio tema y modo: cada componente con sus estados.
 * Los ids llevan el tema y el modo para no repetirse en la página.
 */
export function CatalogSection({ theme, mode }: { theme: Theme; mode: Mode }) {
  const key = `${theme}-${mode}`
  const label = s.section(s.themes[theme], s.modes[mode])
  const d = s.demo

  return (
    <section
      id={key}
      data-theme={theme}
      data-mode={mode}
      aria-labelledby={`${key}-h`}
      className="bg-bg px-(--frame-pad) py-12 text-ink [--color-section:var(--color-sec-misiones)]"
    >
      <div className="max-w-(--width-guide)">
        <h2 id={`${key}-h`} className="mb-8 font-ui text-2xl font-bold text-ink">
          {label}
        </h2>
        <div className="grid gap-x-8 gap-y-12 lg:grid-cols-2">
          <Group name="brand" note={s.notes.brand} wide>
            <Emblem variant="simple" size={16} />
            <Emblem size={30} />
            <Emblem size={36} />
            <Emblem size={64} />
            <Lockup />
            <Lockup size="footer" />
          </Group>

          <Group name="site" note={s.notes.site} wide>
            {/* La escena de la barra es de escritorio: en un móvil se desplaza en su caja. */}
            <div className="w-full overflow-x-auto">
              <ScenePreview
                sectionKey="dofus"
                dofus={s.demo.dofusNav}
                checklists={s.demo.checklistNav}
                planner
              />
            </div>
            <div className="w-full">
              <SiteFooter year={2026} />
            </div>
          </Group>

          <Group name="kofi" note={s.notes.kofi}>
            <KofiFab url={KOFI_URL} label={d.kofi} />
          </Group>

          <Group name="buttons">
            <Button>{d.primary}</Button>
            <Button compact icon={<CopyIcon />}>
              {d.copy}
            </Button>
            <Button variant="secondary">{d.secondary}</Button>
            <Button variant="ghost">{d.ghost}</Button>
            <Button disabled>{d.disabled}</Button>
            <ButtonLink href="#enlace" variant="secondary">
              {d.link}
            </ButtonLink>
            <IconButton
              label={d.search}
              icon={
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="7" cy="7" r="4.5" />
                  <path d="M10.5 10.5L14 14" />
                </svg>
              }
            />
          </Group>

          <Group name="chips">
            <Chip>{d.daily}</Chip>
            <Chip icon={<Picture image={items.pico.icon} alt="" />}>{items.pico.name}</Chip>
            <TagPill>{d.zone}</TagPill>
            <TagPill href="#astrub">{d.zone}</TagPill>
          </Group>

          <Group name="premium" note={s.notes.premium} wide>
            <div className="grid w-full gap-4 md:grid-cols-2">
              <PremiumLock>{d.premiumLock.inline}</PremiumLock>
              <PremiumLock variant="slot">{d.premiumLock.slot}</PremiumLock>
            </div>
            <PlanTag plan="free" />
            <PlanTag plan="premium" />
            <PlanTag plan="lapsed" />
          </Group>

          <Group name="callouts" wide>
            <div className="grid w-full gap-3 md:grid-cols-3">
              <Callout variant="tip">{samples.callouts.tip}</Callout>
              <Callout variant="warning">{samples.callouts.warning}</Callout>
              <Callout variant="stop">{samples.callouts.stop}</Callout>
            </div>
          </Group>

          <Group name="torre" note={s.notes.torre} wide>
            <div className="w-full max-w-(--width-prose)">
              <TorreTips>
                <p>{samples.tips}</p>
              </TorreTips>
            </div>
          </Group>

          <Group name="figures">
            <p className="text-ink-2">
              <b className="text-ink">
                <Amount value={d.siteCounts.guides} />
              </b>
              {d.amountUnit}
            </p>
            <StatTile value={guide.reward.xp} label={samples.stats.xp} />
            <StatTile value={guide.reward.kamas} label={samples.stats.kamas} />
            <div className="grid w-full gap-3">
              <ProgressBar value={3} max={8} label={d.progress} />
              <ProgressBar value={8} max={8} label={d.progress} />
            </div>
          </Group>

          <Group name="theme" note={s.notes.theme}>
            <div className="site-hdr__act !ml-0">
              <ThemePicker initialTheme={theme} initialMode={mode} idPrefix={`${key}-`} />
            </div>
          </Group>

          <Group name="skeleton" note={s.notes.skeleton} wide>
            {/* Una muestra quieta: su «Cargando…» no se anuncia ni choca con los avisos de la página. */}
            <div className="w-full max-w-[40rem]" aria-hidden="true">
              <AccountPanelSkeleton />
            </div>
          </Group>

          <Group name="checkbox">
            <Checkbox label={d.hideDone} />
            <Checkbox label={d.done} defaultChecked />
            <Checkbox label={d.unavailable} disabled />
          </Group>

          <Group name="cards" note={s.notes.cards} wide>
            <Card className="p-5 text-sm text-ink-2">{d.panel}</Card>
            <div className="wm grid w-full max-w-[28rem] gap-6">
              <ul role="list">
                {metalogroTiles.map((zone) => (
                  <ZoneRow key={zone.anchor} zone={zone} />
                ))}
              </ul>
              <div>
                <ClassQuests quests={metalogroClasses} name={`clase-${key}`} />
                <AchievementList achievements={metalogroRows} />
                <ZoneGuides zone={metalogroGuides} />
              </div>
              <div className="wm-zone" data-on="">
                <CityPicker name={`ciudad-${key}`} />
                <AchievementList achievements={metalogroCities} />
              </div>
            </div>
          </Group>

          <Group name="items" note={s.notes.items}>
            <ItemChip item={items.esmeralda} quantity={1} />
            <ItemChip item={{ name: 'Ron marino' }} quantity={10} />
            <ul className="flex flex-wrap gap-2.5" role="list">
              <ItemSlot item={items.pico} quantity={1} />
              <ItemSlot item={items.ojo} quantity={1000} />
              <ItemSlot item={{ name: 'Ron marino' }} quantity={10} />
            </ul>
          </Group>

          <Group name="header" note={s.notes.header} wide>
            <div className="grid w-full gap-10">
              <QuestHeader headingLevel={2} title={guide.title} data={header} />
              <QuestHeader headingLevel={2} title={samples.headerWithout} data={headerWithout} />
            </div>
          </Group>

          <Group name="wells" note={s.notes.wells}>
            <IconWell icon="quest" />
            <IconWell icon="combat" />
            <IconWell icon="xp" />
            <IconWell icon="kamas" />
            <IconWell icon="achievement" />
            <IconWell icon="dungeon" />
            <IconWell image={items.pico.icon} />
            <IconWell />
          </Group>

          <Group name="fight">
            <FightBlock monsters={fight} />
          </Group>

          <Group name="table" note={s.notes.table} wide>
            <div className="guide-body w-full">
              <GuideTable table={table} />
            </div>
          </Group>

          <Group name="coordinates" note={s.notes.coordinates}>
            <p className="max-w-[72ch]">
              <CoordinatesText>{prose}</CoordinatesText>
            </p>
            <TravelButton x={guide.start.x} y={guide.start.y} />
          </Group>

          <Group name="cities" note={s.notes.cities} wide>
            <div className="guide-body w-full">
              <GuideRichText content={cityLists} />
            </div>
          </Group>

          <Group name="steps" note={s.notes.steps} wide>
            <div className="quest w-full !p-0">
              <QuestSteps headingLevel={3} steps={steps(key)} />
            </div>
          </Group>

          <Group name="route" note={s.notes.route} wide>
            <div className="quest w-full !p-0">
              <QuestRoute route={route(`${key}-r`)} media={mediaBaseUrl(process.env)}>
                <QuestSteps headingLevel={3} steps={steps(`${key}-r`)} />
              </QuestRoute>
            </div>
          </Group>

          <Group name="routeSites" note={s.notes.routeSites} wide>
            <div className="quest w-full !p-0">
              <QuestRoute route={routeSites(`${key}-s`)} media={mediaBaseUrl(process.env)}>
                <QuestSteps headingLevel={3} steps={steps(`${key}-s`).slice(0, 1)} />
              </QuestRoute>
            </div>
          </Group>

          <Group name="next" note={s.notes.next} wide>
            <div className="quest grid w-full gap-4 !p-0">
              <NextQuestCard card={nextQuest} />
              <NextQuestCard card={{ title: 'Una misión sin captura', href: '#sin-captura' }} />
            </div>
          </Group>

          <Group name="end" note={s.notes.end} wide>
            <div className="quest grid w-full gap-10 overflow-x-clip !p-0">
              <QuestEnd id={5} ending={endings.quest} anchor={`${key}-fin`} />
              <QuestEnd ending={endings.achievement} anchor={`${key}-fin-logro`} />
              <OverlayPromo title={guide.title} demo={overlaySample} />
            </div>
          </Group>

          <Group name="video" note={s.notes.video} wide>
            <div className="grid w-full gap-6 md:grid-cols-2">
              <VideoFacade url={video.url} title={video.title} poster={images.video} />
              <VideoFacade url={video.url} title={video.title} />
            </div>
          </Group>

          <Group name="dofus" note={s.notes.dofus} wide>
            <div className="grid w-full gap-6">
              <div className="dofus-index">
                <DofusGallery dofus={dofusIndex.dofus} />
                <DofusSoon dofus={dofusIndex.soon} />
              </div>
              <DofusGuideSample>
                <div className="grid gap-8 md:grid-cols-2">
                  <DofusBefore prerequisites={dofusPrerequisites} needs={dofusNeeds} />
                  <DofusPath
                    view={{ stops: dofusStops, body: dofusSampleBody, outro: null }}
                    scenes={[]}
                  />
                </div>
              </DofusGuideSample>
            </div>
          </Group>

          <Group name="eggs" note={s.notes.eggs} wide>
            {(['todo', 'doing', 'done'] as const).map((state) => (
              <div
                key={state}
                className="ck grid justify-items-center gap-2 !p-0"
                data-ck-state={state}
              >
                <span className="ck-egg" aria-hidden="true">
                  <Picture image={items.esmeralda.icon} alt="" />
                </span>
                <code className="text-sm text-ink-2">{state}</code>
              </div>
            ))}
          </Group>

          <Group name="zone" note={s.notes.zone} wide>
            {/* El fondo es fijo a la ventana; aquí, una caja con transform lo contiene. */}
            <div className="quest relative isolate h-64 w-full overflow-hidden rounded-card border border-line !p-6 [transform:translateZ(0)] [&_.zone-bg]:h-full">
              <ZoneBackground image={images.combat} />
              <div className="grid gap-2">
                <p className="text-(--color-ink)">{s.demo.zoneText}</p>
                <p className="text-(--color-muted)">{s.demo.zoneMuted}</p>
                <p className="font-ui text-lg font-bold text-(--color-hue-2)">
                  {s.demo.zoneHeading}
                </p>
              </div>
            </div>
          </Group>

          <Group name="ambience" note={s.notes.ambience} wide>
            <div className="relative isolate h-48 w-full overflow-hidden rounded-card border border-line">
              <Ambience demo />
            </div>
          </Group>

          <Group name="checklists" note={s.notes.checklists} wide>
            <div className="ck-index w-full">
              <Windows cast={castOf(checklistCards)} teaser={checklistTeaserCard} />
            </div>
          </Group>

          <Group name="achievement" note={s.notes.achievement} wide>
            <PageStyle />
            {/* La misma lista con sus dos caminos, lo que pide cada uno y lo que da el logro. */}
            <div className="lo w-full [--color-section:var(--color-sec-logros)]">
              <AchievementQuestList
                quests={achievementQuests}
                paths={achievementPaths}
                idPrefix={`${key}-`}
              />
              <AchievementNeedList
                id="necesitas"
                needs={achievementNeeds}
                quests={achievementAll}
                paths={achievementPaths}
                idPrefix={`${key}-`}
              />
              <AchievementRewards rewards={achievementFacts.rewards} idPrefix={`${key}-`} />
            </div>
            {/* Uno de alineamiento: se elige la ciudad y cada una tiene las suyas. */}
            <div className="lo w-full [--color-section:var(--color-sec-logros)]">
              <AchievementQuestList
                quests={[]}
                paths={achievementCities}
                asks={samples.alignmentAsks}
                idPrefix={`${key}-3-`}
              />
            </div>
            {/* Otro sin caminos: los tres grupos de lo que necesitas. */}
            <div className="lo w-full [--color-section:var(--color-sec-logros)]">
              <AchievementNeedList
                id="necesitas-2"
                needs={achievementNeeds}
                quests={achievementQuests}
                paths={[]}
                idPrefix={`${key}-2-`}
              />
            </div>
          </Group>

          <Group name="image" note={s.notes.image} wide>
            <div className="w-full max-w-(--width-prose)">
              <Figure
                image={images.hupeEsse}
                alt={imageAlt.hupeEsse}
                caption={samples.hupeEsseCaption}
              />
            </div>
          </Group>

          <Group name="blocks" note={s.notes.blocks} wide>
            <BlockThumbs prefix={key} />
          </Group>
        </div>
      </div>
    </section>
  )
}
