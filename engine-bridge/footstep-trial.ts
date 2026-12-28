export interface FootstepTrial {
  move(walking: boolean, running: boolean): void
  spatial(volume: number, pan: number): void
  dispose(): void
}
export const trialEvent = 'prehog:footstep-trial'
