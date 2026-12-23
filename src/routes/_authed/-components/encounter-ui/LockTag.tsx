const SHACKLE = 'M20 40V25Q20 6 36 6T52 25V40'
const BODY = 'M8 40h56v36H8Z'

/** A brass padlock lying on the pavement in the middle of a marker, seen from the same height as the ring around it. */
export function LockTag() {
  return (
    <svg
      data-lock-tag
      class="marker-lock"
      viewBox="0 0 72 84"
      stroke="var(--marker-ink)"
      stroke-width="6"
      stroke-linejoin="round"
      stroke-linecap="round"
    >
      {/* Its thickness: the same shape again, a little closer to us. */}
      <g transform="translate(-3 11)">
        <path d={SHACKLE} fill="none" stroke-width="20" />
        <path d={BODY} fill="var(--marker-lock-side)" />
      </g>
      <path d={SHACKLE} fill="none" stroke-width="20" />
      <path d={SHACKLE} fill="none" stroke="var(--notebook-bg)" stroke-width="9" />
      <path d={BODY} fill="var(--marker-lock-face)" />
      <path d="M16 48.5h40" stroke="var(--marker-lock-shine)" stroke-width="5" />
      <circle cx="36" cy="58" r="3" stroke-width="7" />
      <path d="M36 60v7" stroke-width="6.5" />
      <path
        class="marker-lock-glint"
        d="M57 26Q59 38 70 40Q59 42 57 54Q55 42 44 40Q55 38 57 26Z"
        fill="white"
        stroke-width="3"
      />
    </svg>
  )
}

/** What rises in the light of a locked marker: the key it needs, and two sparks. */
export function LockedMotes() {
  return (
    <svg viewBox="0 0 180 180" stroke="var(--marker-ink)" stroke-linejoin="round">
      <path
        class="marker-mote marker-mote-1"
        d="M85 121.5A11 11 0 1 1 91 121.5V129H98V134H91V138H96.5V143H85ZM88 107.5A3.5 3.5 0 1 0 88 114.5A3.5 3.5 0 1 0 88 107.5Z"
        fill="var(--ph-mustard-yellow)"
        fill-rule="evenodd"
        stroke-width="2.8"
      />
      <path
        class="marker-mote marker-mote-2"
        d="M54 122Q56 132 65 134Q56 136 54 146Q52 136 43 134Q52 132 54 122Z"
        fill="var(--notebook-bg)"
        stroke-width="2.4"
      />
      <path
        class="marker-mote marker-mote-3"
        d="M124 122Q126 130 134 132Q126 134 124 142Q122 134 114 132Q122 130 124 122Z"
        fill="var(--ph-light-cornflower-blue)"
        stroke-width="2.3"
      />
    </svg>
  )
}
