import { Howl, Howler } from 'howler'
import { playAloud } from './whoosh'

/** What Howler keeps for a sound that plays. */
type Playing = { _node?: AudioNode }
type Inside = { _soundById?: (id: number) => Playing | null }

/** Howler uses its nodes again, so a stop that comes late must not touch the next sound. */
const owner = new WeakMap<AudioNode, number>()

/** Plays a sound of the game for somebody who works on it. It is heard while the game is muted, and nothing else is. */
export function audition(sound: { play: (sprite?: string) => unknown }, sprite?: string) {
  if (!(sound instanceof Howl)) return playAloud(() => void sound.play(sprite))
  const id = sound.play(sprite)
  const { ctx, masterGain } = Howler
  const node = (sound as Inside)._soundById?.(id)?._node
  if (!ctx || !masterGain || !(node instanceof AudioNode)) return
  // Muting closes the gain that everything goes through, so this one goes around it.
  node.disconnect()
  node.connect(ctx.destination)
  owner.set(node, id)
  const back = () => {
    sound.off('end', done, id)
    sound.off('stop', back, id)
    if (owner.get(node) !== id) return
    owner.delete(node)
    node.disconnect()
    node.connect(masterGain)
  }
  const done = () => {
    if (!sound.loop(id)) back()
  }
  sound.on('end', done, id)
  sound.on('stop', back, id)
}
