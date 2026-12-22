const sheets = new Map<string, Promise<string>>()

async function decode(src: string) {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.src = src
  await image.decode()
  return image
}

function canvasOf(image: HTMLImageElement, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  draw(canvas.getContext('2d')!)
  return canvas
}

function once(key: string, make: () => Promise<HTMLCanvasElement>) {
  let pending = sheets.get(key)
  if (!pending) {
    pending = make().then(
      (canvas) =>
        new Promise<string>((resolve, reject) =>
          canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error(`No picture: ${key}`)))),
        ),
    )
    pending.catch(() => sheets.delete(key))
    sheets.set(key, pending)
  }
  return pending
}

/**
 * The same sprite sheet as a see-through shadow with a crisp one-pixel outline. Drawn once per sheet and then an
 * ordinary picture, so showing it costs no filters.
 */
export const silhouetteSheet = (src: string) =>
  once(`silhouette ${src}`, async () => {
    const image = await decode(src)
    const style = getComputedStyle(document.documentElement)
    const fill = (context: CanvasRenderingContext2D, color: string) => {
      context.globalCompositeOperation = 'source-in'
      context.fillStyle = style.getPropertyValue(color)
      context.fillRect(0, 0, image.naturalWidth, image.naturalHeight)
    }
    const shadow = canvasOf(image, (context) => {
      context.drawImage(image, 0, 0)
      fill(context, '--ph-pure-black')
    })
    return canvasOf(image, (context) => {
      for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) context.drawImage(image, x, y)
      fill(context, '--notebook-bg')
      context.globalCompositeOperation = 'destination-out'
      context.drawImage(image, 0, 0)
      context.globalCompositeOperation = 'source-over'
      context.globalAlpha = 0.38
      context.drawImage(shadow, 0, 0)
    })
  })

/** CSS can't mirror a mask, so props that face the other way get a mirrored picture. */
export const mirrored = (src: string) =>
  once(`mirrored ${src}`, async () => {
    const image = await decode(src)
    return canvasOf(image, (context) => {
      context.scale(-1, 1)
      context.drawImage(image, -image.naturalWidth, 0)
    })
  })
