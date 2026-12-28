/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { Check as CheckIcon, Copy, RotateCcw, Unlock } from "lucide";
import {
  FILM_GRAIN_DEFAULT,
  FILM_GRAIN_MAX,
  SHADOW_DEFAULTS,
  SHADOW_FIELDS,
  TOUCH_PHYSICS_DEFAULTS,
  TOUCH_PHYSICS_FIELDS,
  WORLD_SETTINGS_DEFAULTS,
  type WorldSettings,
} from "../../engine-bridge/world-settings";
import type { EngineHost, WorldPatch } from "./host";
import { Adjustment } from "./components/ui/Adjustment";
import { Button } from "./components/ui/Button";
import { Choices } from "./components/ui/Choices";
import { Check, icon, Select } from "./components/ui/Controls";
import { Section } from "./components/ui/Section";
import { FormRow, Notice, Value } from "./components/ui/Text";
import type { Part } from "./components/ui/Tabs";

const TOUCH_GROUPS = [...new Set(TOUCH_PHYSICS_FIELDS.map((field) => field.group))];
const SAVE_COPY = {
  idle: "Saved to Convex for every player.",
  saving: "Saving…",
  saved: "Saved",
  error: "Save failed — admin only.",
} as const;

type RecordWorld = (before: WorldSettings, after: WorldSettings) => void;

function cloneWorld(w: WorldSettings): WorldSettings {
  return { filmGrain: w.filmGrain, shadow: { ...w.shadow }, touch: { ...w.touch } };
}

function applyPatch(base: WorldSettings, patch: WorldPatch): WorldSettings {
  return {
    filmGrain: patch.filmGrain ?? base.filmGrain,
    shadow: patch.shadow ? { ...base.shadow, ...patch.shadow } : { ...base.shadow },
    touch: patch.touch ? { ...base.touch, ...patch.touch } : { ...base.touch },
  };
}

export function worldPart(
  engine: EngineHost,
  active: () => boolean,
  recordWorld: RecordWorld,
): Part {
  return {
    id: "world",
    name: "World",
    body: () => <WorldTab engine={engine} active={active} recordWorld={recordWorld} />,
  };
}

export function playerPart(engine: EngineHost): Part {
  return {
    id: "player",
    name: "Player",
    body: () => <PlayerTab engine={engine} />,
  };
}

function WorldTab(props: { engine: EngineHost; active: () => boolean; recordWorld: RecordWorld }) {
  const api = props.engine.world;
  const [settings, setSettings] = createSignal(api.settings());
  const [saveState, setSaveState] = createSignal(api.saveState());
  const [readout, setReadout] = createSignal<readonly (readonly [string, string])[]>([]);
  const [copied, setCopied] = createSignal(false);
  const openAtmosphere = createSignal(true);
  const openShadow = createSignal(true);
  const openTouch = createSignal(true);
  const openGroups = Object.fromEntries(TOUCH_GROUPS.map((group) => [group, createSignal(false)]));
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  let gestureBefore: WorldSettings | undefined;

  const stopSub = api.subscribe((next) => {
    setSettings(next.settings);
    setSaveState(next.saveState);
  });
  onCleanup(stopSub);

  function preview(patch: WorldPatch) {
    if (!gestureBefore) gestureBefore = cloneWorld(settings());
    api.update(patch);
  }

  function commit(patch: WorldPatch) {
    const before = gestureBefore ?? cloneWorld(settings());
    const after = applyPatch(settings(), patch);
    gestureBefore = undefined;
    api.update(patch);
    props.recordWorld(before, after);
  }

  function changeNow(patch: WorldPatch) {
    const before = cloneWorld(settings());
    const after = applyPatch(before, patch);
    gestureBefore = undefined;
    api.update(patch);
    props.recordWorld(before, after);
  }

  function resetAll() {
    const before = cloneWorld(settings());
    gestureBefore = undefined;
    api.reset();
    props.recordWorld(before, cloneWorld(WORLD_SETTINGS_DEFAULTS));
  }

  createEffect(
    () => props.active(),
    (on) => {
      api.previewGrain(on);
      if (!on) return;
      let frame = 0;
      const tick = () => {
        setReadout(api.readout());
        frame = requestAnimationFrame(tick);
      };
      tick();
      onCleanup(() => {
        cancelAnimationFrame(frame);
        api.previewGrain(false);
      });
    },
  );

  onCleanup(() => {
    clearTimeout(copyTimer);
    api.previewGrain(false);
  });

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(settings(), null, 2));
      setCopied(true);
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable.
    }
  }

  return (
    <>
      <Section name="Atmosphere" fit state={openAtmosphere}>
        <div class="secin">
          <Adjustment
            label="Tour grain"
            min={0}
            max={FILM_GRAIN_MAX}
            step={1}
            unit="%"
            reset={FILM_GRAIN_DEFAULT}
            value={settings().filmGrain}
            change={(filmGrain) => preview({ filmGrain })}
            commit={(filmGrain) => commit({ filmGrain })}
          />
        </div>
      </Section>

      <Section name="Shadow" count={SHADOW_FIELDS.length} fit state={openShadow}>
        <div class="secin">
          <For each={SHADOW_FIELDS}>
            {(field) => (
              <Adjustment
                label={field.label}
                min={field.min}
                max={field.max}
                step={field.step}
                digits={field.step < 0.1 ? 2 : 1}
                unit={field.unit || undefined}
                reset={SHADOW_DEFAULTS[field.key]}
                value={settings().shadow[field.key]}
                change={(value) => preview({ shadow: { [field.key]: value } })}
                commit={(value) => commit({ shadow: { [field.key]: value } })}
              />
            )}
          </For>
        </div>
      </Section>

      <Section name="Touch controls" fit state={openTouch}>
        <div class="secin">
          <FormRow label="Mode">
            <Choices
              label="Touch controls"
              value={settings().touch.touchUi}
              options={
                [
                  ["auto", "Auto"],
                  ["on", "On"],
                  ["off", "Off"],
                ] as const
              }
              change={(touchUi) => changeNow({ touch: { touchUi } })}
            />
          </FormRow>
          <For each={readout()}>
            {([label, value]) => (
              <FormRow label={label}>
                <Value>{value}</Value>
              </FormRow>
            )}
          </For>
        </div>
      </Section>

      <For each={TOUCH_GROUPS}>
        {(group) => {
          const fields = TOUCH_PHYSICS_FIELDS.filter((field) => field.group === group);
          return (
            <Section name={group} count={fields.length} fit state={openGroups[group]!}>
              <div class="secin">
                <For each={fields}>
                  {(field) => (
                    <Adjustment
                      label={field.label}
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      digits={field.step < 0.1 ? 2 : field.step < 1 ? 1 : 0}
                      unit={field.unit || undefined}
                      reset={TOUCH_PHYSICS_DEFAULTS[field.key]}
                      value={settings().touch[field.key]}
                      change={(value) => preview({ touch: { [field.key]: value } })}
                      commit={(value) => commit({ touch: { [field.key]: value } })}
                    />
                  )}
                </For>
                <Show when={group === "Jump"}>
                  <Check
                    label="Keep speed in air"
                    on={settings().touch.airMomentum}
                    change={(airMomentum) => changeNow({ touch: { airMomentum } })}
                  />
                  <Check
                    label="Steer in air"
                    on={settings().touch.airSteer}
                    change={(airSteer) => changeNow({ touch: { airSteer } })}
                  />
                </Show>
              </div>
            </Section>
          );
        }}
      </For>

      <div class="secin">
        <div class="pair">
          <Button onClick={() => void copyJson()}>
            {icon(copied() ? CheckIcon : Copy)}
            {copied() ? "Copied" : "Copy JSON"}
          </Button>
          <Button onClick={resetAll}>
            {icon(RotateCcw)}
            Reset
          </Button>
        </div>
        <Notice tone={saveState() === "error" ? "error" : "status"}>
          {SAVE_COPY[saveState()]}
        </Notice>
      </div>
    </>
  );
}

function PlayerTab(props: { engine: EngineHost }) {
  const api = props.engine.playerTools;
  const [scene, setScene] = createSignal(api.currentScene());
  const [skin, setSkin] = createSignal(api.skin());
  const [phone, setPhone] = createSignal(api.phone());
  const [canClose, setCanClose] = createSignal(api.canCloseDialog());
  const [teleporting, setTeleporting] = createSignal(false);
  const openGo = createSignal(true);
  const openOutfit = createSignal(true);
  const openFixes = createSignal(true);

  const stopSub = api.subscribe((next) => {
    setScene(next.scene);
    setSkin(next.skin);
    setPhone(next.phone);
    setCanClose(next.canCloseDialog);
  });
  onCleanup(stopSub);

  const sceneLabel = (id: string) => api.scenes.find((item) => item.id === id)?.label ?? id;
  const skinLabel = (id: string) => api.skins.find((item) => String(item.id) === id)?.label ?? id;
  const phoneLabel = (id: string) => api.phones.find((item) => String(item.id) === id)?.label ?? id;

  async function go(target: string) {
    const match = api.scenes.find((item) => item.id === target);
    if (!match || teleporting()) return;
    setTeleporting(true);
    try {
      await api.teleport(match.id);
    } finally {
      setTeleporting(false);
    }
  }

  return (
    <>
      <Section name="Go to" fit state={openGo}>
        <div class="secin">
          <FormRow label="Scene">
            <Select
              label="Go to scene"
              value={scene() ?? ""}
              items={api.scenes.map((item) => item.id)}
              name={sceneLabel}
              change={(next) => void go(next)}
            />
          </FormRow>
        </div>
      </Section>

      <Section name="Outfit" fit state={openOutfit}>
        <div class="secin">
          <FormRow label="Skin">
            <Select
              label="Skin"
              value={String(skin())}
              items={api.skins.map((item) => String(item.id))}
              name={skinLabel}
              change={(next) => api.setSkin(Number(next))}
            />
          </FormRow>
          <FormRow label="Phone">
            <Select
              label="Phone"
              value={String(phone())}
              items={api.phones.map((item) => String(item.id))}
              name={phoneLabel}
              change={(next) => api.setPhone(Number(next))}
            />
          </FormRow>
        </div>
      </Section>

      <Section name="Fixes" fit state={openFixes}>
        <div class="secin">
          <Button onClick={() => api.unlock()}>
            {icon(Unlock)}
            Unlock player
          </Button>
          <Button disabled={!canClose()} onClick={() => api.closeDialog()}>
            Close dialog
          </Button>
          <Button onClick={() => api.showHiddenTips()}>Show hidden tips</Button>
        </div>
      </Section>
    </>
  );
}
