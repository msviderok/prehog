import type { AssetElement, CurrentScene, LayoutCredit, LayoutKey, Rect, Snapshot, UploadSource } from './layout-types'
export type { LayoutKey, Snapshot } from './layout-types'

export interface LayoutHost {
  scene(): CurrentScene
  onScene(cb: (scene: CurrentScene) => void): () => void
  dimensions(): { width: number; height: number }
  frame(): DOMRect
  preview(key: LayoutKey, draft: Snapshot | null): void
  elementsAt(clientX: number, clientY: number): string[]
  registry(): { encounters: readonly string[]; behaviours: readonly string[] }
  images(): readonly { routeId: string; name: string; src: string; width: number; height: number }[]
  previewFootprint(asset: AssetElement, source: { width: number; height: number; footprint?: Rect }): Rect | null
  footprint(elementId: string): Rect | null
  locked(): readonly string[]
  footY(asset: AssetElement): number
}

export interface LayoutBackend {
  readonly dev: boolean
  live(key: LayoutKey): Promise<{ revision: number; snapshot: Snapshot } | null>
  state(key: LayoutKey): Promise<{ draft: { version: number; snapshot: Snapshot } | null; head: number }>
  history(
    key: LayoutKey,
    before?: number,
  ): Promise<{ revision: number; date: number; restoredFrom?: number; description?: string; summary: string }[]>
  /** A published revision's snapshot, for comparison and draft restoration. */
  revision(key: LayoutKey, revision: number): Promise<Snapshot | null>
  saveDraft(
    key: LayoutKey,
    snapshot: Snapshot,
    expectedDraft: number,
    expectedHead?: number,
  ): Promise<{ version: number }>
  publish(key: LayoutKey, expectedDraft: number, expectedHead: number, description?: string): Promise<number>
  /** Uploads an itch.io image or tile to UploadThing once per sha256. Admin only. */
  upload(bytes: ArrayBuffer, credit: LayoutCredit, footprint: Rect): Promise<Omit<UploadSource, 'credit'>>
  /** Uploads used by any Scene's live Layout or the admin's drafts. */
  uploads(): Promise<{ name: string; upload: UploadSource }[]>
}
