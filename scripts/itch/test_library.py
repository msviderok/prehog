import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from PIL import Image

import library
import probe


class LocalLibraryTests(unittest.TestCase):
    def test_sound_pack_optimizes_and_strips_non_audio(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp) / "files"
            folder.mkdir()
            (folder / "clip.ogg").write_bytes(b"ogg-bytes")
            (folder / "readme.txt").write_text("junk")
            (folder / "cover.png").write_bytes(b"png")
            (folder / "empty").mkdir()
            report = probe.inspect_pack(folder)
            fake_meta = dict(duration=1.25, sampleRate=48000, channels="mono")
            with patch.object(probe, "probe_audio", return_value=fake_meta):
                probe.optimize_sound_pack(folder.resolve(), report)
            self.assertEqual([p.name for p in folder.iterdir()], ["clip.ogg"])
            self.assertEqual(report["images"], [])
            entry = report["sounds"][0]
            self.assertEqual(entry["size"], len(b"ogg-bytes"))
            self.assertEqual(entry["duration"], 1.25)
            self.assertEqual(entry["sampleRate"], 48000)
            self.assertEqual(entry["channels"], "mono")
            self.assertEqual(entry["sha256"], hashlib.sha256(b"ogg-bytes").hexdigest())
            (Path(temp) / "credits.json").write_text(json.dumps(report))
            forwarded = library.sound_pack(Path(temp))["sounds"][0]
            self.assertEqual(forwarded["duration"], 1.25)
            self.assertEqual(forwarded["size"], len(b"ogg-bytes"))

    def test_sound_catalog_keeps_audio_only_packs_separate(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(probe, "ROOT", Path(temp)):
            pack = Path(temp) / "123-456"
            files = pack / "files"
            files.mkdir(parents=True)
            (files / "step.WAV").write_bytes(b"audio")
            (files / "link.wav").symlink_to(__file__)
            report = probe.inspect_pack(files)
            report.update(creator="Artist", title="Steps", source="https://artist.itch.io/steps")
            (pack / "credits.json").write_text(json.dumps(report))
            sounds = library.request("catalog", "sound-effects", "", "")
            self.assertEqual(sounds[0]["sounds"], [dict(file="step.WAV", sha256=hashlib.sha256(b"audio").hexdigest())])
            self.assertEqual(sounds[0]["creator"], "Artist")
            self.assertEqual(library.catalog(), [])

    def test_catalog_indexes_only_valid_images_and_reuses_thumbnails(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(probe, "ROOT", Path(temp)):
            pack = Path(temp) / "123-456"
            files = pack / "files"
            files.mkdir(parents=True)
            Image.new("RGB", (256, 128)).save(files / "tile.png")
            (files / "copy.png").write_bytes((files / "tile.png").read_bytes())
            (files / "bad.png").write_text("not an image")
            report = probe.inspect_pack(files)
            report.update(creator="Author", title="Test pack", uploadId=456)
            (pack / "credits.json").write_text(json.dumps(report))
            catalog = library.catalog()
            self.assertEqual(len(catalog), 1)
            self.assertEqual(catalog[0]["creator"], "Author")
            self.assertEqual(len(catalog[0]["images"]), 1)
            entry = catalog[0]["images"][0]
            self.assertEqual(entry["width"], 256)
            thumb = Path(temp) / ".thumbnails" / (entry["sha256"] + ".webp")
            with Image.open(thumb) as image:
                self.assertEqual(image.size, (112, 56))
            with patch.object(library, "index_pack", side_effect=AssertionError):
                self.assertEqual(library.catalog(), catalog)

    def test_existing_evidence_is_bounded_public_and_detects_changes(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(probe, "ROOT", Path(temp)):
            pack = Path(temp) / "123-456"
            pack.mkdir()
            report = dict(title="Fixture", creator="Artist", source="https://artist.itch.io/fixture",
                          licenseEvidence=["CC0"], notices={"LICENSE.txt": "Notice"},
                          private="account credentials")
            path = pack / "credits.json"
            path.write_text(json.dumps(report))
            first = library.request("evidence", "", "", pack.name)
            self.assertEqual(first["notices"], [{"name": "LICENSE.txt", "text": "Notice"}])
            self.assertEqual(first["licenseEvidence"], ["CC0"])
            self.assertNotIn("private", first)
            self.assertFalse(first["truncated"])
            report["notices"]["LICENSE.txt"] = "x" * 40000
            path.write_text(json.dumps(report))
            changed = library.credit_evidence(pack.name)
            self.assertTrue(changed["truncated"])
            self.assertEqual(len(changed["notices"][0]["text"]), 32768)
            self.assertNotEqual(changed["revision"], first["revision"])
            for invalid in ("../123-456", "123-456/credits.json", "1-2"):
                with self.assertRaises(ValueError):
                    library.credit_evidence(invalid)
            public = library.public_pack(dict(report, id=pack.name, source="javascript:alert(1)",
                                               images=[dict(file="asset.png", sha256="a" * 64,
                                                            width=20, height=18, private="hidden")]))
            self.assertIsNone(public["source"])
            self.assertNotIn("private", public)
            self.assertNotIn("private", public["images"][0])
            self.assertNotIn("notices", public)

    def test_tile_reads_only_complete_cells_from_the_original(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "rect.png"
            image = Image.new("RGBA", (83, 49), (100, 20, 30, 90))
            image.putpixel((64, 32), (30, 40, 50, 255))
            image.save(path)
            original = path.read_bytes()
            digest = hashlib.sha256(original).hexdigest()
            output = io.BytesIO()
            library.write_tile(path, digest, 64, 32, 16, output)
            with Image.open(output) as crop:
                self.assertEqual(crop.size, (16, 16))
                self.assertEqual(crop.tobytes(), image.crop((64, 32, 80, 48)).tobytes())
            for x, y, size in ((80, 32, 16), (0, 48, 16), (1, 0, 16), (-16, 0, 16), (0, 0, 64)):
                with self.assertRaises(ValueError):
                    library.write_tile(path, digest, x, y, size, io.BytesIO())
            with self.assertRaises(ValueError):
                library.write_tile(path, "a" * 64, 0, 0, 16, io.BytesIO())
            self.assertEqual(path.read_bytes(), original)

    def test_discovery_filters_paid_and_external_listings(self):
        xml = b"""<rss><channel>
          <item><price>$0.00</price><link>https://artist.itch.io/tiles</link><plainTitle>Tiles</plainTitle></item>
          <item><price>$4.00</price><link>https://artist.itch.io/pro</link></item>
          <item><price>$0.00</price><link>https://example.org/other</link></item>
          </channel></rss>"""
        with patch.object(probe, "read_url", return_value=xml):
            self.assertEqual(probe.discover(), {"https://artist.itch.io/tiles": "Tiles"})
            with self.assertRaises(ValueError):
                library.request("import", "textures", "https://artist.itch.io/pro", "10")
            with self.assertRaises(ValueError):
                probe.discover("bad-tag")

    def test_pasted_sound_pack_checks_free_upload_before_install(self):
        url = "https://artist.itch.io/steps"
        upload = dict(id=42, size=500, filename="steps.zip", storage="hosted")
        with patch.object(probe, "discover", side_effect=AssertionError), \
             patch.object(probe, "resolve", return_value={"projectId": 123}), \
             patch.object(probe, "Butler"), \
             patch.object(probe, "fetch_uploads", return_value=({"id": 123}, [upload])) as fetch, \
             patch.object(probe, "acquire") as download:
            self.assertEqual(library.request("uploads", "sound-effects", url, "")[0]["id"], 42)
            upload["minPrice"] = 100
            with self.assertRaises(ValueError):
                library.request("import", "sound-effects", url, "42")
            self.assertEqual(fetch.call_count, 2)
            download.assert_not_called()

    def test_import_revalidates_file_selection(self):
        url = "https://artist.itch.io/tiles"
        with patch.object(probe, "discover", return_value={url: "Tiles"}), \
             patch.object(probe, "resolve", return_value={"projectId": 123}), \
             patch.object(probe, "Butler"), \
             patch.object(probe, "fetch_uploads", return_value=({}, [
                 dict(id=42, size=500, filename="paid.exe", storage="external")])), \
             patch.object(probe, "acquire") as download:
            with self.assertRaises(ValueError):
                library.request("import", "textures", url, "42")
            download.assert_not_called()
