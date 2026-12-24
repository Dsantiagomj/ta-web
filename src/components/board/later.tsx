import { lazyPart } from './lazy-part'
import { boardStrings as s } from './strings'

const texts = (loading: string) => ({ loading, failed: s.report.unopened, retry: s.retry })

export const PostForm = lazyPart(
  () => import('./PostForm').then((module) => module.PostForm),
  texts(s.form.loading),
)
export const Thread = lazyPart(
  () => import('./Thread').then((module) => module.Thread),
  texts(s.thread.loading),
)
