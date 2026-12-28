import test from "node:test";
import assert from "node:assert/strict";
import {
  compareGoodGameCategories,
  formatGoodGameCategory,
  parseGoodGameSounds,
} from "./goodgamesounds.ts";

test("parseGoodGameSounds resolves wav URLs and skips invalid entries", () => {
  const result = parseGoodGameSounds(
    {
      schema_version: 1,
      base: "./",
      sounds: [
        {
          id: "bsb-0514",
          title: "Running on concrete",
          family: "Footsteps",
          category: "movement",
          kind: "recording",
          tags: ["footstep", "concrete"],
          creator: "Joseph SARDIN",
          source_url: "https://bigsoundbank.com/footsteps-shoe-on-concrete-s0514.html",
          rights: { spdx: "CC0-1.0" },
          wav: "audio/bsb_0514.wav",
          seconds: 10.008,
          bytes: 961932,
        },
        {
          id: "missing-cat",
          title: "Door creak",
          wav: "audio/door.wav",
        },
        {
          id: "insecure",
          title: "Bad URL",
          wav: "http://example.com/bad.wav",
        },
        {
          id: "",
          title: "No ID",
          wav: "audio/x.wav",
        },
      ],
    },
    "https://goodgamesounds.com/catalog.json",
  );

  assert.equal(result.length, 2);
  assert.equal(result[0].url, "https://goodgamesounds.com/audio/bsb_0514.wav");
  assert.equal(result[0].license, "CC0-1.0");
  assert.equal(result[0].bytes, 961932);
  assert.equal(result[0].duration, 10.008);
  assert.ok(result[0].searchText.includes("concrete"));
  assert.ok(result[0].searchText.includes("joseph sardin"));

  assert.equal(result[1].category, "other");
  assert.equal(result[1].family, "General");
  assert.equal(result[1].url, "https://goodgamesounds.com/audio/door.wav");
});

test("formatGoodGameCategory maps known categories and title-cases unknown ones", () => {
  assert.equal(formatGoodGameCategory("ui-feedback"), "UI & Feedback");
  assert.equal(formatGoodGameCategory("impacts-combat"), "Impacts & Combat");
  assert.equal(formatGoodGameCategory("sci-fi-loops"), "Sci Fi Loops");
  assert.ok(compareGoodGameCategories("movement", "other") < 0);
});
