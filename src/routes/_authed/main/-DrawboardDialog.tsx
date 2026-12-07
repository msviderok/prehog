import { SOUNDS } from '@/audio'
import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { DialogTitle } from '@/components/ui/dialog'
import {
  Tooltip,
  TooltipArrow,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from 'cn'
import {
  CheckIcon,
  DownloadIcon,
  EraserIcon,
  InfoIcon,
  PaintbrushIcon,
  Redo2Icon,
  Trash2Icon,
  Undo2Icon,
} from 'lucide-solid'
import { batch, createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js'
import { useGlobalState } from '../-components/GlobalStateContext'

const STORAGE_KEY = 'prehog:drawboard:v2'
const VIEWBOX_WIDTH = 1094
const VIEWBOX_HEIGHT = 516
const BOARD_SURFACE_COLOR = '#fbe1ca'
const BOARD_BEVEL_COLOR = '#c0ac9a'
const BOARD_BEVEL_HEIGHT = 22 // 4.3% of 516px, matching building_1.png top inner bevel
const WALL_TERRACOTTA_COLOR = '#b45c4a'
const DOOR_ACCENT_BROWN = '#5d281d'
const MAX_HISTORY = 60
const MIN_POINT_DISTANCE = 1.6

export interface DrawboardDialogProps {
  /** Optional controlled open state for standalone usage; omitted when mounted inside InteractiveNode.Dialog */
  open?: boolean
  /** Optional controlled open-change handler */
  onOpenChange?: (open: boolean) => void
  /** Optional close callback */
  onClose?: () => void
}

type ToolMode = 'draw' | 'erase'

interface Point {
  x: number
  y: number
}

interface Stroke {
  id: string
  color: string
  size: number
  points: Point[]
}

const PALETTE: readonly { id: string; label: string; hex: string; isLight?: boolean }[] = [
  { id: 'black', label: 'Pure Black', hex: '#151515' },
  { id: 'mustard', label: 'Mustard Yellow', hex: '#F9BD2B' },
  { id: 'orange', label: 'Sunset Orange', hex: '#F54E00' },
  { id: 'blue', label: 'Cornflower Blue', hex: '#2F80FA' },
  { id: 'emerald', label: 'Emerald', hex: '#2B8A3E' },
  { id: 'crimson', label: 'Crimson', hex: '#DC2626' },
  { id: 'chalk', label: 'Chalk White', hex: '#FDFDF8', isLight: true },
]

const BRUSH_SIZES: readonly { id: string; label: string; size: number; dotPx: number }[] = [
  { id: 'fine', label: 'Fine', size: 3.5, dotPx: 6 },
  { id: 'medium', label: 'Medium', size: 8, dotPx: 10 },
  { id: 'chunky', label: 'Chunky', size: 15, dotPx: 15 },
  { id: 'spray', label: 'Spray-wide', size: 28, dotPx: 20 },
]

// Shared SSR-safe reactive stroke store so DrawboardWallOverlay on /main mirrors edits live
const [sharedStrokes, setSharedStrokes] = createSignal<Stroke[]>([])
const [sharedActiveStroke, setSharedActiveStroke] = createSignal<Stroke | null>(null)
let strokesHydrated = false

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function createStrokeId(): string {
  return `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function loadSavedStrokes(): Stroke[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const valid: Stroke[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const candidate = item as Record<string, unknown>
      if (
        typeof candidate.id !== 'string' ||
        typeof candidate.color !== 'string' ||
        typeof candidate.size !== 'number' ||
        !Number.isFinite(candidate.size) ||
        candidate.size <= 0 ||
        !Array.isArray(candidate.points)
      ) {
        continue
      }
      const points: Point[] = []
      for (const pt of candidate.points) {
        if (
          pt &&
          typeof pt === 'object' &&
          typeof (pt as Point).x === 'number' &&
          typeof (pt as Point).y === 'number' &&
          Number.isFinite((pt as Point).x) &&
          Number.isFinite((pt as Point).y)
        ) {
          points.push({
            x: clamp((pt as Point).x, 0, VIEWBOX_WIDTH),
            y: clamp((pt as Point).y, 0, VIEWBOX_HEIGHT),
          })
        }
      }
      if (points.length > 0) {
        valid.push({
          id: candidate.id,
          color: candidate.color,
          size: candidate.size,
          points,
        })
      }
    }
    return valid
  } catch {
    return []
  }
}

function saveStrokes(strokes: Stroke[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(strokes))
  } catch {
    // Ignore quota or private-browsing storage errors
  }
}

function ensureStrokesHydrated(): void {
  if (strokesHydrated || typeof window === 'undefined') return
  strokesHydrated = true
  setSharedStrokes(loadSavedStrokes())
}

function commitStrokes(next: Stroke[] | ((prev: Stroke[]) => Stroke[])): void {
  const resolved = typeof next === 'function' ? next(sharedStrokes()) : next
  setSharedStrokes(resolved)
  saveStrokes(resolved)
}

/**
 * Convert freehand points into a smooth SVG path using quadratic midpoint interpolation.
 */
function buildSmoothPath(points: readonly Point[]): string {
  const count = points.length
  if (count === 0) return ''
  const first = points[0]!
  if (count === 1) {
    return `M ${first.x} ${first.y} L ${(first.x + 0.01).toFixed(2)} ${(first.y + 0.01).toFixed(2)}`
  }
  if (count === 2) {
    const second = points[1]!
    return `M ${first.x} ${first.y} L ${second.x} ${second.y}`
  }

  let d = `M ${first.x} ${first.y}`
  for (let i = 1; i < count - 1; i++) {
    const curr = points[i]!
    const next = points[i + 1]!
    const midX = Math.round(((curr.x + next.x) / 2) * 10) / 10
    const midY = Math.round(((curr.y + next.y) / 2) * 10) / 10
    d += ` Q ${curr.x} ${curr.y} ${midX} ${midY}`
  }
  const last = points[count - 1]!
  d += ` L ${last.x} ${last.y}`
  return d
}

function getSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number): Point {
  const ctm = svg.getScreenCTM()
  if (ctm) {
    const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse())
    return {
      x: Math.round(clamp(pt.x, 0, VIEWBOX_WIDTH) * 10) / 10,
      y: Math.round(clamp(pt.y, 0, VIEWBOX_HEIGHT) * 10) / 10,
    }
  }
  const rect = svg.getBoundingClientRect()
  const x = ((clientX - rect.left) / Math.max(1, rect.width)) * VIEWBOX_WIDTH
  const y = ((clientY - rect.top) / Math.max(1, rect.height)) * VIEWBOX_HEIGHT
  return {
    x: Math.round(clamp(x, 0, VIEWBOX_WIDTH) * 10) / 10,
    y: Math.round(clamp(y, 0, VIEWBOX_HEIGHT) * 10) / 10,
  }
}

function pointToSegmentDistSq(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) {
    const ex = p.x - a.x
    const ey = p.y - a.y
    return ex * ex + ey * ey
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq))
  const projX = a.x + t * dx
  const projY = a.y + t * dy
  const ex = p.x - projX
  const ey = p.y - projY
  return ex * ex + ey * ey
}

function strokeHitTest(stroke: Stroke, pt: Point, eraserPadding = 12): boolean {
  const threshold = Math.max(14, stroke.size / 2 + eraserPadding)
  const thresholdSq = threshold * threshold
  const pts = stroke.points
  if (pts.length === 1) {
    const p0 = pts[0]!
    const dx = pt.x - p0.x
    const dy = pt.y - p0.y
    return dx * dx + dy * dy <= thresholdSq
  }
  for (let i = 0; i < pts.length - 1; i++) {
    if (pointToSegmentDistSq(pt, pts[i]!, pts[i + 1]!) <= thresholdSq) {
      return true
    }
  }
  return false
}

function escapeXmlAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function buildExportSvg(strokes: readonly Stroke[]): string {
  const paths = strokes
    .map((s) => {
      const d = buildSmoothPath(s.points)
      return `  <path d="${d}" fill="none" stroke="${escapeXmlAttr(s.color)}" stroke-width="${s.size}" stroke-linecap="round" stroke-linejoin="round" />`
    })
    .join('\n')

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}" width="${VIEWBOX_WIDTH}" height="${VIEWBOX_HEIGHT}">`,
    `  <rect width="100%" height="100%" fill="${BOARD_SURFACE_COLOR}" />`,
    `  <rect x="0" y="0" width="${VIEWBOX_WIDTH}" height="${BOARD_BEVEL_HEIGHT}" fill="${BOARD_BEVEL_COLOR}" />`,
    paths,
    `</svg>`,
  ].join('\n')
}

function playTapSound() {
  try {
    SOUNDS.ui.keyup.play()
  } catch {
    // Audio may be unavailable in headless/muted contexts
  }
}

/**
 * Projects live & persisted graffiti strokes onto the exact cream wall board
 * area of `building_1.png` (`823×575`, inner board `x=247..793`, `y=269..526`).
 */
export function DrawboardWallOverlay() {
  onMount(() => {
    ensureStrokesHydrated()
  })

  return (
    <div
      aria-hidden="true"
      class="pointer-events-none absolute z-1 overflow-hidden"
      style={{
        left: '30.01%',
        top: '46.78%',
        width: '66.46%',
        height: '44.87%',
        'border-radius': '3% / 6.2%',
      }}
    >
      <svg viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`} preserveAspectRatio="none" class="block size-full">
        <For each={sharedStrokes()}>
          {(stroke) => (
            <path
              d={buildSmoothPath(stroke.points)}
              fill="none"
              stroke={stroke.color}
              stroke-width={stroke.size}
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          )}
        </For>
        <Show when={sharedActiveStroke()}>
          {(stroke) => (
            <path
              d={buildSmoothPath(stroke().points)}
              fill="none"
              stroke={stroke().color}
              stroke-width={stroke().size}
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          )}
        </Show>
      </svg>
    </div>
  )
}

export function DrawboardDialog(props: DrawboardDialogProps = {}) {
  const { interaction } = useGlobalState()

  const isOpen = createMemo(() => props.open ?? true)

  const [undoStack, setUndoStack] = createSignal<Stroke[][]>([])
  const [redoStack, setRedoStack] = createSignal<Stroke[][]>([])

  const [color, setColor] = createSignal<string>(PALETTE[0]!.hex)
  const [brushSize, setBrushSize] = createSignal<number>(BRUSH_SIZES[1]!.size)
  const [tool, setTool] = createSignal<ToolMode>('draw')
  const [downloaded, setDownloaded] = createSignal(false)
  const [announcement, setAnnouncement] = createSignal('')

  let svgRef: SVGSVGElement | undefined
  let cursorRef: HTMLDivElement | undefined
  let activePointerId: number | null = null
  let eraseSnapshot: Stroke[] | null = null
  let erasedAnyInGesture = false
  let downloadTimer: ReturnType<typeof setTimeout> | undefined
  let finished = false

  const isControlled = () => props.open !== undefined || props.onOpenChange !== undefined || props.onClose !== undefined

  const closeDialog = () => {
    finished = true
    if (props.onOpenChange) {
      props.onOpenChange(false)
    }
    if (props.onClose) {
      props.onClose()
    }
    if (!isControlled() && interaction.isActive()) {
      interaction.finish('cancel')
    }
  }

  onCleanup(() => {
    if (downloadTimer) clearTimeout(downloadTimer)
    setSharedActiveStroke(null)
    if (!finished && !isControlled() && interaction.isActive()) {
      interaction.finish('cancel')
    }
  })

  const canUndo = createMemo(() => undoStack().length > 0)
  const canRedo = createMemo(() => redoStack().length > 0)
  const hasStrokes = createMemo(() => sharedStrokes().length > 0)

  const pushUndo = (snapshot: Stroke[]) => {
    setUndoStack((prev) => {
      const next = [...prev, snapshot]
      return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next
    })
    setRedoStack([])
  }

  const undo = () => {
    const stack = undoStack()
    if (stack.length === 0) return
    const previous = stack[stack.length - 1]!
    batch(() => {
      setRedoStack((r) => [...r, sharedStrokes()])
      setUndoStack(stack.slice(0, -1))
      commitStrokes(previous)
      setAnnouncement('Undid last change')
    })
    playTapSound()
  }

  const redo = () => {
    const stack = redoStack()
    if (stack.length === 0) return
    const next = stack[stack.length - 1]!
    batch(() => {
      setUndoStack((u) => [...u, sharedStrokes()])
      setRedoStack(stack.slice(0, -1))
      commitStrokes(next)
      setAnnouncement('Redid change')
    })
    playTapSound()
  }

  const clearBoard = () => {
    const current = sharedStrokes()
    if (current.length === 0) return
    batch(() => {
      pushUndo(current)
      commitStrokes([])
      setSharedActiveStroke(null)
      setAnnouncement('Cleared board')
    })
    playTapSound()
  }

  const downloadSvg = () => {
    const svgString = buildExportSvg(sharedStrokes())
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'prehog-graffiti-wall.svg'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)

    setDownloaded(true)
    setAnnouncement('Downloaded SVG')
    playTapSound()
    if (downloadTimer) clearTimeout(downloadTimer)
    downloadTimer = setTimeout(() => setDownloaded(false), 1600)
  }

  // Hydrate persisted strokes on mount + bind keyboard shortcuts (Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z, Ctrl+Y)
  onMount(() => {
    ensureStrokesHydrated()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen()) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return
      }

      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        e.stopPropagation()
        if (e.shiftKey) {
          redo()
        } else {
          undo()
        }
        return
      }
      if (e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        e.stopPropagation()
        redo()
      }
    }

    window.addEventListener('keydown', handleKeyDown, { capture: true })
    onCleanup(() => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true })
    })
  })

  const updateCursorReticle = (e: PointerEvent) => {
    if (!cursorRef) return
    const host = (cursorRef.offsetParent as HTMLElement | null) ?? svgRef?.parentElement
    if (!host) return
    const rect = host.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const x = ((e.clientX - rect.left) / rect.width) * host.clientWidth
    const y = ((e.clientY - rect.top) / rect.height) * host.clientHeight
    cursorRef.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
    cursorRef.style.opacity = '1'
  }

  const hideCursorReticle = () => {
    if (!cursorRef) return
    cursorRef.style.opacity = '0'
  }

  const eraseAtPoint = (pt: Point) => {
    const current = sharedStrokes()
    const remaining = current.filter((s) => !strokeHitTest(s, pt))
    if (remaining.length !== current.length) {
      erasedAnyInGesture = true
      commitStrokes(remaining)
    }
  }

  const handlePointerDown = (e: PointerEvent) => {
    if (!svgRef || e.button !== 0 || activePointerId !== null) return
    e.preventDefault()
    activePointerId = e.pointerId
    svgRef.setPointerCapture(e.pointerId)

    const pt = getSvgPoint(svgRef, e.clientX, e.clientY)
    updateCursorReticle(e)

    if (tool() === 'erase') {
      eraseSnapshot = sharedStrokes()
      erasedAnyInGesture = false
      eraseAtPoint(pt)
      return
    }

    setSharedActiveStroke({
      id: createStrokeId(),
      color: color(),
      size: brushSize(),
      points: [pt],
    })
  }

  const handlePointerMove = (e: PointerEvent) => {
    if (!svgRef) return
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
      updateCursorReticle(e)
    }
    if (activePointerId !== e.pointerId) return
    e.preventDefault()

    const pt = getSvgPoint(svgRef, e.clientX, e.clientY)

    if (tool() === 'erase') {
      eraseAtPoint(pt)
      return
    }

    setSharedActiveStroke((prev) => {
      if (!prev) return null
      const last = prev.points[prev.points.length - 1]
      if (last) {
        const dx = pt.x - last.x
        const dy = pt.y - last.y
        if (dx * dx + dy * dy < MIN_POINT_DISTANCE * MIN_POINT_DISTANCE) {
          return prev
        }
      }
      return {
        ...prev,
        points: [...prev.points, pt],
      }
    })
  }

  const finishPointerGesture = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return
    if (svgRef?.hasPointerCapture(e.pointerId)) {
      svgRef.releasePointerCapture(e.pointerId)
    }
    activePointerId = null

    if (tool() === 'erase') {
      if (erasedAnyInGesture && eraseSnapshot) {
        pushUndo(eraseSnapshot)
        setAnnouncement('Erased stroke')
      }
      eraseSnapshot = null
      erasedAnyInGesture = false
      return
    }

    const finishedStroke = sharedActiveStroke()
    if (finishedStroke && finishedStroke.points.length > 0) {
      batch(() => {
        pushUndo(sharedStrokes())
        commitStrokes((prev) => [...prev, finishedStroke])
        setSharedActiveStroke(null)
      })
    } else {
      setSharedActiveStroke(null)
    }
  }

  const selectColor = (hex: string) => {
    batch(() => {
      setColor(hex)
      setTool('draw')
    })
  }

  const selectBrushSize = (size: number) => {
    batch(() => {
      setBrushSize(size)
      setTool('draw')
    })
  }

  return (
    <Show when={isOpen()}>
      <div class="@container relative flex size-full min-h-0 flex-col gap-3 font-display select-none">
        {/* Polite live region for assistive feedback */}
        <div class="sr-only" aria-live="polite" aria-atomic="true">
          {announcement()}
        </div>

        {/* Top Header */}
        <header class="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b-2 border-ph-pure-black/15 pb-2.5">
          <div class="flex flex-wrap items-center gap-2.5">
            <DialogTitle class="font-display text-2xl leading-none font-extrabold tracking-tight text-ph-pure-black">
              Graffiti Wall
            </DialogTitle>

            {/* Honest Local-Only Info Pill + Tooltip */}
            <Tooltip>
              <TooltipTrigger
                render="button"
                type="button"
                aria-label="Local-only wall info"
                class="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-base border-2 border-ph-pure-black/35 bg-ph-light-beige px-2.5 py-0.5 text-xs font-bold text-ph-pure-black transition-[transform,background-color,border-color] duration-150 ease-out hover:border-ph-pure-black hover:bg-ph-mustard-yellow/45 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:scale-[0.97]"
              >
                <InfoIcon aria-hidden="true" class="size-3.5 shrink-0 text-ph-dark-cornflower-blue" />
                <span>Local only</span>
              </TooltipTrigger>
              <TooltipPortal>
                <TooltipPositioner side="bottom" align="start" sideOffset={8}>
                  <TooltipPopup class="max-w-xs text-left font-display text-xs leading-snug font-bold shadow-xs">
                    <TooltipArrow />
                    <p>Local-only wall — your art stays in your browser to keep things PG without moderation headaches.</p>
                  </TooltipPopup>
                </TooltipPositioner>
              </TooltipPortal>
            </Tooltip>
          </div>

          {/* Right Header Actions: Undo, Redo, Clear, Download, Close */}
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo()}
              aria-label="Undo (Command+Z)"
              title="Undo (⌘Z)"
              class={cn(
                'inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-base border-2 border-ph-pure-black bg-notebook-bg px-2.5 text-xs font-extrabold text-ph-pure-black shadow-2xs transition-[transform,background-color,opacity] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:scale-[0.97]',
                canUndo() ? 'hover:bg-ph-light-beige' : 'cursor-not-allowed opacity-40 shadow-none',
              )}
            >
              <Undo2Icon aria-hidden="true" class="size-3.5" />
              <span class="hidden @xl:inline">Undo</span>
            </button>

            <button
              type="button"
              onClick={redo}
              disabled={!canRedo()}
              aria-label="Redo (Command+Shift+Z)"
              title="Redo (⌘⇧Z)"
              class={cn(
                'inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-base border-2 border-ph-pure-black bg-notebook-bg px-2.5 text-xs font-extrabold text-ph-pure-black shadow-2xs transition-[transform,background-color,opacity] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:scale-[0.97]',
                canRedo() ? 'hover:bg-ph-light-beige' : 'cursor-not-allowed opacity-40 shadow-none',
              )}
            >
              <Redo2Icon aria-hidden="true" class="size-3.5" />
              <span class="hidden @xl:inline">Redo</span>
            </button>

            <button
              type="button"
              onClick={clearBoard}
              disabled={!hasStrokes()}
              aria-label="Clear board"
              title="Clear board"
              class={cn(
                'inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-base border-2 border-ph-pure-black bg-notebook-bg px-2.5 text-xs font-extrabold text-ph-warm-red shadow-2xs transition-[transform,background-color,opacity] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:scale-[0.97]',
                hasStrokes() ? 'hover:bg-ph-warm-red/12' : 'cursor-not-allowed opacity-40 shadow-none',
              )}
            >
              <Trash2Icon aria-hidden="true" class="size-3.5" />
              <span class="hidden @lg:inline">Clear</span>
            </button>

            <button
              type="button"
              onClick={downloadSvg}
              aria-label="Download SVG"
              title="Download SVG"
              class="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-base border-2 border-ph-pure-black bg-ph-mustard-yellow px-3 text-xs font-extrabold text-ph-pure-black shadow-2xs transition-[transform,background-color] duration-150 ease-out hover:bg-ph-mustard-yellow/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:scale-[0.97]"
            >
              <Show when={downloaded()} fallback={<DownloadIcon aria-hidden="true" class="size-3.5" />}>
                <CheckIcon aria-hidden="true" class="size-3.5" />
              </Show>
              <span>{downloaded() ? 'Saved SVG' : 'Export SVG'}</span>
            </button>

            <span aria-hidden="true" class="mx-0.5 h-5 w-0.5 bg-ph-pure-black/15" />

            <KeycapButton.Keycap
              size="sm"
              hotkey="Escape"
              label="Esc"
              disabled={!isOpen()}
              class="h-9 gap-1.5 px-3 text-xs"
              onPress={closeDialog}
            >
              <span class="text-xs font-extrabold text-muted-foreground">Close</span>
            </KeycapButton.Keycap>
          </div>
        </header>

        {/* Building Wall Zoom-In Stage (faithful 1:1 to building_1.png terracotta facade + cream board) */}
        <div class="flex min-h-0 flex-1 flex-col gap-3">
          <div
            class="relative flex min-h-56 flex-1 flex-col overflow-hidden rounded-lg border-[3px] border-black p-4 shadow-sm @lg:p-6"
            style={{ 'background-color': WALL_TERRACOTTA_COLOR }}
          >
            {/* Subtle architectural wall trim & ledge bands echoing building_1.png */}
            <div
              aria-hidden="true"
              class="pointer-events-none absolute inset-x-0 top-0 h-3 border-b-2 border-black/85"
              style={{ 'background-color': DOOR_ACCENT_BROWN }}
            />
            <div
              aria-hidden="true"
              class="pointer-events-none absolute inset-x-0 top-3 h-1 bg-white/12"
            />
            <div
              aria-hidden="true"
              class="pointer-events-none absolute inset-x-0 bottom-0 h-2.5 border-t-2 border-black/65"
              style={{ 'background-color': 'rgba(93, 40, 29, 0.42)' }}
            />

            {/* Size-aware container so the 547/258 board maximizes without overflow or aspect distortion */}
            <div
              class="relative flex min-h-0 flex-1 items-center justify-center pt-1"
              style={{ 'container-type': 'size' }}
            >
              {/* Exact building_1.png Rounded Cream Wall Board (547:258 -> 1094x516) */}
              <div
                class="relative aspect-[547/258] max-h-full max-w-full overflow-hidden border-[4px] border-black"
                style={{
                  width: 'min(100cqw, calc(100cqh * 547 / 258))',
                  'background-color': BOARD_SURFACE_COLOR,
                  'border-radius': '3% / 6.2%',
                  'box-shadow': '0 6px 0 rgba(93, 40, 29, 0.42)',
                }}
              >
                {/* Empty-state invitation */}
                <Show when={sharedStrokes().length === 0 && !sharedActiveStroke()}>
                  <div class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4 text-center">
                    <div class="rounded-base border-2 border-dashed border-black/30 bg-[#fbe1ca]/85 px-4 py-2.5">
                      <p class="text-sm font-extrabold text-ph-pure-black/80">Drag anywhere to spray your tag</p>
                      <p class="mt-0.5 text-xs font-bold text-ph-pure-black/60">
                        Shows live on the building wall. Press ⌘Z to undo or export SVG anytime.
                      </p>
                    </div>
                  </div>
                </Show>

                {/* Interactive SVG Canvas (exact 1094x516 viewBox matching DrawboardWallOverlay) */}
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
                  preserveAspectRatio="xMidYMid meet"
                  role="img"
                  aria-label="Interactive building wall graffiti board"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishPointerGesture}
                  onPointerCancel={finishPointerGesture}
                  onPointerLeave={hideCursorReticle}
                  class={cn('block size-full touch-none', tool() === 'erase' ? 'cursor-cell' : 'cursor-crosshair')}
                >
                  {/* Cream wall board surface + exact 4.3% top inner bevel shadow strip */}
                  <rect x="0" y="0" width={VIEWBOX_WIDTH} height={VIEWBOX_HEIGHT} fill={BOARD_SURFACE_COLOR} />
                  <rect x="0" y="0" width={VIEWBOX_WIDTH} height={BOARD_BEVEL_HEIGHT} fill={BOARD_BEVEL_COLOR} />

                  {/* Committed Strokes */}
                  <For each={sharedStrokes()}>
                    {(stroke) => (
                      <path
                        d={buildSmoothPath(stroke.points)}
                        fill="none"
                        stroke={stroke.color}
                        stroke-width={stroke.size}
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    )}
                  </For>

                  {/* In-progress Stroke */}
                  <Show when={sharedActiveStroke()}>
                    {(stroke) => (
                      <path
                        d={buildSmoothPath(stroke().points)}
                        fill="none"
                        stroke={stroke().color}
                        stroke-width={stroke().size}
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    )}
                  </Show>
                </svg>

                {/* Lightweight GPU-accelerated cursor reticle (zero reactive churn) */}
                <div
                  ref={cursorRef}
                  aria-hidden="true"
                  class={cn(
                    'pointer-events-none absolute top-0 left-0 z-20 rounded-full opacity-0 transition-opacity duration-100',
                    tool() === 'erase'
                      ? 'size-7 border-2 border-dashed border-ph-warm-red bg-ph-warm-red/10'
                      : 'border-2 border-ph-pure-black/80 shadow-2xs',
                  )}
                  style={
                    tool() === 'draw'
                      ? {
                          width: `${Math.max(8, Math.min(34, brushSize()))}px`,
                          height: `${Math.max(8, Math.min(34, brushSize()))}px`,
                          'background-color': color(),
                        }
                      : undefined
                  }
                />
              </div>
            </div>
          </div>

          {/* Chunky Street-Art Bottom Tool Tray */}
          <footer
            data-surface="notebook"
            aria-label="Spray paint tools"
            class="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-ph-pure-black bg-notebook-bg px-3.5 py-2.5 shadow-sm"
          >
            {/* Spray-Can Color Caps */}
            <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Spray colors">
              <For each={PALETTE}>
                {(swatch) => {
                  const active = () => tool() === 'draw' && color() === swatch.hex
                  return (
                    <button
                      type="button"
                      aria-label={swatch.label}
                      aria-pressed={active()}
                      title={swatch.label}
                      onClick={() => selectColor(swatch.hex)}
                      class={cn(
                        'relative flex size-10 cursor-pointer items-center justify-center rounded-full border-2 border-ph-pure-black transition-[transform,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:scale-[0.94]',
                        active()
                          ? '-translate-y-1 scale-110 shadow-xs ring-2 ring-ph-mustard-yellow ring-offset-1'
                          : 'shadow-2xs hover:-translate-y-0.5',
                      )}
                      style={{ 'background-color': swatch.hex }}
                    >
                      {/* Spray-can nozzle dot */}
                      <span
                        aria-hidden="true"
                        class={cn(
                          'flex size-3.5 items-center justify-center rounded-full border',
                          swatch.isLight
                            ? 'border-ph-pure-black/40 bg-ph-pure-white'
                            : 'border-ph-pure-white/45 bg-ph-pure-white/90',
                        )}
                      >
                        <span class="size-1.5 rounded-full bg-ph-pure-black" />
                      </span>
                    </button>
                  )
                }}
              </For>
            </div>

            <span aria-hidden="true" class="hidden h-7 w-0.5 bg-ph-pure-black/15 @xl:block" />

            {/* Brush Sizes + Eraser Toggle */}
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex items-center gap-1.5" role="group" aria-label="Brush size">
                <For each={BRUSH_SIZES}>
                  {(b) => {
                    const active = () => tool() === 'draw' && brushSize() === b.size
                    return (
                      <button
                        type="button"
                        aria-label={`${b.label} brush`}
                        aria-pressed={active()}
                        title={b.label}
                        onClick={() => selectBrushSize(b.size)}
                        class={cn(
                          'inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center gap-1.5 rounded-base border-2 px-2.5 text-xs font-extrabold transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:scale-[0.96]',
                          active()
                            ? 'border-ph-pure-black bg-ph-mustard-yellow text-ph-pure-black shadow-2xs'
                            : 'border-ph-pure-black/30 bg-ph-light-beige/55 text-ph-pure-black hover:border-ph-pure-black',
                        )}
                      >
                        <span
                          aria-hidden="true"
                          class="inline-block shrink-0 rounded-full bg-ph-pure-black"
                          style={{ width: `${b.dotPx}px`, height: `${b.dotPx}px` }}
                        />
                        <span class="hidden @2xl:inline">{b.label}</span>
                      </button>
                    )
                  }}
                </For>
              </div>

              <span aria-hidden="true" class="h-6 w-0.5 bg-ph-pure-black/15" />

              {/* Brush / Eraser Quick Toggle */}
              <button
                type="button"
                aria-pressed={tool() === 'erase'}
                onClick={() => setTool((t) => (t === 'erase' ? 'draw' : 'erase'))}
                class={cn(
                  'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-base border-2 px-3 text-xs font-extrabold transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden active:translate-y-0.5 active:scale-[0.96]',
                  tool() === 'erase'
                    ? 'border-ph-pure-black bg-ph-warm-pink text-ph-pure-black shadow-2xs'
                    : 'border-ph-pure-black/30 bg-ph-light-beige/55 text-ph-pure-black hover:border-ph-pure-black',
                )}
              >
                <Show when={tool() === 'erase'} fallback={<EraserIcon aria-hidden="true" class="size-3.5" />}>
                  <PaintbrushIcon aria-hidden="true" class="size-3.5" />
                </Show>
                <span>{tool() === 'erase' ? 'Erasing' : 'Eraser'}</span>
              </button>
            </div>
          </footer>
        </div>
      </div>
    </Show>
  )
}
