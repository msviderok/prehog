import { SOUNDS } from '@/audio'
import { audioLatency } from '@/audio/latency'
import { sound } from '@/audio/sound'
import { engine } from '@/components/game-ui/engine'
import { SCENE } from '@/lib/constants'
import { createRAFLoop } from '@/lib/createRAFLoop'
import { createSignal, Show, untrack } from 'solid-js'
import { useGlobalState } from '../../-components/GlobalStateContext'
import { introGuide } from '../../-components/introGuide'
import { zFor } from '../../-components/scene-geometry'
import boombox from './boombox.png'
import './music-hog.css'

const { width: W, height: H } = SCENE.main
/** Of `prehog_loop_1`: 192 beats in 104.7 seconds. */
const BPM = 110

/** In scene px. In the picture he looks to the left. */
const HEIGHT = 370
const RATIO = 518 / 720

/** The walk has music, and they can hear it. */
const music = () => introGuide.active() && sound.on()
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** 0 on the beat, 1 between two beats. On the one they hear: Bluetooth is late, see `audioLatency`. */
const offBeat = () => {
  const heard = SOUNDS.music.prehog_loop_1.seek() - audioLatency.offsetMs() / 1000
  return Math.abs(Math.sin((heard * BPM * Math.PI) / 60))
}

/** Somebody has to carry the music. He keeps close to the player, a step behind them, and is never in front of them. */
export function MusicHog() {
  const { gameState, player, touchPhysics } = useGlobalState()
  const [here, setHere] = createSignal(false)
  let el: HTMLDivElement | undefined
  let x = 0
  let y = 0
  let speed = 0
  let steps = 0
  let right = true
  const me = () => (player.x * W) / 100

  createRAFLoop(() => true, {
    autostart: true,
    fn: (_now, elapsed) => {
      if (gameState.currentScene() !== 'main' || engine.isEditing()) return
      const wanted = music()
      const floor = (player.floorPosition().y * H) / 100 - 14
      if (!untrack(here)) {
        if (!wanted) return
        x = me() - 1100
        y = floor
        speed = 0
        setHere(true)
        return
      }
      const dt = Math.min(elapsed, 0.05)
      const { basePxPerSec } = touchPhysics.settings()
      const pace = player.isWalking() ? player.__gameloop.speed * basePxPerSec : 0
      const gap = me() - x
      const side = gap < 0 ? 1 : -1
      let want = x
      if (!wanted) want = me() - 1800
      else if (Math.abs(gap) > 250) want = me() + side * 250
      // They stopped right in front of him.
      else if (!pace && Math.abs(gap) < 190) want = me() + (me() < 400 ? 1 : side) * 215
      const left = want - x
      const most = wanted ? Math.max(basePxPerSec, pace) * 1.2 + Math.abs(left) : Math.max(basePxPerSec, pace) * 2.2
      const target = Math.sign(left) * Math.min(most, Math.abs(left) * 7)
      speed += (target - speed) * Math.min(1, dt * 10)
      if (Math.abs(left) < 2 && Math.abs(speed) < 30) speed = 0
      x += speed * dt
      y += (floor - y) * Math.min(1, dt * 8)
      if (!wanted && (x < -300 || me() - x > 1700)) return setHere(false)

      if (!el) return
      const walking = Math.abs(speed) > 60
      if (walking) right = speed > 0
      else if (Math.abs(gap) > 60) right = gap > 0
      steps = walking ? steps + dt * (8 + 4 * Math.min(2, Math.abs(speed) / 1000)) : 0
      const still = calm()
      const beat = still || !wanted ? 0 : offBeat()
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${zFor({ footY: Math.min(y / H, player.floorPosition().y / 100 - 0.001) * 100, worldUnitY: H / 100 })}px)`
      el.style.setProperty(
        '--lift',
        `${still ? 0 : (walking ? -Math.abs(Math.sin(steps)) * 16 : -beat * 7).toFixed(1)}px`,
      )
      el.style.setProperty('--lean', `${still || !walking ? 0 : (Math.sin(steps) * 4).toFixed(2)}deg`)
      el.style.setProperty('--squash', walking || !wanted ? '1' : (0.975 + beat * 0.025).toFixed(4))
      el.style.setProperty('--flip', right ? '-1' : '1')
    },
  })

  return (
    <Show when={here()}>
      <div
        ref={el}
        class="music-hog"
        style={{ '--height': `${HEIGHT}px`, '--ratio': RATIO, transform: 'translate(-2000px)' }}
        aria-hidden="true"
      >
        <img src={boombox} alt="" draggable={false} />
        <Show when={music()}>
          <div class="music-notes">
            <span>♪</span>
            <span>♫</span>
          </div>
        </Show>
      </div>
    </Show>
  )
}
