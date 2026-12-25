import type { AssetElement, CurrentScene, LayoutCredit, LayoutKey, Rect, Snapshot, UploadSource } from './layout-types'
export type { LayoutKey, Snapshot } from './layout-types'

/** What the engine asks about the Scene that is edited. */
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
  live(key: LayoutKey): Promise<Snapshot | null>
  /** Puts it live. The last one wins. */
  save(key: LayoutKey, snapshot: Snapshot): Promise<number>
  /** Uploads an itch.io image or tile to UploadThing once per sha256. Admin only. */
  upload(bytes: ArrayBuffer, credit: LayoutCredit, footprint: Rect): Promise<Omit<UploadSource, 'credit'>>
  /** Uploads used by any Scene's live Layout or the admin's drafts. */
  uploads(): Promise<{ name: string; upload: UploadSource }[]>
}
