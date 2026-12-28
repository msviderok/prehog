/* oxlint-disable tailwindcss/no-unknown-classes -- The editor uses scoped CSS inside its shadow root. */
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { Check as CheckIcon, Copy, Play, RotateCcw, Square } from "lucide";
import type { EngineHost } from "./host";
import { Adjustment } from "./components/ui/Adjustment";
import { Button } from "./components/ui/Button";
import { Action, Check, icon, Select } from "./components/ui/Controls";
import { Section } from "./components/ui/Section";
import { FormRow, Value } from "./components/ui/Text";
import type { Part } from "./components/ui/Tabs";

const AUDIO_GROUPS = ["All", "Effects", "UI", "Footsteps", "Music", "Calls"] as const;

export function mixPart(engine: EngineHost, active: () => boolean): Part {
  return {
    id: "mix",
    name: "Mix",
    body: () => <MixTab engine={engine} active={active} />,
  };
}

function MixTab(props: { engine: EngineHost; active: () => boolean }) {
  const api = props.engine.audio;
  const [snap, setSnap] = createSignal(api.snapshot());
  const [group, setGroup] = createSignal<(typeof AUDIO_GROUPS)[number]>("Effects");
  const [copied, setCopied] = createSignal(false);
  const [readout, setReadout] = createSignal(api.footstepReadout());
  const openControls = createSignal(true);
  const openSync = createSignal(true);
  const openFootsteps = createSignal(true);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  const stopSub = api.subscribe((next) => setSnap(next));
  onCleanup(stopSub);

  createEffect(
    () => ({ active: props.active(), group: group() }),
    ({ active, group: current }) => {
      if (!active) {
        api.stopCalibration();
        return;
      }
      if (current !== "All" && current !== "Footsteps") return;
      setReadout(api.footstepReadout());
      const id = window.setInterval(() => setReadout(api.footstepReadout()), 80);
      onCleanup(() => window.clearInterval(id));
    },
  );

  onCleanup(() => {
    clearTimeout(copyTimer);
    api.stopCalibration();
  });

  const isFootstepDirty = () => {
    const s = snap().footstep;
    const d = api.footstepDefaults();
    return (
      Math.abs(s.minVolume - d.minVolume) > 0.005 ||
      Math.abs(s.maxVolume - d.maxVolume) > 0.005 ||
      Math.abs(s.maxPan - d.maxPan) > 0.05
    );
  };

  async function copyJson() {
    const entries = snap().entries;
    const changed: Record<string, { volume: number; rate: number }> = {};
    const all: Record<string, { volume: number; rate: number }> = {};
    for (const entry of entries) {
      all[entry.id] = { volume: entry.volume, rate: entry.rate };
      if (
        Math.abs(entry.volume - entry.defaultVolume) > 0.005 ||
        Math.abs(entry.rate - entry.defaultRate) > 0.005
      ) {
        changed[entry.id] = { volume: entry.volume, rate: entry.rate };
      }
    }
    const payload = {
      ...(Object.keys(changed).length > 0 ? changed : all),
      ...(isFootstepDirty() ? { footstepSpatial: snap().footstep } : {}),
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopied(true);
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable.
    }
  }

  return (
    <>
      <Section name="Mixer" fit state={openControls}>
        <div class="secin">
          <Check label="Mute the game" on={snap().muted} change={(muted) => api.setMuted(muted)} />
          <FormRow label="Group">
            <Select
              label="Audio group"
              value={group()}
              items={AUDIO_GROUPS}
              change={(next) => setGroup(next as (typeof AUDIO_GROUPS)[number])}
            />
          </FormRow>
          <div class="pair">
            <Button size="small" onClick={() => void copyJson()}>
              {icon(copied() ? CheckIcon : Copy)}
              {copied() ? "Copied" : "Copy JSON"}
            </Button>
            <Button size="small" onClick={() => api.stopAll()}>
              {icon(Square)}
              Stop all
            </Button>
          </div>
          <Button size="small" onClick={() => api.resetAll()}>
            {icon(RotateCcw)}
            Reset all
          </Button>
        </div>
      </Section>

      <Section
        name="Bluetooth sync"
        fit
        state={openSync}
        actions={
          <div class="acts">
            <Show when={snap().latencyMs > 0}>
              <Action tip="Reset latency" onClick={() => api.resetLatency()}>
                {icon(RotateCcw)}
              </Action>
            </Show>
            <Action
              tip={snap().calibration.running ? "Stop calibrating" : "Calibrate"}
              onClick={() => api.toggleCalibration()}
            >
              {icon(snap().calibration.running ? Square : Play)}
            </Action>
          </div>
        }
      >
        <div class="secin">
          <Adjustment
            label="Latency"
            min={api.latencyMinMs}
            max={api.latencyMaxMs}
            step={5}
            unit="ms"
            reset={0}
            value={snap().latencyMs}
            change={(ms) => api.setLatencyMs(ms)}
            commit={(ms) => api.setLatencyMs(ms)}
          />
          <Show when={snap().calibration.reportedMs}>
            {(ms) => (
              <Button size="small" onClick={() => api.setLatencyMs(ms())}>
                Use browser's {ms()} ms
              </Button>
            )}
          </Show>
        </div>
      </Section>

      <Show when={group() === "All" || group() === "Footsteps"}>
        <Section
          name="Footsteps in the room"
          fit
          state={openFootsteps}
          actions={
            <Show when={isFootstepDirty()}>
              <Action tip="Reset footsteps" onClick={() => api.resetFootstep()}>
                {icon(RotateCcw)}
              </Action>
            </Show>
          }
        >
          <div class="secin">
            <For
              each={
                [
                  ["Least volume", "minVolume", 0.01],
                  ["Most volume", "maxVolume", 0.01],
                  ["Most pan", "maxPan", 0.05],
                ] as const
              }
            >
              {([label, key, step]) => (
                <Adjustment
                  label={label}
                  min={0}
                  max={1}
                  step={step}
                  digits={2}
                  reset={api.footstepDefaults()[key]}
                  value={Number(snap().footstep[key].toFixed(2))}
                  change={(value) => api.updateFootstep({ [key]: value })}
                  commit={(value) => api.updateFootstep({ [key]: value })}
                />
              )}
            </For>
            <FormRow label="Volume">
              <Value>{readout().volume.toFixed(2)}</Value>
            </FormRow>
            <FormRow label="Pan">
              <Value>{readout().pan.toFixed(2)}</Value>
            </FormRow>
            <FormRow label="Depth">
              <Value>{Math.round(readout().depthT * 100)}%</Value>
            </FormRow>
          </div>
        </Section>
      </Show>

      <For each={snap().entries.filter((entry) => group() === "All" || entry.group === group())}>
        {(entry) => {
          const openEntry = createSignal(true);
          const isDirty = () =>
            Math.abs(entry.volume - entry.defaultVolume) > 0.005 ||
            Math.abs(entry.rate - entry.defaultRate) > 0.005;
          return (
            <Section
              name={group() === "All" ? `${entry.label} · ${entry.group}` : entry.label}
              fit
              state={openEntry}
              actions={
                <div class="acts">
                  <Show when={isDirty()}>
                    <Action tip={`Reset ${entry.label}`} onClick={() => api.resetEntry(entry.id)}>
                      {icon(RotateCcw)}
                    </Action>
                  </Show>
                  <Action
                    tip={entry.playing ? `Stop ${entry.label}` : `Play ${entry.label}`}
                    onClick={() => api.toggleEntry(entry.id)}
                  >
                    {icon(entry.playing ? Square : Play)}
                  </Action>
                </div>
              }
            >
              <div class="secin">
                <Adjustment
                  label="Volume"
                  min={0}
                  max={1}
                  step={0.01}
                  digits={2}
                  reset={entry.defaultVolume}
                  value={entry.volume}
                  change={(volume) => api.updateEntry(entry.id, { volume })}
                  commit={(volume) => api.updateEntry(entry.id, { volume })}
                />
                <Adjustment
                  label="Rate"
                  min={0.2}
                  max={4}
                  step={0.05}
                  digits={2}
                  unit="x"
                  reset={entry.defaultRate}
                  value={entry.rate}
                  change={(rate) => api.updateEntry(entry.id, { rate })}
                  commit={(rate) => api.updateEntry(entry.id, { rate })}
                />
              </div>
            </Section>
          );
        }}
      </For>
    </>
  );
}
