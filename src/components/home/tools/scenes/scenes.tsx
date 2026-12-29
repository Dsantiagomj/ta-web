import type { CSSProperties } from 'react'

import { StaticImg } from '@/components/site/StaticImg'
import { cx } from '@/components/ui/cx'

import { npc } from '../../scene-art'
import { SceneImg } from '../../SceneImg'
import { homeStrings } from '../../strings'
import { Backdrop, Check, Done, Fighter, Who } from './parts'

// Las escenas que son un dibujo: ejemplos con los sitios y los personajes del juego. Se ven
// terminadas sin JavaScript; con él, tools-ui.ts las anima una vez al elegirlas (scenes.css).
const s = homeStrings.scenes
const { you } = homeStrings.tools

const Egg = ({ name }: { name: string }) => (
  <StaticImg src={`/img/game/dofus/${name}.webp`} width={128} height={128} loading="lazy" />
)

/** Dos Dofus, una ruta: la mazmorra que piden sus dos misiones se hace una sola vez. */
export const PlannerScene = () => (
  <div className="scene scene-plan">
    <Backdrop place="morsaguino" focus="30% 60%" />
    <div className="scene__head">
      <span className="scene-plan__eggs">
        <Egg name="dofus-de-los-hielos" />
        <Egg name="dofus-ebano" />
      </span>
      <p>
        <b>{s.planner.title}</b>
        <small>{s.planner.text}</small>
      </p>
    </div>
    <ul className="scene__list scene-plan__quests">
      {s.planner.quests.map((quest, i) => (
        <Done key={quest} i={i}>
          {quest}
        </Done>
      ))}
      <li className="scene-plan__end">{s.planner.end}</li>
    </ul>
    <Who spot={{ x: 17, h: 56, b: 5 }} narrow={{ x: 20, h: 46, b: 5 }} at={1300} name={you}>
      <Fighter name="xelor" />
    </Who>
    <Who
      spot={{ x: 52, h: 66, b: 5 }}
      narrow={{ x: 66, h: 50, b: 5 }}
      at={1700}
      name={s.planner.boss}
      className="scene-plan__boss"
    >
      <SceneImg art={npc('morsaguino')} />
    </Who>
  </div>
)

/** El monstruo que se aclara: el lienzo pixelado lo pinta guess-ui.ts sobre el dibujo. */
export const GamesScene = () => (
  <div className="scene scene-guess" data-end="">
    <Backdrop place="feria" focus="40% 70%" />
    <div className="scene-guess__art">
      <SceneImg art={npc('crunchidor')} />
      <canvas width="480" height="480" />
    </div>
    <div className="scene-guess__in">
      <p className="scene-guess__q">{s.games.question}</p>
      <p className="scene-guess__field">
        <span>{s.games.answer}</span>
      </p>
      <p className="scene-guess__ok">
        <Check /> {s.games.right}
      </p>
    </div>
  </div>
)

/** El grupo se junta en la sala del Rey Nidas: quien busca, quien ya iba y los dos que responden. */
export const BoardScene = () => {
  const { crew, missing } = s.board
  const team = [
    { name: 'torrente-arcano', at: 0 },
    { name: 'sram', at: 150 },
    { name: 'xelor', at: 1500, says: s.board.join, more: s.board.when },
    { name: 'hipermaga', at: 2900, says: s.board.too },
  ] as const
  return (
    <div className="scene scene-board">
      <Backdrop place="nidas" focus="30% 60%" />
      <div className="scene__head">
        <StaticImg
          src="/img/comunidad/monstruo-1106.webp"
          width={128}
          height={128}
          loading="lazy"
        />
        <p>
          <b>{s.board.boss}</b>
          <small>{s.board.by}</small>
        </p>
        <p className="scene-board__missing">
          {missing.map((text) => (
            <span key={text}>{text}</span>
          ))}
        </p>
      </div>
      <ul className="scene-board__row">
        {team.map(({ name, at, ...line }, i) => (
          <li key={name} style={{ '--t': `${at}ms`, '--i': i } as CSSProperties}>
            <Fighter name={name} />
            <b>{crew[i]}</b>
            {'says' in line && (
              <q>
                {line.says}
                {'more' in line && <i> {line.more}</i>}
              </q>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

const Soul = ({
  art,
  text: [name, state],
  theirs,
}: {
  art: 'tsumani' | 'gurlo'
  text: readonly string[]
  theirs?: boolean
}) => (
  <div className={cx('scene-trade__soul', theirs && 'scene-trade__soul--theirs')}>
    <SceneImg art={npc(art)} />
    <p>
      <b>{name}</b>
      <small>{state}</small>
    </p>
  </div>
)

/** Un cambio: cada alma empieza junto a su dueño, se propone, se acepta y se cruzan. */
export const TradesScene = () => (
  <div className="scene scene-trade">
    <Backdrop place="otomai" focus="55% 60%" />
    <ol className="scene__head scene-trade__steps">
      {s.trades.steps.map((step, i) => (
        <Done key={step} i={i}>
          {step}
        </Done>
      ))}
    </ol>
    <Who
      spot={{ x: 13, h: 50, b: 14 }}
      narrow={{ x: 17, h: 38, b: 30 }}
      name={you}
      says={s.trades.offer}
    >
      <Fighter name="xelor" />
    </Who>
    <Who
      spot={{ x: 87, h: 50, b: 14 }}
      narrow={{ x: 81, h: 38, b: 30 }}
      flip
      name={s.trades.other}
      says={s.trades.yes}
    >
      <Fighter name="torrente-arcano" />
    </Who>
    <Soul art="tsumani" text={s.trades.mine} />
    <Soul art="gurlo" text={s.trades.theirs} theirs />
  </div>
)

/** La ventana de Misiones del juego, dibujada, y lo que la web lee de ella. */
export const ImportScene = () => (
  <div className="scene scene-import">
    <Backdrop place="tienda" focus="50% 70%" />
    <div className="scene-import__shot">
      <p className="scene-import__bar">{s.import.window}</p>
      <p className="scene-import__tabs">
        {s.import.tabs.map((tab) => (
          <span key={tab}>{tab}</span>
        ))}
      </p>
      <ul>
        {s.import.closed.map((group) => (
          <li key={group} className="scene-import__group">
            {group} <span>+</span>
          </li>
        ))}
        <li className="scene-import__group">
          {s.import.group} <span>−</span>
        </li>
        {s.import.quests.map(([quest, level]) => (
          <li key={quest}>
            {quest} <span>{level}</span>
          </li>
        ))}
      </ul>
      <i />
    </div>
    <ul className="scene__list">
      <li className="scene-import__h">
        {s.import.group} <span>{s.import.read}</span>
      </li>
      {s.import.quests.slice(0, 3).map(([quest], i) => (
        <Done key={quest} i={i}>
          {quest}
        </Done>
      ))}
      <li className="scene-import__more">{s.import.more}</li>
    </ul>
    <Who spot={{ x: 62, h: 52, b: 5 }} narrow={{ x: 78, h: 42, b: 5 }} at={200} name={you}>
      <Fighter name="xelor" />
    </Who>
  </div>
)
