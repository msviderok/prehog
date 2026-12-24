import { SOUNDS } from '@/audio'
import { api } from '@/convex/api'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { useMutation, useQuery } from 'convex-solidjs'
import { useCallDuration } from './useCallDuration'

/** The one call there can be, and what to do about it. The same everywhere it is shown. */
export function useCall() {
  const { rtc } = useGlobalState()
  const { data: status } = useQuery(api.activeCall.status, {})
  const { data: role } = useQuery(api.activeCall.myRole, {})
  const { data: them } = useQuery(api.activeCall.findTheirUser, {})
  const { data: microphone } = useQuery(api.activeCall.myAudio, {})
  const { data: camera } = useQuery(api.activeCall.myVideo, {})
  const start = useMutation(api.activeCall.start)
  const cancel = useMutation(api.activeCall.cancel)
  const accept = useMutation(api.activeCall.accept)
  const reject = useMutation(api.activeCall.reject)
  const end = useMutation(api.activeCall.end)
  const toggleAudio = useMutation(api.activeCall.toggleAudio)
  const toggleVideo = useMutation(api.activeCall.toggleVideo)
  const duration = useCallDuration()

  const isIncoming = () => status() === 'awaiting-response' && role() === 'participant'
  const isPreparing = () => status() === 'preparing' && role() === 'host'
  const isLive = () => status() === 'in-progress'

  return {
    status,
    role,
    them,
    there: () => !!(status() && role() && them()),
    isIncoming,
    isPreparing,
    isLive,
    /** One line: how long it takes already, or what it waits for. */
    state() {
      if (isLive()) return duration() ?? '00:00'
      if (isPreparing()) return 'Ready to call'
      return isIncoming() ? 'Incoming call' : 'Calling…'
    },
    microphone: () => microphone() ?? false,
    camera: () => camera() ?? false,
    busy: () => start.isLoading() || accept.isLoading(),

    async start() {
      await rtc.checkAudioPermissions()
      await start.mutate({ audio: false, video: false })
      SOUNDS.dial.play()
    },
    cancel: () => void cancel.mutate({}),
    async accept() {
      await accept.mutate({})
      SOUNDS.accept.play()
    },
    async decline() {
      await reject.mutate({})
      SOUNDS.reject.play()
    },
    async end() {
      await end.mutate({})
      SOUNDS.end.play()
    },
    async toggleMicrophone() {
      const audio = await rtc.toggleAudio(!microphone())
      await toggleAudio.mutate({ audio })
    },
    toggleCamera: () => void toggleVideo.mutate({ video: !camera() }),
  }
}
