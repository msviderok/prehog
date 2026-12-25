import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import { alphaFootprint } from '../engine-bridge/alpha-footprint'

export async function readFootprint(path: string | URL) {
  const png = await readFile(path)
  const { width, height, data } = await new Promise<PNG>((resolve, reject) => {
    new PNG().parse(png, (error, image) => (error ? reject(error) : resolve(image)))
  })
  const rows = Array.from({ length: height }, (_, y) =>
    Uint8Array.from({ length: width }, (_pixel, x) => data[(y * width + x) * 4 + 3]!),
  )
  return {
    width,
    height,
    rect: alphaFootprint(rows, width, height),
    contact: alphaFootprint(rows, width, height, 0.04),
  }
}
