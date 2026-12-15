import assert from "node:assert/strict";
import test from "node:test";
import { cropAt, fitsCrop, parseTileId, tileGrid, tileId } from "../../engine-bridge/tiles.ts";
import {
  deriveCredit,
  inheritedReview,
  publishingEligible,
  readReview,
  reviewKey,
  sourceLink,
} from "./credits.ts";

const hash = "a".repeat(64);
const pack = {
  id: "123-456",
  title: "Fixture",
  creator: "Default creator",
  source: "https://artist.itch.io/fixture",
};
const asset = {
  name: "local:" + pack.id + ":" + hash,
  image: { file: "rectangular.png", sha256: hash },
  pack,
};
const evidence = {
  revision: "b".repeat(64),
  licenseEvidence: [],
  notices: [{ name: "LICENSE", text: "CC0" }],
  truncated: false,
};
const inherited = {
  creator: "Fixture creator",
  license: "CC0",
  attribution: "Fixture attribution",
  evidence: evidence.revision,
};

test("inherited credits, overrides, incomplete or stale evidence fail closed", () => {
  const records = new Map([[reviewKey(pack.id), JSON.stringify(inherited)]]);
  const effective = (proof = evidence) =>
    deriveCredit(
      asset,
      undefined,
      proof,
      inheritedReview(
        readReview(records.get(reviewKey(pack.id, hash)) ?? null),
        readReview(records.get(reviewKey(pack.id)) ?? null),
      ),
    );
  assert.equal(effective().creator, inherited.creator);
  assert.equal(effective().licenseLink, "https://creativecommons.org/publicdomain/zero/1.0/");
  assert.equal(effective().attribution, inherited.attribution);
  assert.equal(publishingEligible(effective(), evidence), true);

  const key = reviewKey(pack.id, hash);
  const unrelated = reviewKey(pack.id, "c".repeat(64));
  records.set(unrelated, JSON.stringify(inherited));
  records.set(key, JSON.stringify({ ...inherited, creator: "Override", attribution: "" }));
  assert.equal(effective().creator, "Override");
  assert.equal(publishingEligible(effective(), evidence), false);
  records.set(key, JSON.stringify({ ...inherited, license: "Unknown (pending)" }));
  assert.equal(publishingEligible(effective(), evidence), false);
  records.set(key, JSON.stringify({ ...inherited, license: "CC BY-NC 4.0" }));
  assert.equal(publishingEligible(effective(), evidence), false);
  records.set(key, "oops");
  assert.equal(publishingEligible(effective(), evidence), false);
  records.delete(key);
  assert.equal(records.has(unrelated), true);
  assert.equal(publishingEligible(effective(), evidence), true);

  const revised = { ...evidence, revision: "d".repeat(64) };
  assert.equal(effective(revised).license, "");
  assert.equal(publishingEligible(effective(revised), revised), false);
  assert.equal(publishingEligible(effective(), { ...evidence, truncated: true }), false);
  assert.equal(publishingEligible(effective(), { ...evidence, notices: [] }), false);
  assert.equal(
    publishingEligible(deriveCredit(asset, undefined, evidence, undefined), evidence),
    false,
  );
  assert.equal(readReview(null), undefined);
  for (const bad of ["oops", "[]", '{"creator":"A"}']) assert.equal(readReview(bad), null);
  for (const unsafe of [
    "javascript:alert(1)",
    "https://itch.io.evil.test/p",
    "https://artist.itch.io@evil.test/p",
  ])
    assert.equal(sourceLink(unsafe), undefined);
});

test("crop bounds, rectangular sheets, deterministic IDs and provenance", () => {
  assert.deepEqual(tileGrid(83, 49, 16), { columns: 5, rows: 3 });
  const crop = cropAt(99, 99, 16, 83, 49);
  assert.deepEqual(crop, { x: 64, y: 32, size: 16 });
  assert.equal(cropAt(0, 0, 64, 83, 49), undefined);
  assert.equal(fitsCrop(crop, 83, 49), true);
  assert.equal(fitsCrop({ ...crop, x: 80 }, 83, 49), false);
  assert.equal(fitsCrop({ ...crop, x: 1 }, 83, 49), false);
  const id = tileId(pack.id, hash, crop);
  assert.equal(id, tileId(pack.id, hash, { ...crop }));
  assert.notEqual(id, tileId("123-789", hash, crop));
  assert.deepEqual(parseTileId(id), { pack: pack.id, hash, crop });
  for (const invalid of [
    "../" + id,
    id + "/other",
    id + "\n",
    id.replace(":64:", ":65:"),
    id.replace(":64:", ":064:"),
    id.replace(":64:", ":99999999:"),
    id.replace(":16", ":15"),
  ]) {
    assert.equal(parseTileId(invalid), undefined);
  }
  const tile = { ...asset, crop, name: "tile:" + id };
  const material = { name: tile.name, tile: 256, opacity: 90, hue: 120 };
  const credit = deriveCredit(tile, material, evidence, inherited);
  assert.deepEqual(credit.crop, crop);
  assert.equal(credit.pack, pack.title);
  assert.equal(credit.image, asset.image.file);
  assert.equal(credit.source, pack.source);
  assert.deepEqual(credit.edits, { tile: 256, opacity: 90, hue: 120 });
  assert.equal(
    deriveCredit(tile, { ...material, name: "preview" }, evidence, inherited).edits,
    undefined,
  );
});
