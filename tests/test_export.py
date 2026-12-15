import json
from pathlib import Path
import subprocess as sp
import tempfile
import unittest

from app.server import ASSETS, export_args


class ExportTest(unittest.TestCase):
    def render(self, source, ranges, crop):
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / "edit.mp4"
            cmd, expected = export_args(source, dict(ranges=ranges, crop=crop), target)
            sp.run(cmd, check=True, stdout=sp.DEVNULL)
            streams = json.loads(sp.check_output([
                "ffprobe", "-v", "error", "-show_streams", "-of", "json", target
            ]))["streams"]
            for stream in streams:
                self.assertAlmostEqual(float(stream["duration"]), expected, delta=0.045)
            return streams

    def test_trim_delete_and_crop(self):
        video, audio = self.render(ASSETS / "coast.mp4", [[2, 3], [10, 11], [20, 21]],
                                   [0.25, 0, 0.5, 1])
        self.assertEqual((video["width"], video["height"]), (640, 720))
        self.assertEqual(video["codec_name"], "h264")
        self.assertEqual(audio["codec_name"], "aac")

    def test_silent_clip(self):
        with tempfile.TemporaryDirectory() as folder:
            silent = Path(folder) / "silent.mp4"
            sp.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                    "testsrc2=size=320x180:rate=25:duration=4", "-c:v", "libx264", silent],
                   check=True)
            streams = self.render(silent, [[0, 1], [3, 4]], [0, 0, 1, 1])
            self.assertEqual(len(streams), 1)
            self.assertEqual(int(streams[0]["nb_frames"]), 50)

    def test_invalid_selection(self):
        for ranges, crop in [([], [0, 0, 1, 1]), ([[0, 2], [1, 3]], [0, 0, 1, 1]),
                             ([[1, 2]], [0.5, 0, 1, 1])]:
            with self.assertRaises(ValueError):
                export_args(ASSETS / "coast.mp4", dict(ranges=ranges, crop=crop), "unused")
