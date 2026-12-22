import { boot } from '@/lib/boot'

// These are the action sheets used by player.css, including the ghost's shared walk sheet.
const playerSkinUrls = Object.values(
  import.meta.glob<string>('../-assets/skin_*_{idle,walk,jump,wave}.png', {
    eager: true,
    import: 'default',
    query: '?url',
  }),
)

// Keep decoded images alive and share in-flight decodes across game mounts.
const playerSkinImages = new Map<string, Promise<HTMLImageElement | undefined>>()

async function decodeSkinImage(url: string) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

export async function preloadPlayerSkins() {
  if (typeof Image === 'undefined') return

  let ready = 0
  boot.step('outfits', 0, playerSkinUrls.length)
  await Promise.all(
    playerSkinUrls.map((url) => {
      let pending = playerSkinImages.get(url)
      if (!pending) {
        pending = decodeSkinImage(url).catch((error: unknown) => {
          playerSkinImages.delete(url)
          console.warn('Could not decode player skin sheet', url, error)
          return undefined
        })
        playerSkinImages.set(url, pending)
      }
      return pending.then(() => boot.step('outfits', ++ready, playerSkinUrls.length))
    }),
  )
}
