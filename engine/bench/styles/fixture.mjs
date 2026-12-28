export function fixture({ playground, width }) {
  localStorage.clear();
  localStorage.setItem(
    "prehog.engine.rail.right.v1",
    JSON.stringify({ open: true, width, last: width }),
  );
  window.prehogClock = {
    request: requestAnimationFrame.bind(window),
    cancel: cancelAnimationFrame.bind(window),
    now: performance.now.bind(performance),
  };
  const noop = () => {},
    empty = () => [],
    frame = () => new DOMRect(0, 0, 960, 720);
  const svg =
    "data:image/svg+xml," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="teal"/></svg>',
    );
  const layout = {
    scene: "main",
    floor: { left: 0, right: 100, top: 40, bottom: 95 },
    spawn: { x: 40, y: 60 },
    elements: Array.from({ length: 30 }, (_, i) => ({
      kind: "asset",
      name: "Box " + (i + 1),
      asset: "Box",
      id: "box" + i,
      routeId: "main",
      plane: "floor",
      scale: 1,
      x: 30 + i,
      y: 65,
    })),
  };
  window.setup = async () => {
    const { mount } = await import("/engine/assets/editor.js?mount=" + performance.now());
    const { tool } = await import("/engine/assets/slots.js");
    let dispose;
    const engine = {
      backend: {
        dev: true,
        uploads: async () => [],
        live: async (key) =>
          key === "perspective"
            ? { near: { scale: 1 }, far: { scale: 0.5 } }
            : { ...layout, scene: key },
        save: async () => 1,
      },
      host: {
        scene: () => "main",
        onScene: () => noop,
        dimensions: () => ({ width: 960, height: 720 }),
        frame,
        preview: noop,
        elementsAt: empty,
        registry: () => ({ encounters: [], behaviours: [] }),
        images: () => [{ routeId: "main", name: "Box", src: svg, width: 40, height: 40 }],
        locked: empty,
        footY: () => 0,
        footprint: () => null,
        previewFootprint: () => null,
      },
      sounds: () => [
        { name: "Click.wav", url: "about:blank", size: 24000, format: "wav", duration: 0.25 },
      ],
      clip: () => document.querySelector("[data-game-frame]").getBoundingClientRect(),
      bounds: () => null,
      players: empty,
      player: () => ({ scene: "main", x: 45, y: 65 }),
      ghost: () => ({ src: "", width: 10, height: 10 }),
      scenes: () => [{ scene: "main", x: 0, y: 0, width: 960, height: 720 }],
      activate: noop,
      view: () => null,
      camera: noop,
      asking: () => null,
      jump: noop,
      freeze: noop,
      keys: noop,
      layout: ({ insets }) => {
        document.querySelector("[data-game-frame]").style.right = insets.right + "px";
      },
      tool: (part) => {
        dispose?.();
        dispose = part ? tool(part) : null;
      },
      show: noop,
      phone: noop,
      exit: noop,
    };
    window.release = mount(document.querySelector("main"), engine, { playground });
  };
  return window.setup();
}
