import assert from "node:assert/strict";
import test from "node:test";
import {
  decodeHtmlEntities,
  kenneySlugFromUrl,
  parseKenneyAudioListing,
  parseKenneyDownloadId,
  parseKenneyPackTitle,
  validKenneySlug,
} from "./kenney.ts";

test("validKenneySlug and kenneySlugFromUrl reject non-pack paths", () => {
  assert.equal(validKenneySlug("rpg-audio"), true);
  assert.equal(validKenneySlug("voiceover-pack-fighter"), true);
  assert.equal(validKenneySlug("random"), false);
  assert.equal(validKenneySlug("category:Audio"), false);
  assert.equal(validKenneySlug("../etc"), false);

  assert.equal(kenneySlugFromUrl("https://kenney.nl/assets/impact-sounds"), "impact-sounds");
  assert.equal(kenneySlugFromUrl("https://kenney.nl/assets/impact-sounds/"), "impact-sounds");
  assert.equal(kenneySlugFromUrl("https://kenney.nl/assets/category:Audio"), null);
  assert.equal(kenneySlugFromUrl("https://example.com/assets/impact-sounds"), null);
  assert.equal(kenneySlugFromUrl("http://kenney.nl/assets/impact-sounds"), null);
});

test("parseKenneyAudioListing extracts sorted CC0 packs with decoded covers", () => {
  const sample = `
    <div class='asset'>
      <a href='https://kenney.nl/assets/rpg-audio' aria-label='RPG&#x20;Audio'>
        <div class='cover'>
          <img src="https&#x3A;&#x2F;&#x2F;kenney.nl&#x2F;media&#x2F;pages&#x2F;assets&#x2F;rpg-audio&#x2F;cover.webp" alt="">
        </div>
      </a>
      <h2><a href='https://kenney.nl/assets/rpg-audio'>RPG Audio</a></h2>
    </div>
    <div class='asset'>
      <a href='https://kenney.nl/assets/impact-sounds'>
        <img src="https://kenney.nl/media/impact.webp" alt="">
      </a>
      <h2><a href='https://kenney.nl/assets/impact-sounds'>Impact &amp; Foley</a></h2>
    </div>
    <div class='asset'>
      <a href='https://kenney.nl/assets/random'></a>
      <h2><a href='https://kenney.nl/assets/random'>Random</a></h2>
    </div>
    <div class='asset'>
      <a href='https://kenney.nl/assets/rpg-audio'></a>
      <h2><a href='https://kenney.nl/assets/rpg-audio'>RPG Audio</a></h2>
    </div>
  `;
  const packs = parseKenneyAudioListing(sample);
  assert.equal(packs.length, 2);
  assert.equal(packs[0].id, "impact-sounds");
  assert.equal(packs[0].title, "Impact & Foley");
  assert.equal(packs[0].cover, "https://kenney.nl/media/impact.webp");
  assert.equal(packs[0].license, "CC0 1.0");
  assert.equal(packs[1].id, "rpg-audio");
  assert.equal(packs[1].cover, "https://kenney.nl/media/pages/assets/rpg-audio/cover.webp");
});

test("parseKenneyDownloadId and parseKenneyPackTitle read pack metadata", () => {
  const html = `
    <h1>Sci&#x20;Fi&#x20;Sounds</h1>
    <a id='donate-text' href='#' data-download-id='6173736574732f7270672d617564696f' data-download-url="https://kenney.nl/download-link">Continue</a>
  `;
  assert.equal(parseKenneyDownloadId(html), "6173736574732f7270672d617564696f");
  assert.equal(parseKenneyPackTitle(html, "fallback"), "Sci Fi Sounds");
  assert.equal(decodeHtmlEntities("A &amp; B &#x3A; C"), "A & B : C");
});
