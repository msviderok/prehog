import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

import probe


class ProbeTests(unittest.TestCase):
    def test_author_evidence_excludes_comments(self):
        page = b'''<a data-game_id="123"></a><td>Author</td><td><a href="/">A &amp; B</a></td>
        <div class="formatted_description user_formatted"><p>CC BY license</p></div>
        <p>CC0</p>'''
        with patch.object(probe, "read_url", return_value=page):
            result = probe.resolve("https://artist.itch.io/pack")
        self.assertEqual(result["creator"], "A & B")
        self.assertEqual(result["licenseEvidence"], ["CC BY license"])
        self.assertTrue(result["reviewRequired"])

    def test_filter(self):
        upload = dict(filename="tiles.zip", storage="hosted", size=500)
        self.assertTrue(probe.allowed(upload))
        self.assertTrue(probe.allowed(dict(storage="build", size=100)))
        for change in (dict(storage="external"), dict(size=probe.LIMIT+1),
                       dict(filename="setup.exe"), dict(preorder=True), dict(minPrice=100)):
            self.assertFalse(probe.allowed(upload | change))

    def test_download_counts_the_files_butler_names(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(probe, "tell") as tell:
            for name in ("a.wav", "b.wav"):
                (Path(tmp) / name).touch()
            log = probe.watch_download(Path(tmp))
            for line in ("→ Starting fresh extraction", "⇒ Pre-allocated in 3ms", "→ x/ (0 B dir)",
                         "→ x/a.wav (1 KiB)", "→ x/b.wav (1 KiB)"):
                log(line)
            self.assertEqual([call.args for call in tell.call_args_list],
                             [("download", 1, 2), ("download", 2, 2)])

    def test_import_from_simulated_daemon(self):
        def rpc(method, **params):
            if method == "Install.Queue":
                self.assertTrue(params["noCave"] and params["ignoreInstallers"])
                folder = Path(params["installFolder"])
                folder.mkdir()
                (folder / "wood.png").write_bytes(b"image")
                (folder / "LICENSE.txt").write_text("Credit the creator")
                (folder / "outside.png").symlink_to(__file__)
                return dict(id="job", stagingFolder=params["stagingFolder"])
            self.assertEqual(method, "Install.Perform")
            self.assertEqual(params["id"], "job")

        api = Mock()
        api.call.side_effect = rpc
        game = dict(id=1, title="Tiles", url="https://artist.itch.io/tiles")
        upload = dict(id=2, filename="tiles.zip", storage="hosted", size=500)
        with tempfile.TemporaryDirectory() as tmp, patch.object(probe, "ROOT", Path(tmp)):
            probe.acquire(api, game, upload, dict(creator="Artist"))
            report = json.loads((Path(tmp) / "1-2/credits.json").read_text())
            self.assertEqual(report["creator"], "Artist")
            self.assertEqual(len(report["images"]), 1)
            self.assertEqual(report["notices"]["LICENSE.txt"], "Credit the creator")
            self.assertTrue(report["reviewRequired"])
            with self.assertRaisesRegex(ValueError, "Already imported"):
                probe.acquire(api, game, upload, {})


if __name__ == "__main__":
    unittest.main()
