import { Face } from '@/components/board/Face'
import { personText, spotsText } from '@/components/board/logic'
import { PostRow, Slots, TargetArt } from '@/components/board/PostRow'
import { boardStrings as b } from '@/components/board/strings'

import { SAMPLE_NOW, SAMPLE_POSTS } from './sample-data'
import { SampleDetail, SampleTalk, SampleWindow } from './SampleWindow'
import { communityStrings } from './strings'

const s = communityStrings.board.sample

/** El tablero de ejemplo, con las piezas del de verdad (BoardPage, Thread). */
export function BoardSample() {
  return (
    <SampleWindow
      label={s.label}
      note={s.note}
      list={
        <ul className="tb-list" role="list">
          {SAMPLE_POSTS.map(({ post }, i) => (
            <PostRow key={post.id} post={post} wide current={i === 0} server now={SAMPLE_NOW} />
          ))}
        </ul>
      }
    >
      {SAMPLE_POSTS.map(({ post, talk }, i) => {
        const { target, author } = post
        return (
          <SampleDetail key={post.id} id={post.id} first={i === 0}>
            <div className="tb-th__h">
              <TargetArt target={target} size="lg" />
              <div>
                <p className="tb-micro">{`${b.kinds[target.kind]} · ${b.level(post.level)}`}</p>
                <h3 className="tb-th__t" tabIndex={-1}>
                  {target.name}
                </h3>
              </div>
            </div>
            <div className="tb-th__ad">
              <div className="tb-by">
                <Face person={author} size="md" />
                <p>
                  <b>{author.name}</b>
                  <span>{`${personText(author)} · ${post.server}`}</span>
                </p>
              </div>
              <p className="tb-th__d">{post.body}</p>
              <div className="tb-group">
                <Slots post={post} />
                <p>
                  <b>{spotsText(post)}</b>
                  <span>{s.group}</span>
                </p>
              </div>
            </div>
            <SampleTalk messages={talk} />
          </SampleDetail>
        )
      })}
    </SampleWindow>
  )
}
