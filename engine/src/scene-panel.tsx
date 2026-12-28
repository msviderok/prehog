import { Show } from "solid-js";
import { Library } from "./asset-browser";
import type { EditorCamera } from "./camera";
import { ImagePacks } from "./components/ImagePacks";
import { Section } from "./components/ui/Section";
import type { Part } from "./components/ui/Tabs";
import type { LayoutEditor } from "./layout-editor";
import { WorldSettings } from "./layout-inspector";
import { Scenery } from "./scenery";

/** The scene from the ground up: its floor, what stands in it, and what can be put into it. */
export function scenePart(
  editor: LayoutEditor,
  camera: EditorCamera,
  open: () => void,
  active: () => boolean,
): Part {
  const world = editor.setting<boolean>("scene-world", false);
  const scenery = editor.setting<boolean>("scene-scenery", true);
  const packs = editor.setting<boolean>("assets-packs", false);
  return {
    id: "scene",
    name: "Scene",
    body: () => (
      <div class="sections">
        <Section name="Floor and perspective" state={world} fit>
          <WorldSettings editor={editor} />
        </Section>
        <Section name="Scenery" count={editor.elements().length} state={scenery}>
          <Scenery editor={editor} camera={camera} open={open} />
        </Section>
        <Library editor={editor} />
        <Show when={editor.itch()}>
          <Section name="itch.io" count={editor.itchLibrary().packs().length} state={packs}>
            <ImagePacks editor={editor} active={active() && packs[0]()} />
          </Section>
        </Show>
      </div>
    ),
  };
}
