import { bundledFloor } from "../../../../../engine-bridge/bundled-floor";
import { useConvexClient } from "convex-solidjs";
import { connectHallPublishing } from "./publishing";
import { assets } from "@/routeAssets.gen";
import { api } from "@/convex/api";
import { SCENE } from "@/lib/constants";
import { useSingleFlightMutation } from "@/lib/useSingleFlightMutation";
import { useNavigate } from "@tanstack/solid-router";
import { createEffect, createUniqueId, on, onCleanup, onMount } from "solid-js";
import { useGlobalState } from "../../-components/GlobalStateContext";
import { createHallEngine, type HallRefs } from "./engine";
import { HUD_COPY } from "./copy";
import "./personal.css";
/* oxlint-disable tailwindcss/no-unknown-classes -- The hall uses its own scoped CSS. */
export function PersonalHall() {
  const refs = {} as HallRefs;
  const client = useConvexClient();
  const noteT = createUniqueId(),
    tvT = createUniqueId();
  const { player, scene, gameState } = useGlobalState();
  const navigate = useNavigate(),
    setScene = useSingleFlightMutation(api.gameState.setScene);
  let engine: ReturnType<typeof createHallEngine>;
  let leaving = false;
  async function exitToMain() {
    if (leaving) return;
    leaving = true;
    engine.pause();
    gameState.initiateSceneChange("main");
    void setScene.mutate({ scene: "main", x: SCENE.personal.playerInitialX }); // same lastKnownX rule as useSceneChange (goTo === 'main')
    const transition = document.startViewTransition({
      types: ["slide-top"],
      update: async () => {
        await navigate({ to: "/main" });
        gameState.update("main");
      },
    });
    try {
      await transition.finished;
    } catch (e) {
      console.error("VT Error", e);
    } finally {
      gameState.sceneChangeSettled();
    }
  }
  let disconnectEditor: (() => void) | undefined;
  onMount(() => {
    player.setLocked(true);
    engine = createHallEngine(refs, { onExit: exitToMain });
    if (!new URL(location.href).searchParams.has("engine")) refs.vp.focus({ preventScroll: true });
    const textures = bundledFloor.map((name) => ({
      name,
      src: assets["/_authed/tour/"][name].src,
    }));
    disconnectEditor = connectHallPublishing(
      client,
      refs.vp,
      refs.world.querySelector<HTMLElement>(".pp-floor")!,
      textures,
      import.meta.env.DEV && player.isAdmin(),
    );
  });
  createEffect(
    on(player.isLocked, (locked) => {
      if (!locked && !leaving) player.setLocked(true);
    }),
  );
  onCleanup(() => {
    disconnectEditor?.();
    engine?.destroy();
    player.setLocked(false);
  });
  return (
    <div
      class="pp-root"
      data-surface="hud"
      ref={(el) => {
        refs.root = el;
        scene.ref = el;
      }}
    >
      <div
        class="pp-viewport"
        ref={(el) => {
          refs.vp = el;
        }}
        aria-label={HUD_COPY.viewportLabel}
        tabindex="0"
      >
        <div
          class="pp-world"
          ref={(el) => {
            refs.world = el;
          }}
        ></div>
        <div
          class="pp-pop"
          ref={(el) => {
            refs.pop = el;
          }}
          data-surface="scenery"
          role="status"
          aria-live="polite"
        >
          <h2>
            <span
              ref={(el) => {
                refs.popT = el;
              }}
            ></span>
            <span
              class="pp-secret"
              ref={(el) => {
                refs.popS = el;
              }}
            ></span>
          </h2>
          <p
            ref={(el) => {
              refs.popD = el;
            }}
          ></p>
          <footer>
            <button
              class="pp-keycap"
              ref={(el) => {
                refs.popK = el;
              }}
              type="button"
            >
              E
            </button>
            <span
              ref={(el) => {
                refs.popC = el;
              }}
            ></span>
          </footer>
        </div>
        <div
          class="pp-toast"
          ref={(el) => {
            refs.toast = el;
          }}
          data-surface="scenery"
          role="status"
          aria-live="polite"
        >
          <b
            ref={(el) => {
              refs.toastT = el;
            }}
          ></b>
          <span
            ref={(el) => {
              refs.toastD = el;
            }}
          ></span>
        </div>
        <div
          class="pp-pad"
          ref={(el) => {
            refs.pad = el;
          }}
          aria-hidden="true"
        >
          <div>
            <button type="button" class="pp-keycap" data-k="left">
              ◀
            </button>
            <button type="button" class="pp-keycap" data-k="right">
              ▶
            </button>
          </div>
          <div>
            <button type="button" class="pp-keycap" data-k="down">
              ▼
            </button>
            <button type="button" class="pp-keycap" data-k="up">
              ▲
            </button>
            <button type="button" class="pp-keycap" data-k="e">
              E
            </button>
          </div>
        </div>
      </div>
      <div class="pp-hud">
        <div class="pp-hints">
          <kbd>←</kbd>
          <kbd>→</kbd> walk <kbd>↑</kbd> climb <kbd>Space</kbd> jump <kbd>↓</kbd>+walk stay on floor{" "}
          <kbd>E</kbd> interact · or click anywhere
        </div>
        <div class="pp-jam-hint">{HUD_COPY.jamHint}</div>
        <span class="pp-sp"></span>
        <div
          class="pp-secrets"
          ref={(el) => {
            refs.secrets = el;
          }}
          title={HUD_COPY.secretsTitle}
        >
          <i></i>
          <span
            ref={(el) => {
              refs.secN = el;
            }}
          >
            0/7
          </span>
        </div>
        <select
          ref={(el) => {
            refs.goto = el;
          }}
          aria-label={HUD_COPY.walkTo}
        ></select>
      </div>
      <dialog
        class="pp-dialog"
        data-surface="paper"
        ref={(el) => {
          refs.note = el;
        }}
        aria-labelledby={noteT}
      >
        <div class="pp-sheet" data-surface="paper">
          <header>
            <div>
              <span
                class="pp-eyebrow"
                ref={(el) => {
                  refs.noteE = el;
                }}
              ></span>
              <h2
                ref={(el) => {
                  refs.noteT = el;
                }}
                id={noteT}
              ></h2>
            </div>
            <button class="pp-keycap" type="button" data-close="" aria-label="Close notebook">
              Esc
            </button>
          </header>
          <div
            class="pp-slots"
            ref={(el) => {
              refs.noteSlots = el;
            }}
          ></div>
        </div>
      </dialog>

      <dialog
        class="pp-dialog"
        data-surface="paper"
        ref={(el) => {
          refs.tvd = el;
        }}
        aria-labelledby={tvT}
      >
        <div class="pp-sheet pp-tvsheet" data-surface="paper">
          <header>
            <div>
              <span class="pp-eyebrow">Band, music &amp; drums</span>
              <h2
                ref={(el) => {
                  refs.tvT = el;
                }}
                id={tvT}
              >
                The tape shelf
              </h2>
            </div>
            <button class="pp-keycap" type="button" data-close="" aria-label="Close tapes">
              Esc
            </button>
          </header>
          <div class="pp-tvwrap">
            <div>
              <div class="pp-tvset">
                <div
                  class="pp-screen"
                  ref={(el) => {
                    refs.screen = el;
                  }}
                >
                  <canvas
                    ref={(el) => {
                      refs.cv = el;
                    }}
                    width="320"
                    height="240"
                    aria-label="Placeholder footage"
                  ></canvas>
                </div>
                <img
                  ref={(el) => {
                    refs.tvimg = el;
                  }}
                  alt="Retro PostHog TV with a VCR slot"
                />
                <div
                  class="pp-slotflash"
                  ref={(el) => {
                    refs.slotflash = el;
                  }}
                ></div>
              </div>
              <div class="pp-tvctl">
                <span>
                  <button
                    class="pp-keycap"
                    ref={(el) => {
                      refs.playB = el;
                    }}
                    type="button"
                    aria-label="Play or pause"
                  >
                    P
                  </button>
                  Play / pause
                </span>
                <span>
                  <button
                    class="pp-keycap"
                    ref={(el) => {
                      refs.ejectB = el;
                    }}
                    type="button"
                    aria-label="Eject"
                  >
                    X
                  </button>
                  Eject
                </span>
                <span>
                  <button
                    class="pp-keycap"
                    ref={(el) => {
                      refs.fsB = el;
                    }}
                    type="button"
                    aria-label="Fullscreen"
                  >
                    F
                  </button>
                  Fullscreen
                </span>
                <span>
                  <button
                    class="pp-keycap"
                    ref={(el) => {
                      refs.muteB = el;
                    }}
                    type="button"
                    aria-label="Sound"
                  >
                    M
                  </button>
                  <span
                    ref={(el) => {
                      refs.muteL = el;
                    }}
                  >
                    Sound on
                  </span>
                </span>
              </div>
            </div>
            <ol
              class="pp-tapes"
              ref={(el) => {
                refs.tapes = el;
              }}
            ></ol>
          </div>
        </div>
      </dialog>
    </div>
  );
}
