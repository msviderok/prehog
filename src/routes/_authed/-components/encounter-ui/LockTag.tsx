/** A padlock lying on the pavement in the middle of a marker, seen from the same height as the ring around it. */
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
        <path d="M20 40V25Q20 6 36 6T52 25V40" fill="none" stroke-width="19" />
        <path d="M8 40h56v36H8Z" fill="var(--marker-lock-side)" />
      </g>
      <path d="M20 40V25Q20 6 36 6T52 25V40" fill="none" stroke-width="19" />
      <path d="M20 40V25Q20 6 36 6T52 25V40" fill="none" stroke="var(--notebook-bg)" stroke-width="8" />
      <path d="M8 40h56v36H8Z" fill="var(--marker-lock-face)" />
      <path d="M36 54v9" stroke-width="9" />
    </svg>
  )
}
