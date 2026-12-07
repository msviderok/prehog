/* global registerPaint */

/**
 * Prehog CSS Paint API (Houdini) Worklet — `paint(prehog-confetti)`
 *
 * Driven by CSS custom properties:
 * - `--confetti-tick`: numeric animation phase (seconds or frame counter)
 * - `--confetti-density`: particle count (clamped 12..180, default 64)
 * - `--confetti-variant`: `disco` | `rave`
 * - `--confetti-seed`: integer seed for deterministic layout
 */

const DISCO_PALETTE = ['#F5B700', '#E65C3B', '#5A8DEE', '#F29F8F', '#F8F2E4', '#86C96E']
const RAVE_PALETTE = ['#00E5FF', '#FFD13B', '#FF2E93', '#7CFF6B', '#FFFFFF', '#A855F7']

function hashUnit(seed) {
  let t = (seed + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function parseNumber(prop, fallback) {
  if (!prop) return fallback
  const raw = String(prop).trim()
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) ? parsed : fallback
}

function parseVariant(prop) {
  if (!prop) return 'disco'
  const raw = String(prop).trim().replace(/^["']|["']$/g, '').toLowerCase()
  return raw === 'rave' ? 'rave' : 'disco'
}

class PrehogConfettiPainter {
  static get inputProperties() {
    return ['--confetti-tick', '--confetti-density', '--confetti-variant', '--confetti-seed']
  }

  paint(ctx, geom, properties) {
    const width = geom.width
    const height = geom.height
    if (width <= 0 || height <= 0) return

    const tick = parseNumber(properties.get('--confetti-tick'), 0)
    const densityRaw = parseNumber(properties.get('--confetti-density'), 64)
    const count = Math.max(12, Math.min(180, Math.round(densityRaw)))
    const variant = parseVariant(properties.get('--confetti-variant'))
    const seedBase = Math.floor(parseNumber(properties.get('--confetti-seed'), 42)) * 997

    const palette = variant === 'rave' ? RAVE_PALETTE : DISCO_PALETTE
    const pad = 28

    for (let i = 0; i < count; i++) {
      const s = seedBase + i * 17
      const r0 = hashUnit(s + 1)
      const r1 = hashUnit(s + 2)
      const r2 = hashUnit(s + 3)
      const r3 = hashUnit(s + 4)
      const r4 = hashUnit(s + 5)
      const r5 = hashUnit(s + 6)

      const color = palette[Math.floor(r0 * palette.length) % palette.length]
      const speed = 34 + r1 * 56
      const swayAmp = variant === 'rave' ? 8 + r2 * 12 : 14 + r2 * 24
      const swayFreq = 0.7 + r3 * 1.4
      const startX = r4 * width
      const startY = r5 * (height + pad * 2) - pad

      const travel = (startY + tick * speed) % (height + pad * 2)
      const y = travel - pad
      const x =
        ((startX + Math.sin(tick * swayFreq + r0 * Math.PI * 2) * swayAmp) % (width + pad * 2) + (width + pad * 2)) %
          (width + pad * 2) -
        pad

      const size = variant === 'rave' ? 5 + Math.floor(r2 * 4) * 2 : 6 + r2 * 8
      const spin = tick * (1.8 + r3 * 3.4) * (i % 2 === 0 ? 1 : -1) + r4 * Math.PI * 2
      const flutter = Math.cos(tick * (2.6 + r1 * 3.2) + r5 * 6.28)

      ctx.save()
      ctx.fillStyle = color

      if (variant === 'rave') {
        // Pixel-snapped arcade confetti squares, 8-bit plus sparkles, and stepped bars
        const px = Math.round(x / 2) * 2
        const py = Math.round(y / 2) * 2
        ctx.translate(px, py)
        const shape = i % 4
        if (shape === 0) {
          // Crisp pixel square with dark outline contrast
          const sPx = Math.max(4, Math.round(size))
          ctx.fillRect(-sPx / 2, -sPx / 2, sPx, sPx)
          ctx.fillStyle = 'rgba(255,255,255,0.45)'
          ctx.fillRect(-sPx / 2, -sPx / 2, Math.max(2, sPx / 3), Math.max(2, sPx / 3))
        } else if (shape === 1) {
          // 8-bit plus sparkle
          const arm = Math.max(4, Math.round(size * 0.75))
          const thick = Math.max(2, Math.round(size * 0.28))
          ctx.fillRect(-arm / 2, -thick / 2, arm, thick)
          ctx.fillRect(-thick / 2, -arm / 2, thick, arm)
        } else if (shape === 2) {
          // Pixel ribbon bar with stepped tilt
          const tiltStep = Math.round((spin * 2) / Math.PI) * (Math.PI / 4)
          ctx.rotate(tiltStep)
          ctx.fillRect(-size * 0.7, -size * 0.25, size * 1.4, size * 0.5)
        } else {
          // Hollow arcade square
          const sPx = Math.max(6, Math.round(size))
          ctx.strokeStyle = color
          ctx.lineWidth = 2
          ctx.strokeRect(-sPx / 2, -sPx / 2, sPx, sPx)
        }
      } else {
        // Retro Disco: tumbling ribbons, diamond glints, and vinyl dots
        ctx.translate(x, y)
        ctx.rotate(spin)
        const shape = i % 3
        if (shape === 0) {
          // Tumbling geometric ribbon with 3D flutter scale
          ctx.scale(1, Math.max(0.22, Math.abs(flutter)))
          ctx.fillRect(-size * 0.75, -size * 0.32, size * 1.5, size * 0.64)
        } else if (shape === 1) {
          // Soft disco dot
          const radius = size * 0.42
          ctx.beginPath()
          ctx.arc(0, 0, radius, 0, Math.PI * 2)
          ctx.fill()
        } else {
          // Mirror-ball diamond glint
          const d = size * 0.62
          ctx.scale(Math.max(0.28, Math.abs(flutter)), 1)
          ctx.beginPath()
          ctx.moveTo(0, -d)
          ctx.lineTo(d * 0.65, 0)
          ctx.lineTo(0, d)
          ctx.lineTo(-d * 0.65, 0)
          ctx.closePath()
          ctx.fill()
        }
      }

      ctx.restore()
    }
  }
}

if (typeof registerPaint === 'function') {
  registerPaint('prehog-confetti', PrehogConfettiPainter)
}
