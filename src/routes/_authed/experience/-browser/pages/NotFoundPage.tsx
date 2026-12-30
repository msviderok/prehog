import { useBrowserActions } from '../HogLink'
import { SpeedDial } from './NewTabPage'

export function NotFoundPage(props: { url: string }) {
  const { stageAsset } = useBrowserActions()
  return (
    <div class="hb-center">
      <div>
        <img class="hb-bigimg" src={stageAsset} alt="" style="transform:scaleX(-1)" />
        <h1>No page at this address</h1>
        <p>
          Nothing lives at <b style="font-family:var(--font-mono);font-size:14px">{props.url}</b>. Check the spelling,
          or open one of these:
        </p>
        <SpeedDial />
      </div>
    </div>
  )
}
