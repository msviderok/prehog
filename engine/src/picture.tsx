import type { AssetElement } from "../../engine-bridge/layout-types";
import type { LayoutEditor } from "./layout-editor";

const pct = (n: number) => n + "%";

/** An object of the scene, drawn by the engine in a box with the scene's proportions. */
export function Picture(props: {
  editor: LayoutEditor;
  item: AssetElement;
  onPointerDown?: (event: PointerEvent) => void;
}) {
  const image = () => props.item.upload ?? props.editor.layers.image(props.item);
  const src = () => props.item.upload?.url ?? props.editor.layers.image(props.item)?.src;
  const size = () => {
    const a = props.item;
    const scene = props.editor.host.dimensions();
    return {
      width: pct(((a.width ?? image()?.width ?? 1) * a.scale * 100) / scene.width),
      height: pct(((a.height ?? image()?.height ?? 1) * a.scale * 100) / scene.height),
    };
  };
  return (
    <img
      alt=""
      draggable="false"
      src={src()}
      onPointerDown={(event) => props.onPointerDown?.(event)}
      style={{
        ...size(),
        left: pct(props.item.x),
        top: pct(props.item.y),
        transform: `rotate(${props.item.rotate ?? 0}deg) skewX(${props.item.skew ?? 0}deg) scale(${props.item.flipX ? -1 : 1}, ${props.item.stretchY ?? 1})`,
      }}
    />
  );
}
