import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSequence,
  clipSourceKey,
  defaultRecipe,
  encodeWav,
  recipeDuration,
  slugifyRecipeName,
  validateRecipe,
} from "./sfx-recipe.ts";

const sampleClips = [
  {
    id: "a",
    label: "a.webm",
    source: {
      kind: "itch",
      pack: "1-2",
      file: "a.webm",
      sha256: "a".repeat(64),
    },
    trimStart: 0,
    trimEnd: 0,
    gain: 1,
  },
  {
    id: "b",
    label: "b.webm",
    source: {
      kind: "project",
      name: "stone.webm",
      url: "https://example.com/stone.webm",
    },
    trimStart: 0.05,
    trimEnd: 0.4,
    gain: 0.8,
  },
  {
    id: "c",
    label: "c.webm",
    source: {
      kind: "itch",
      pack: "1-2",
      file: "c.webm",
      sha256: "b".repeat(64),
    },
    trimStart: 0,
    trimEnd: 0,
    gain: 1.1,
  },
  {
    id: "d",
    label: "Running on concrete",
    source: {
      kind: "ggs",
      id: "bsb-0514",
      name: "Running on concrete",
      url: "https://goodgamesounds.com/audio/bsb_0514.wav",
      creator: "Joseph SARDIN",
      license: "CC0-1.0",
    },
    trimStart: 0,
    trimEnd: 0,
    gain: 1,
  },
  {
    id: "e",
    label: "footstep00.ogg",
    source: {
      kind: "kenney",
      pack: "rpg-audio",
      file: "Audio/footstep00.ogg",
      sha256: "c".repeat(64),
      sourceUrl: "https://kenney.nl/assets/rpg-audio",
      creator: "Kenney",
      license: "CC0 1.0",
    },
    trimStart: 0,
    trimEnd: 0,
    gain: 1,
  },
];

test("buildSequence is deterministic for a given seed and avoids immediate repeats", () => {
  const recipe = { ...defaultRecipe("test"), clips: sampleClips, stepCount: 12, pace: 2, seed: 42 };
  const first = buildSequence(recipe);
  const second = buildSequence(recipe);
  assert.deepEqual(first, second);
  assert.equal(first.length, 12);
  for (let i = 1; i < first.length; i++) {
    assert.notEqual(first[i].clipIndex, first[i - 1].clipIndex);
  }
  assert.equal(first[0].time, 0);
  assert.equal(first[2].time, 1);
});

test("different seeds produce different sequences", () => {
  const base = { ...defaultRecipe("test"), clips: sampleClips, stepCount: 8, pace: 2 };
  const a = buildSequence({ ...base, seed: 1 });
  const b = buildSequence({ ...base, seed: 999 });
  assert.notDeepEqual(a, b);
});

test("pitch moves every step by the same semitones, and keeps the jitter and the timing", () => {
  const base = { ...defaultRecipe("test"), clips: sampleClips };
  const plain = buildSequence({ ...base, pitch: undefined });
  const octave = buildSequence({ ...base, pitch: -12 });
  assert.deepEqual(
    octave.map((step) => ({ ...step, rate: step.rate * 2 })),
    plain,
  );
  assert.equal(validateRecipe({ ...base, pitch: 40 }).pitch, 24);
  assert.equal(validateRecipe({ ...base, pitch: undefined }).pitch, 0);
});

test("recipeDuration equals stepCount / pace", () => {
  assert.equal(recipeDuration({ stepCount: 8, pace: 2 }), 4);
  assert.equal(recipeDuration({ stepCount: 12, pace: 1.5 }), 8);
});

test("validateRecipe accepts valid mixed sources and rejects invalid input", () => {
  const valid = validateRecipe({
    ...defaultRecipe("Stone Steps!"),
    clips: sampleClips,
  });
  assert.ok(valid);
  assert.equal(valid.name, "stone-steps");
  assert.equal(valid.clips.length, 5);
  assert.equal(clipSourceKey(valid.clips[3].source), "ggs:bsb-0514");
  assert.equal(clipSourceKey(valid.clips[4].source), `kenney:${"c".repeat(64)}`);
  assert.equal(validateRecipe(null), null);
  assert.equal(validateRecipe({ name: "bad", clips: [{ id: "x" }] }), null);
  assert.equal(slugifyRecipeName("  My Footsteps!!  "), "my-footsteps");
});

test("encodeWav produces a valid 16-bit PCM WAV header and payload size", () => {
  const wav = encodeWav(
    [new Float32Array([0, 0.5, -0.5, 1]), new Float32Array([0, -0.5, 0.5, -1])],
    48000,
  );
  assert.equal(wav.byteLength, 44 + 4 * 2 * 2);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), "RIFF");
  assert.equal(String.fromCharCode(...wav.slice(8, 12)), "WAVE");
  assert.equal(String.fromCharCode(...wav.slice(36, 40)), "data");
});
