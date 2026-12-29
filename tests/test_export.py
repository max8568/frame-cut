import json
from array import array
from pathlib import Path
import subprocess as sp
import tempfile
import unittest

from app.server import ASSETS, ExportError, export_args

WHOLE = [0, 0, 1, 1]


class ExportTest(unittest.TestCase):
    def render(self, source, ranges, crop, **options):
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / ("edit." + options.get("format", "mp4"))
            if ranges is not None:
                options["ranges"] = ranges
            cmd, expected = export_args(source, dict(crop=crop, **options), target)
            sp.run(cmd, check=True, stdout=sp.DEVNULL)
            info = json.loads(sp.check_output([
                "ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", target
            ]))
            # WebM only records the duration of the whole file.
            for part in [info["format"], *info["streams"]]:
                if "duration" in part:
                    self.assertAlmostEqual(float(part["duration"]), expected, delta=0.045)
            return info["streams"]

    def source(self, folder, *args):
        path = Path(folder) / "source.mkv"
        sp.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=25:duration=4",
                *args, "-c:v", "libx264", "-preset", "ultrafast", path], check=True)
        return path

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

    def check_formats(self, formats):
        for name, codecs in formats.items():
            with self.subTest(name):
                streams = self.render(ASSETS / "coast.mp4", [[2, 2.5], [10, 10.5]], WHOLE, format=name)
                self.assertEqual([s["codec_name"] for s in streams], codecs)

    def test_video_formats(self):
        self.check_formats({"mp4": ["h264", "aac"], "mov": ["h264", "aac"], "webm": ["vp9", "opus"]})

    def test_sound_formats(self):
        self.check_formats({"mp3": ["mp3"], "wav": ["pcm_s16le"], "m4a": ["aac"]})

    def test_bitrate(self):
        for bitrate in (128, 320):
            audio, = self.render(ASSETS / "coast.mp4", [[2, 4]], WHOLE, format="mp3", bitrate=bitrate)
            self.assertEqual(int(audio["bit_rate"]), bitrate * 1000)

    def test_surround_becomes_stereo(self):
        with tempfile.TemporaryDirectory() as folder:
            source = self.source(folder, "-f", "lavfi", "-i",
                                 "sine=d=4,aformat=channel_layouts=5.1(side)", "-c:a", "flac")
            for name in ("webm", "mp3", "wav", "m4a"):
                with self.subTest(name):
                    self.assertEqual(self.render(source, [[0, 1]], WHOLE, format=name)[-1]["channels"], 2)

    def test_audio_shorter_than_picture(self):
        with tempfile.TemporaryDirectory() as folder:
            source = self.source(folder, "-f", "lavfi", "-i", "sine=d=2", "-c:a", "flac")
            for ranges in ([[1, 3]], [[0, 1], [3, 4]], [[2.5, 3.5]]):
                with self.subTest(ranges):
                    self.render(source, ranges, WHOLE, format="wav")

    def test_sound_needs_an_audio_track(self):
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaisesRegex(ExportError, "沒有聲音"):
                export_args(self.source(folder), dict(ranges=[[0, 1]], crop=WHOLE, format="mp3"), "unused")

    def test_unknown_format_or_bitrate(self):
        for options in (dict(format="exe"), dict(format="../mp4"), dict(format="mp3", bitrate=999)):
            with self.subTest(options), self.assertRaises(ValueError):
                export_args(ASSETS / "coast.mp4", dict(ranges=[[0, 1]], crop=WHOLE, **options), "unused")

    def test_independent_tracks_and_gaps(self):
        with tempfile.TemporaryDirectory() as folder:
            source = self.source(folder, "-f", "lavfi", "-i", "sine=d=4", "-c:a", "flac")
            edit = dict(video=[[0, 2, 2.5], [1, 0, 1]], audio=[[0.25, 1, 1.75], [1.5, 2, 2.5]],
                        crop=WHOLE, duration=2)
            target = Path(folder) / "tracks.mp4"
            cmd, _ = export_args(source, edit, target)
            sp.run(cmd, check=True, stdout=sp.DEVNULL)
            frames = sp.check_output(["ffmpeg", "-v", "error", "-i", target, "-vf", "fps=4,scale=1:1",
                                      "-pix_fmt", "gray", "-f", "rawvideo", "-"])
            self.assertEqual([v > 10 for v in frames], [True, True, False, False, True, True, True, True])
            self.check_sound(target, [False, True, True, True, False, False, True, True])
            target = Path(folder) / "tracks.wav"
            cmd, _ = export_args(source, dict(edit, format="wav"), target)
            sp.run(cmd, check=True, stdout=sp.DEVNULL)
            self.check_sound(target, [False, True, True, True, False, False, True, True])

    def check_sound(self, path, expected):
        samples = array("h", sp.check_output(["ffmpeg", "-v", "error", "-i", path, "-vn",
                                              "-ac", "1", "-ar", "8000", "-f", "s16le", "-"]))
        self.assertAlmostEqual(len(samples)/8000, len(expected)/4, delta=0.045)
        for i, audible in enumerate(expected):
            peak = max(map(abs, samples[i*2000+400:i*2000+1600]))
            self.assertEqual(peak > 100, audible, f"at {i/4} seconds, peak {peak}")

    def test_empty_track(self):
        for video, audio in [([], [[0, 1, 2]]), ([[0, 1, 2]], [])]:
            with self.subTest(video=video):
                streams = self.render(ASSETS / "coast.mp4", None, WHOLE, video=video, audio=audio, duration=1)
                self.assertEqual(len(streams), 2)

    def test_track_bounds(self):
        for video in ([[0, 0, 1], [0.5, 2, 3]], [[0, 1, 4]], [[-1, 0, 1]]):
            with self.subTest(video=video), self.assertRaises(ValueError):
                export_args(ASSETS / "coast.mp4", dict(video=video, audio=[], duration=2, crop=WHOLE), "unused")
