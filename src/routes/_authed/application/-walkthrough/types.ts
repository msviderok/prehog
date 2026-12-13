export type LegacyStopId = 'who' | 'do'
export type StopId = 'values' | 'role' | 'requirements' | 'nice'
export type Speaker = 'hog' | 'me'
export type LineKind = 'say' | 'quote' | 'answer' | 'gap'
export type FitLabel = 'Strong fit' | 'Partial' | 'Gap, with plan'

export interface Line {
  id: string
  speaker?: Speaker // intro/outro lines omit it: they are always 'me'
  kind: LineKind
  lead?: string // only on 'quote'
  text: string
  tag?: string
}

export interface Stop {
  id: StopId
  hog: string
  asset: 'hog_donotcross' | 'hog_drill' | 'hog_truck' | 'hog_noting'
  assetVariant?: 'flipped'
  marker: string
  teaser: string
  sectionId: 'content-section-1' | 'content-section-2' | 'content-section-3' | 'content-section-4' | 'content-section-5'
  sectionTitle: string
  fit: { label: FitLabel; evidence: string }
  lines: Line[]
}

export interface Script {
  intro: {
    id: 'intro'
    speaker: 'me'
    sectionId: 'content-section-0'
    sectionTitle: string
    lines: Line[]
  }
  stops: Stop[]
  outro: {
    id: 'outro'
    lines: Line[]
    cta: {
      contact: { label: string; href: string }
      evidence: { label: string; href: string }
      next: { label: string; goTo: 'main' }
    }
  }
}

/** One press of Next. A 'pair' is a quote plus the 'me' answer/gap lines that follow it. */
export type Step = { pair: true; quote: Line; answers: Line[] } | { pair: false; line: Line }

export type SceneKind = 'intro' | 'stop' | 'outro'
export type Segment = { text: string; todo: boolean }
export type ChipTarget = StopId | 'wrap'
