import { SOUNDS } from '@/audio'
import { batch, createSignal } from 'solid-js'

export const TOUR_STAGE_ASSET_TRANSITION_NAME = 'tour-stage-asset'

const [transitioningStageId, setTransitioningStageId] = createSignal<string | null>(null)
const [dialogAssetStageId, setDialogAssetStageId] = createSignal<string | null>(null)
const [pendingStageId, setPendingStageId] = createSignal<string | null>(null)

let activeToken = 0

function canRunViewTransition(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false
  if (typeof document.startViewTransition !== 'function') return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  return true
}

/**
 * True while a view transition for `stageId` has been requested and not yet settled.
 */
export function isStageTransitionPending(stageId: string): boolean {
  return pendingStageId() === stageId
}

/**
 * True only while the scene asset for `stageId` should own `view-transition-name: tour-stage-asset`.
 * Guarantees at most one element in the entire DOM has the name at any instant.
 */
export function isStageSceneAssetTransitioning(stageId: string): boolean {
  return transitioningStageId() === stageId && dialogAssetStageId() !== stageId
}

/**
 * True only while the dialog preview slot for `stageId` should own `view-transition-name: tour-stage-asset`.
 */
export function isStageDialogAssetTransitioning(stageId: string): boolean {
  return transitioningStageId() === stageId && dialogAssetStageId() === stageId
}

function settleTransition(token: number, transition: ViewTransition): void {
  const release = () => {
    if (activeToken !== token) return
    batch(() => {
      setTransitioningStageId(null)
      setPendingStageId(null)
    })
  }

  void transition.ready.catch(() => {})
  void transition.updateCallbackDone.catch(() => {})
  void transition.finished.then(release, release)
}

export function openStageWithTransition(stageId: string, openDialog: () => void): void {
  const token = ++activeToken
  SOUNDS.effects.tourAssetFlyIn.play()

  if (!canRunViewTransition()) {
    batch(() => {
      setPendingStageId(null)
      setTransitioningStageId(null)
      setDialogAssetStageId(stageId)
      openDialog()
    })
    return
  }

  // Mark pending and assign transition name to the scene asset BEFORE the old snapshot is captured.
  batch(() => {
    setPendingStageId(stageId)
    setDialogAssetStageId(null)
    setTransitioningStageId(stageId)
  })

  const transition = document.startViewTransition(() => {
    if (activeToken !== token) return
    // Move transition name to the dialog preview slot and open the dialog for the new snapshot.
    batch(() => {
      setDialogAssetStageId(stageId)
      openDialog()
    })
  })

  settleTransition(token, transition)
}

export function closeStageWithTransition(stageId: string, closeDialog: () => void): void {
  const token = ++activeToken
  SOUNDS.effects.tourAssetFlyOut.play()

  if (!canRunViewTransition()) {
    batch(() => {
      setPendingStageId(null)
      setTransitioningStageId(null)
      setDialogAssetStageId(null)
      closeDialog()
    })
    return
  }

  // Mark pending and assign transition name to the dialog preview slot BEFORE the old snapshot is captured.
  batch(() => {
    setPendingStageId(stageId)
    setTransitioningStageId(stageId)
    setDialogAssetStageId(stageId)
  })

  const transition = document.startViewTransition(() => {
    if (activeToken !== token) return
    // Move transition name back to the scene asset and close the dialog for the new snapshot.
    batch(() => {
      setDialogAssetStageId(null)
      closeDialog()
    })
  })

  settleTransition(token, transition)
}
