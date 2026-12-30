import { onCleanup, Show } from 'solid-js'
import { Aim, codeSeed, QrCode, TitleBar, Years } from './parts'
import { phone } from './phone'
import { scan } from './scan'

/** The camera of the phone while it reads the code on a sign. */
export function Camera() {
  // Nobody wants to be on the home screen because they changed their mind about a sign.
  onCleanup(phone.onBack(() => (phone.close(), true)))
  return (
    <>
      <TitleBar title="Scan a code" />
      <div class="camera" data-found={scan.found() ? '' : undefined}>
        <Show when={scan.code()}>
          {(code) => (
            <>
              <div class="seen">
                <QrCode seed={codeSeed(code().stage)} />
                <Years years={code().years} />
              </div>
              <Aim />
              <div class="says" role="status">
                {scan.found() ? code().domain : 'Hold still…'}
              </div>
            </>
          )}
        </Show>
      </div>
    </>
  )
}
