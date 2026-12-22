import { SOUNDS } from '@/audio'
import { useCallDuration } from '@/components/game-ui/rtc-panel/useCallDuration'
import { api } from '@/convex/api'
import { useCurrentUser } from '@/routes/-components/ConvexClerkProvider'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { useMutation, useQuery } from 'convex-solidjs'
import { MicIcon, MicOffIcon, PhoneIcon, PhoneIncomingIcon, PhoneOffIcon, VideoIcon, VideoOffIcon, XIcon } from 'lucide-solid'
import { createMemo, Match, onCleanup, onMount, Show, Switch } from 'solid-js'
import '../chrome.css'
import { useFloatingContext } from '../FloatingContext'
import { UserAvatar } from '../UserAvatar'
import { FullScreenButton, WindowBar } from '../WindowBar'
import '../windows.css'
import { AudioButton } from './AudioButton'
import {
  useHandleIceCandidates,
  useHandleMediaToggle,
  useHandleReceiveAnswer,
  useHandleReceiveOfferAndSendAnswer,
  useHandleRtcCleanup,
  useHandleSendOffer,
  useHandleSound,
} from './useRtcHandlers'
import { VideoButton } from './VideoButton'

export function RtcPanel() {
  const { data: callStatus } = useQuery(api.activeCall.status, {})
  const { data: theirUser } = useQuery(api.activeCall.findTheirUser, {})
  const { data: myRole } = useQuery(api.activeCall.myRole, {})
  return (
    <Show when={callStatus() && theirUser() && myRole()}>
      <RtcPanelContent />
    </Show>
  )
}

function RtcPanelContent() {
  let myRef!: HTMLVideoElement
  let remoteRef!: HTMLVideoElement
  const duration = useCallDuration()
  const { rtc } = useGlobalState()
  const { docked, full } = useFloatingContext()
  const { data: callStatus } = useQuery(api.activeCall.status, {})
  const { data: myRole } = useQuery(api.activeCall.myRole, {})
  const { data: theirUser } = useQuery(api.activeCall.findTheirUser, {})

  useHandleSound()
  useHandleMediaToggle()
  useHandleRtcCleanup()

  useHandleSendOffer()
  useHandleReceiveOfferAndSendAnswer()
  useHandleReceiveAnswer()
  useHandleIceCandidates()

  onMount(() => rtc.initRtc(myRef, remoteRef))
  onCleanup(() => rtc.cleanup())

  const isIncoming = () => callStatus() === 'awaiting-response' && myRole() === 'participant'
  const state = () => {
    if (callStatus() === 'in-progress') return duration() ?? '00:00'
    if (callStatus() === 'preparing') return 'Ready to call'
    return isIncoming() ? 'Incoming call' : 'Calling…'
  }

  return (
    <section
      class="ink-window call-window on-paper"
      data-surface="paper"
      data-status={callStatus()}
      aria-label={`Call with ${theirUser()?.fullname ?? ''}`}
    >
      <WindowBar
        buttons={
          <Show when={docked() && full()}>
            <FullScreenButton call class="window-button" shrinkLabel="Shrink below the street" />
          </Show>
        }
      >
        <span class="phone">
          <Show when={isIncoming()} fallback={<PhoneIcon aria-hidden="true" />}>
            <PhoneIncomingIcon aria-hidden="true" />
          </Show>
        </span>
        <div class="who">
          <h2 title={theirUser()?.fullname}>{theirUser()?.fullname}</h2>
          {/* Not announced every second. */}
          <p class="state" role={callStatus() === 'in-progress' ? 'timer' : 'status'}>
            {state()}
          </p>
        </div>
      </WindowBar>

      <div class="stage">
        <VideoView ref={remoteRef} type="them-view" />
        <VideoView ref={myRef} type="my-view" />
      </div>

      <Show when={rtc.audioPermissions() === 'denied'}>
        <p class="blocked">Your browser blocks the microphone. Allow it for this page to talk.</p>
      </Show>

      <footer class="controls">
        <Switch>
          <Match when={myRole() === 'host' && callStatus() === 'preparing'}>
            <Actions.StartAudioCall />
            {/*<Actions.StartVideoCall />*/}
            <Actions.Expand />
            <Actions.CancelCall />
          </Match>

          <Match when={isIncoming()}>
            <Actions.AcceptCall />
            <Actions.Expand />
            <Actions.DeclineCall />
          </Match>

          <Match when={callStatus() === 'awaiting-response' || callStatus() === 'in-progress'}>
            <Actions.AudioToggle />
            <Actions.VideoToggle />
            <Actions.Expand />
            <Actions.EndCall />
          </Match>
        </Switch>
      </footer>
    </section>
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

const Actions = {
  /** In the strip below the street every button is in one row. This one sits in the title bar otherwise. */
  Expand() {
    const { docked, full } = useFloatingContext()
    return (
      <Show when={docked() && !full()}>
        <FullScreenButton call class="ink-button" shrinkLabel="Shrink below the street" />
      </Show>
    )
  },
  StartAudioCall() {
    const { rtc } = useGlobalState()
    const startCall = useMutation(api.activeCall.start)
    return (
      <AudioButton>
        <button
          type="button"
          class="ink-button gold"
          disabled={rtc.audioPermissions() === 'denied' || startCall.isLoading()}
          onClick={async () => {
            await rtc.checkAudioPermissions()
            await startCall.mutate({ audio: false, video: false })
            SOUNDS.dial.play()
          }}
        >
          <PhoneIcon aria-hidden="true" />
          <span class="label">Start call</span>
        </button>
      </AudioButton>
    )
  },
  StartVideoCall() {
    const { rtc } = useGlobalState()
    const startCall = useMutation(api.activeCall.start)
    return (
      <VideoButton>
        <button
          type="button"
          class="ink-button gold"
          disabled={rtc.videoPermissions() === 'denied' || startCall.isLoading()}
          onClick={async () => {
            await rtc.checkVideoPermissions()
            await startCall.mutate({ audio: false, video: false })
            SOUNDS.dial.play()
          }}
        >
          <VideoIcon aria-hidden="true" />
          <span class="label">Start video</span>
        </button>
      </VideoButton>
    )
  },
  AudioToggle() {
    const { rtc } = useGlobalState()
    const { data: myAudio } = useQuery(api.activeCall.myAudio, {})
    const { data: callStatus } = useQuery(api.activeCall.status, {})
    const toggleAudio = useMutation(api.activeCall.toggleAudio)
    // The microphone goes on by itself once they pick up. There is nothing to mute before that.
    const isWaiting = () => callStatus() !== 'in-progress'
    return (
      <AudioButton>
        <button
          type="button"
          class="ink-button"
          aria-label="Microphone"
          title={isWaiting() ? 'Your microphone turns on when they pick up' : myAudio() ? 'Mute' : 'Unmute'}
          aria-pressed={myAudio() ?? false}
          disabled={isWaiting()}
          onClick={async () => {
            const audioEnabled = await rtc.toggleAudio(!myAudio())
            await toggleAudio.mutate({ audio: audioEnabled })
          }}
        >
          <Show when={myAudio()} fallback={<MicOffIcon aria-hidden="true" />}>
            <MicIcon aria-hidden="true" />
          </Show>
        </button>
      </AudioButton>
    )
  },
  VideoToggle() {
    const { data: myVideo } = useQuery(api.activeCall.myVideo, {})
    const toggleVideo = useMutation(api.activeCall.toggleVideo)
    return (
      <VideoButton>
        <button
          type="button"
          class="ink-button"
          aria-label="Camera"
          title={myVideo() ? 'Turn the camera off' : 'Turn the camera on'}
          aria-pressed={myVideo() ?? false}
          onClick={() => void toggleVideo.mutate({ video: !myVideo() })}
        >
          <Show when={myVideo()} fallback={<VideoOffIcon aria-hidden="true" />}>
            <VideoIcon aria-hidden="true" />
          </Show>
        </button>
      </VideoButton>
    )
  },
  AcceptCall() {
    const acceptCall = useMutation(api.activeCall.accept)
    return (
      <AudioButton>
        <button
          type="button"
          class="ink-button gold"
          disabled={acceptCall.isLoading()}
          onClick={async () => {
            await acceptCall.mutate({})
            SOUNDS.accept.play()
          }}
        >
          <PhoneIncomingIcon aria-hidden="true" />
          <span class="label">Accept</span>
        </button>
      </AudioButton>
    )
  },
  DeclineCall() {
    const rejectCall = useMutation(api.activeCall.reject)
    return (
      <button
        type="button"
        class="ink-button coral"
        onClick={async () => {
          await rejectCall.mutate({})
          SOUNDS.reject.play()
        }}
      >
        <PhoneOffIcon aria-hidden="true" />
        <span class="label">Decline</span>
      </button>
    )
  },
  EndCall() {
    const endCall = useMutation(api.activeCall.end)
    return (
      <button
        type="button"
        class="ink-button coral"
        onClick={async () => {
          await endCall.mutate({})
          SOUNDS.end.play()
        }}
      >
        <PhoneOffIcon aria-hidden="true" />
        <span class="label">End call</span>
      </button>
    )
  },
  CancelCall() {
    const cancelCall = useMutation(api.activeCall.cancel)
    return (
      <button type="button" class="ink-button coral" onClick={() => void cancelCall.mutate({})}>
        <XIcon aria-hidden="true" />
        <span class="label">Cancel</span>
      </button>
    )
  },
}
