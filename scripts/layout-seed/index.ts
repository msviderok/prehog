import { layout as application } from './application'
import { layout as main } from './main'
import { layout as personal } from './personal'
import { layout as pet } from './pet'
import { layout as experience } from './experience'
import type { CurrentScene, Layout, Perspective } from '../../engine-bridge/layout-types'

export const layouts = { application, main, personal, pet, experience } satisfies Record<CurrentScene, Layout>
export const perspective: Perspective = { far: { scale: 0.85 }, near: { scale: 1 } }
