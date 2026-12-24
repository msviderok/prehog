import { api } from '@/convex/api'
import { useCurrentUser } from '@/routes/-components/ConvexClerkProvider'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { useQuery } from 'convex-solidjs'
import { MicOffIcon } from 'lucide-solid'
import { createEffect, createMemo, createSignal, on, onCleanup, onMount, Show } from 'solid-js'
import { phone } from '../phone/phone'
import { UserAvatar } from '../UserAvatar'
import { useCall } from './useCall'
import {
  useHandleIceCandidates,
  useHandleMediaToggle,
  useHandleReceiveAnswer,
  useHandleReceiveOfferAndSendAnswer,
  useHandleRtcCleanup,
  useHandleSendOffer,
  useHandleSound,
} from './useRtcHandlers'

/** Where the pictures are right now: on the phone, in a window, on the whole screen, or nowhere. */
const [slots, setSlots] = createSignal<readonly HTMLElement[]>([])

/** The place for the pictures of the call. The one that came last gets them. */
export function CallStage() {
  let slot!: HTMLDivElement
  onMount(() => {
    setSlots((all) => [...all, slot])
    onCleanup(() => setSlots((all) => all.filter((each) => each !== slot)))
  })
  return <div ref={slot} class="stage-slot" />
}

/**
 * The connection, the sound and the two pictures of a call. It lives as long as the call does. The pictures are one
 * element that moves from place to place, so nothing hangs up when the phone goes into the pocket.
 */
export function CallMedia() {
  const call = useCall()
  return (
    <Show when={call.there()}>
      <Media />
    </Show>
  )
}

function Media() {
  let myRef!: HTMLVideoElement
  let remoteRef!: HTMLVideoElement
  let pocket!: HTMLDivElement
  let stage!: HTMLDivElement
  const { rtc } = useGlobalState()
  const call = useCall()

  useHandleSound()
  useHandleMediaToggle()
  useHandleRtcCleanup()

  useHandleSendOffer()
  useHandleReceiveOfferAndSendAnswer()
  useHandleReceiveAnswer()
  useHandleIceCandidates()

  onMount(() => rtc.initRtc(myRef, remoteRef))
  onCleanup(() => rtc.cleanup())

  createEffect(() => {
    const place = slots().at(-1) ?? pocket
    if (stage.parentElement === place) return
    place.append(stage)
    // A video that moves in the page stops.
    for (const video of [myRef, remoteRef]) if (video.srcObject) void video.play().catch(() => {})
  })
  onCleanup(() => stage.remove())

  phone.setOnCall(true)
  onCleanup(() => phone.setOnCall(false))
  createEffect(
    on(call.isIncoming, (incoming) => {
      if (!incoming || !phone.isOpen()) return
      // Somebody who writes goes on writing. It rings in the bar above.
      if (document.activeElement?.matches('textarea, input')) return
      phone.go({ app: 'call' })
      // Whatever they were about to press was not meant for this.
      phone.waitKeys(600)
    }),
  )

  return (
    <div ref={pocket} hidden>
      <div ref={stage} class="stage">
        <VideoView ref={remoteRef} type="them-view" />
        <VideoView ref={myRef} type="my-view" />
      </div>
    </div>
  )
}

function VideoView(props: { type: 'my-view' | 'them-view'; ref: HTMLVideoElement }) {
  const isMyView = props.type === 'my-view'
  const currentUser = useCurrentUser()

  const { data: callStatus } = useQuery(api.activeCall.status, {})
  const { data: myRole } = useQuery(api.activeCall.myRole, {})
  const { data: theirUser } = useQuery(api.activeCall.findTheirUser, {})
  const { data: isCallEstablished } = useQuery(api.activeCall.isCallEstablished, {})
  const { data: myAudio } = useQuery(api.activeCall.myAudio, {}, { keepPreviousData: true, enabled: isMyView })
  const { data: myVideo } = useQuery(api.activeCall.myVideo, {}, { keepPreviousData: true, enabled: isMyView })
  const { data: theirAudio } = useQuery(api.activeCall.theirAudio, {}, { keepPreviousData: true, enabled: !isMyView })
  const { data: theirVideo } = useQuery(api.activeCall.theirVideo, {}, { keepPreviousData: true, enabled: !isMyView })

  const user = createMemo(() => (isMyView ? currentUser() : theirUser()))
  const hasVideo = () => (isMyView ? myVideo() : theirVideo()) === true
  const isMuted = () => isCallEstablished() === true && (isMyView ? myAudio() : theirAudio()) === false

  const caption = () => {
    if (isMyView) return 'You'
    if (callStatus() === 'preparing') return 'Ready when you are'
    if (callStatus() === 'in-progress') return 'Camera is off'
    return myRole() === 'host' ? 'Waiting for an answer' : 'Wants to talk to you'
  }

  return (
    <div class="view" data-whos={props.type}>
      <video autoplay playsinline muted={isMyView} ref={props.ref} />

      <Show when={!hasVideo()}>
        <div class="no-video">
          <Show when={user()}>
            {(u) => (
              <span class="face" data-ringing={!isMyView && callStatus() === 'awaiting-response' ? '' : undefined}>
                <UserAvatar user={u()} showOnlineBadge={false} />
              </span>
            )}
          </Show>
          <span class="caption">{caption()}</span>
        </div>
      </Show>

      <Show when={isMuted()}>
        <span class="muted">
          <MicOffIcon aria-hidden="true" />
          <span class="sr-only">{isMyView ? 'You are muted' : 'They are muted'}</span>
        </span>
      </Show>
    </div>
  )
}
