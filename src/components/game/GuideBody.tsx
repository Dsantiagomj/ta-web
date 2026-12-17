import type { ReactNode } from 'react'

import { Callout } from '@/components/ui/Callout'
import { Figure } from '@/components/ui/Figure'
import { IMAGE_SIZES } from '@/components/ui/image-sizes'
import type { ImageAsset } from '@/components/ui/types'
import type { GuideBlock, GuideContent, GuideStep } from '@/lib/guides/page'
import { coordinatesOverShots } from '@/lib/guides/shot-coordinates'
import { type GuideStart, startSentenceNpc, stepAnchor, stepPin } from '@/lib/guides/step-nav'

import './game.css'
import { CoordinatesChip } from './Coordinates'
import { FightBlock } from './FightBlock'
import { GuideRichText } from './GuideRichText'
import { GuideTable } from './GuideTable'
import { QuestSteps } from './QuestSteps'
import { compactStrings } from './compact/strings'
import { TorreTips } from './TorreTips'
import { VideoFacade } from './VideoFacade'

/**
 * Una captura más estrecha que esto (ancho entre alto) pierde lo importante en la caja 17:10
 * de .figs: el tooltip de un objeto, casi cuadrado o vertical, se queda sin su nombre arriba
 * (Torre, 2026-11-29). Las capturas del juego van de 1,35 a 1,71 y se siguen recortando; las
 * altas van enteras, con la altura de la caja (game.css, .figs__tall).
 */
const TALL_SHOT_RATIO = 1.3

/**
 * Una captura que va tal cual, a su tamaño y sin recorte (Torre, 2026-11-30): la que cabe en
 * una caja 17:10 de este ancho (el archivo que se subió), que la caja de 634px estiraba y
 * pixelaba (un recorte de 221 × 99 en /el-libro-de-los-toros), y la que es el doble de ancha
 * que de alta o más, que la caja 17:10 cortaría por los lados (game.css, .figs__loose). Una
 * estrecha pero más alta que esa caja (el render de un PNJ, 331 × 720) no se estira: va alta.
 */
const SMALL_SHOT_WIDTH = 480
const SMALL_SHOT_HEIGHT = (SMALL_SHOT_WIDTH * 10) / 17
const WIDE_SHOT_RATIO = 2

/** Cómo va una captura en la rejilla de un paso: recortada a la caja, alta o tal cual. */
function shotClass(image: ImageAsset): string | undefined {
  const ratio = image.width / image.height
  const { width, height } = image.original ?? image
  const small = width < SMALL_SHOT_WIDTH && height < SMALL_SHOT_HEIGHT
  if (small || ratio >= WIDE_SHOT_RATIO) return 'figs__loose'
  if (ratio < TALL_SHOT_RATIO) return 'figs__tall'
  return undefined
}

/** Un bloque de la guía con su componente. sizes: el de una captura en su rejilla (.figs). */
function guideBlock(block: GuideBlock, minHeading: 2 | 3, sizes?: string): ReactNode {
  switch (block.kind) {
    case 'richText':
      return (
        <GuideRichText
          key={block.key}
          content={block.content}
          priorityImage={block.priorityImage}
          minHeading={minHeading}
        />
      )
    case 'image':
      return (
        <Figure
          key={block.key}
          image={block.image}
          alt={block.alt}
          caption={block.caption}
          priority={block.priority}
          {...(sizes && { sizes })}
          {...(sizes && { className: shotClass(block.image) })}
        />
      )
    case 'video':
      return <VideoFacade key={block.key} url={block.url} title={block.title} />
    case 'fight':
      return <FightBlock key={block.key} monsters={block.monsters} />
    case 'table':
      return <GuideTable key={block.key} table={block} />
    case 'callout': {
      const text = (
        <GuideRichText content={block.content} priorityImage={block.priorityImage} minHeading={4} />
      )
      // Un consejo es Torre hablando: su avatar y su bocadillo (DESIGN.md, Torre's tips).
      return block.variant === 'tip' ? (
        <TorreTips key={block.key}>{text}</TorreTips>
      ) : (
        <Callout key={block.key} variant={block.variant}>
          {text}
        </Callout>
      )
    }
  }
}

/**
 * Los bloques en orden, sin envoltorio: prosa, capturas, vídeos y avisos. minHeading es el
 * nivel más alto de los títulos del texto: 3 dentro de un paso, bajo el h2 «Pasos»; 4
 * dentro de un aviso, bajo su h3. Con figures, las capturas seguidas van juntas en una
 * rejilla (.figs) que llena la fila desde 40rem (DESIGN.md, Steps); una sola, también. Las
 * coordenadas que el texto de encima da una por captura van sobre la suya, en su celda. Con
 * figures `folded` (el modo compacto), cada rejilla va plegada en un <details> cerrado con
 * «Ver capturas» y cuántas son, y ninguna captura se pide con prioridad: cerrada no se ve.
 */
export function GuideBlocks({
  blocks,
  minHeading = 2,
  figures = false,
}: {
  blocks: GuideBlock[]
  minHeading?: 2 | 3
  figures?: boolean | 'folded'
}) {
  if (!figures) return blocks.map((block) => guideBlock(block, minHeading))
  const folded = figures === 'folded'
  const out: ReactNode[] = []
  let run: Extract<GuideBlock, { kind: 'image' }>[] = []
  const flush = () => {
    if (run.length === 0) return
    // Lo que mide cada una depende de cuántas van juntas (game.css, .figs).
    const sizes =
      run.length === 1 ? IMAGE_SIZES.single : run.length === 2 ? IMAGE_SIZES.pair : IMAGE_SIZES.half
    const shots = folded ? run.map((image) => ({ ...image, priority: false })) : run
    const grid = (
      <div key={`figs-${run[0]!.key}`} className="figs">
        {shots.map((image) =>
          image.coordinates ? (
            <div key={image.key} className="figs__cell">
              <p className="figs__coord">
                <CoordinatesChip {...image.coordinates} />
              </p>
              {guideBlock(image, minHeading, sizes)}
            </div>
          ) : (
            guideBlock(image, minHeading, sizes)
          ),
        )}
      </div>
    )
    out.push(
      folded ? (
        <details key={`shots-${run[0]!.key}`} className="shots" data-shots="">
          <summary className="shots__btn">
            <svg viewBox="0 0 16 16" aria-hidden="true" className="shots__chev">
              <path
                d="M4 6l4 4 4-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="shots__open">{compactStrings.shots.open}</span>
            <span className="shots__close">{compactStrings.shots.close}</span>
            <span className="shots__n">{run.length}</span>
          </summary>
          {grid}
        </details>
      ) : (
        grid
      ),
    )
    run = []
  }
  for (const block of coordinatesOverShots(blocks)) {
    if (block.kind === 'image') {
      run.push(block)
      continue
    }
    flush()
    out.push(guideBlock(block, minHeading))
  }
  flush()
  return out
}

/**
 * Prosa de la guía fuera de los pasos: la entrada, el cierre o, sin bloques Paso, todo el
 * cuerpo (DESIGN.md, Quest guide). Todo en el servidor; la isla de la página abre las
 * capturas y los vídeos.
 */
export function GuideBody({ blocks }: { blocks: GuideBlock[] }) {
  if (blocks.length === 0) return null
  return (
    <div className="guide-body">
      <GuideBlocks blocks={blocks} />
    </div>
  )
}

/**
 * Los pasos de la guía (DESIGN.md, Steps): sin números, títulos ni casillas, con su
 * contenido. Las coordenadas del paso que su texto no nombra van como chip al principio;
 * en un paso 1 sin texto con las coordenadas del inicio, dentro de la frase de inicio.
 */
export function GuideSteps({
  steps,
  start,
  headingLevel,
  foldShots = false,
}: {
  steps: GuideStep[]
  start?: GuideStart
  /** 3 si los pasos van dentro de otra sección con su h2 (el paso a paso de una guía de Dofus). */
  headingLevel?: 2 | 3
  /** El modo compacto: las capturas de cada paso, plegadas (GuideBlocks, `folded`). */
  foldShots?: boolean
}) {
  return (
    <QuestSteps
      headingLevel={headingLevel}
      steps={steps.map((step, index) => ({
        id: stepAnchor(index),
        stepKey: step.key,
        pin: stepPin(step),
        startNpc: index === 0 ? startSentenceNpc(step, start) : undefined,
        content: (
          <GuideBlocks blocks={step.blocks} minHeading={3} figures={foldShots ? 'folded' : true} />
        ),
      }))}
    />
  )
}

/**
 * El cuerpo partido de una guía (guideContent): la entrada, los pasos y el cierre, cada uno
 * solo si tiene algo. Lo comparten las guías de misión y el paso a paso de las de Dofus.
 */
export function GuideSections({
  content,
  start,
  headingLevel,
  introClassName,
  outroClassName,
  foldShots,
}: {
  content: GuideContent
  start?: GuideStart
  headingLevel?: 2 | 3
  introClassName?: string
  outroClassName?: string
  /** El modo compacto: las capturas de los pasos, plegadas. */
  foldShots?: boolean
}) {
  const { intro, steps, outro } = content
  // Con clase, cada parte va en su caja (la entrada y el cierre de una guía de misión).
  const part = (blocks: GuideBlock[], className?: string) =>
    blocks.length === 0 ? null : className ? (
      <div className={className}>
        <GuideBody blocks={blocks} />
      </div>
    ) : (
      <GuideBody blocks={blocks} />
    )
  return (
    <>
      {part(intro, introClassName)}
      {steps.length > 0 && (
        <GuideSteps steps={steps} start={start} headingLevel={headingLevel} foldShots={foldShots} />
      )}
      {part(outro, outroClassName)}
    </>
  )
}
