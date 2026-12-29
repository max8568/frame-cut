"""FrameCut: a loopback-only video editor. Requires Python 3.10+ and FFmpeg."""
from http.client import HTTPConnection, HTTPException
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess as sp
import sys
import tempfile
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
ASSETS = ROOT / "assets"
PORT = int(os.getenv("FRAMECUT_PORT", "8768"))
HOST = f"127.0.0.1:{PORT}"
SITE = "http://" + HOST
STATIC = {"/": WEB / "index.html", "/style.css": WEB / "style.css", "/editor.js": WEB / "editor.js",
          "/timeline.js": WEB / "timeline.js", "/coast.mp4": ASSETS / "coast.mp4", "/strip.jpg": ASSETS / "strip.jpg"}
TYPES = {".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".mp4": "video/mp4", ".jpg": "image/jpeg",
         ".mov": "video/quicktime", ".webm": "video/webm", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4"}
H264 = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
AAC = ["-c:a", "aac", "-b:a", "192k"]
# Each video format has its picture and sound arguments.
VIDEO = {"mp4": (H264, AAC), "mov": (H264, AAC),
         "webm": (["-c:v", "libvpx-vp9", "-crf", "24", "-b:v", "0", "-deadline", "realtime", "-cpu-used", "6",
                   "-row-mt", "1", "-pix_fmt", "yuv420p"], ["-c:a", "libopus", "-b:a", "160k"])}
AUDIO = {"mp3": ["-c:a", "libmp3lame"], "m4a": ["-c:a", "aac", "-movflags", "+faststart"], "wav": ["-c:a", "pcm_s16le"]}
BITRATES = (128, 192, 320)
outputs = {}
# Only accept self-contained media, never playlists or external resources.
MEDIA = ["-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm,avi,mpeg,mpegts,flv,asf,ogg"]


class ExportError(ValueError):
    """The message is shown to the user as is."""


def export_format(edit):
    name = edit.get("format", "mp4")
    if name not in VIDEO and name not in AUDIO:
        raise ValueError("不支援的格式")
    return name


def timeline(edit):
    if "ranges" in edit:  # Pages opened before separate track editing was available.
        clips = []
        duration = previous = 0
        for start, end in edit["ranges"]:
            if start < previous:
                raise ValueError("片段時間無效")
            clips.append((duration, start, end))
            duration += end - start
            previous = end
        video = audio = clips
    else:
        video, audio, duration = edit["video"], edit["audio"], edit["duration"]
    if not (0 < duration < 1e8):
        raise ValueError("時間軸長度無效")
    for clips in (video, audio):
        if len(clips) > 500:
            raise ValueError("每軌最多可保留 500 段")
        edge = 0
        for at, start, end in clips:
            if not (0 <= start < end < 1e8 and 0 <= at and edge <= at + 1e-6):
                raise ValueError("片段時間無效")
            edge = at + end - start
        if edge > duration + 1e-6:
            raise ValueError("片段超過時間軸長度")
    return video, audio, duration


def track_filters(clips, duration, offset, video, stereo):
    # The next clip's timeline start includes the preceding gap, even at the end.
    filters, labels = [], []
    if not clips:
        if video:
            return [f"[0:V:0]trim=end_frame=1,setpts=PTS-STARTPTS,drawbox=c=black:t=fill,"
                    f"tpad=stop_duration={duration:.7f},trim=duration={duration:.7f}[video]"]
        return [f"[0:a:0]atrim=end=0,asetpts=PTS-STARTPTS{stereo},apad=whole_dur={duration:.7f}[audio]"]
    for i, (at, start, end) in enumerate(clips):
        spec = f"start={start-offset:.7f}:end={end-offset:.7f}"
        until = clips[i+1][0] if i+1 < len(clips) else duration
        lead = at if not i else 0
        if video:
            chain = f"[0:V:0]trim={spec},setpts=PTS-STARTPTS"
            gap = max(0, until - at - (end - start))
            if lead or gap > 1e-6:
                chain += f",tpad=start_duration={lead:.7f}:stop_duration={gap:.7f}"
            label = f"[v{i}]"
        else:
            chain = f"[0:a:0]atrim={spec},asetpts=PTS-STARTPTS{stereo}"
            if lead:
                chain += f",adelay={lead*1000:.4f}:all=1"
            # Also fill silence if the source audio ends before the picture.
            chain += f",apad=whole_dur={until-at+lead:.7f}"
            label = f"[a{i}]"
        filters.append(chain + label)
        labels.append(label)
    target = "v=1:a=0[video]" if video else "v=0:a=1[audio]"
    filters.append("".join(labels) + f"concat=n={len(clips)}:{target}")
    return filters


def export_args(source, edit, output):
    kind = export_format(edit)
    sound_only = kind in AUDIO
    probe = sp.check_output(["ffprobe", "-v", "error", *MEDIA, "-show_streams",
                             "-of", "json", source], timeout=45)
    streams = json.loads(probe)["streams"]
    audio = any(s["codec_type"] == "audio" for s in streams)
    if not any(s["codec_type"] == "video" for s in streams):
        raise ValueError("沒有影像軌")
    if sound_only and not audio:
        raise ExportError("這支影片沒有聲音，無法匯出聲音檔。")
    pictures, sounds, duration = timeline(edit)
    used = ([] if sound_only else pictures) + (sounds if audio else [])
    offset = min((start for _, start, _ in used), default=0)
    last = max((end for _, _, end in used), default=1)
    filters = []
    if not sound_only:
        filters.extend(track_filters(pictures, duration, offset, True, ""))
    if audio:
        # Opus rejects some surround layouts, so only MP4 and MOV keep them.
        stereo = "" if kind in ("mp4", "mov") else ",aformat=channel_layouts=mono|stereo"
        filters.extend(track_filters(sounds, duration, offset, False, stereo))
    args = ["ffmpeg", "-nostdin", "-v", "error", "-progress", "pipe:1", *MEDIA,
            "-ss", f"{offset:.7f}", "-t", f"{last-offset:.7f}", "-i", source, "-filter_complex"]
    if sound_only:
        args += [";".join(filters), "-map", "[audio]", *AUDIO[kind]]
        if kind != "wav":
            bitrate = edit.get("bitrate", 192)
            if bitrate not in BITRATES:
                raise ValueError("不支援的音質")
            args += ["-b:a", f"{bitrate}k"]
        return args + [output], duration
    x, y, w, h = edit["crop"]
    if not (0 < w <= 1 and 0 < h <= 1 and 0 <= x <= 1.000001-w and 0 <= y <= 1.000001-h):
        raise ValueError("裁切範圍無效")
    filters.append(f"[video]crop=trunc(iw*{w:.9f}/2)*2:trunc(ih*{h:.9f}/2)*2:"
                   f"trunc(iw*{x:.9f}/2)*2:trunc(ih*{y:.9f}/2)*2[out]")
    picture, sound = VIDEO[kind]
    args += [";".join(filters), "-map", "[out]"]
    if audio:
        args += ["-map", "[audio]", *sound]
    return args + [*picture, output], duration


def expire(key):
    folder = outputs.pop(key, None)
    if folder:
        folder.cleanup()


class Handler(BaseHTTPRequestHandler):
    def allowed(self):
        if self.headers.get("Host") != HOST or self.headers.get("Origin", SITE) != SITE:
            self.send_error(403)
            return False
        return True

    def do_GET(self):
        if not self.allowed():
            return
        if self.path in STATIC:
            self.file(STATIC[self.path])
        elif folder := outputs.pop(self.path, None):
            with folder as tmp:
                self.file(next(Path(tmp).glob("output.*")))
        else:
            self.send_error(404)

    def file(self, path):
        with path.open("rb") as src:
            self.send_response(200)
            self.send_header("Content-Type", TYPES[path.suffix])
            self.send_header("Content-Length", str(path.stat().st_size))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Frame-Options", "DENY")
            self.end_headers()
            shutil.copyfileobj(src, self.wfile)

    def report(self, **data):
        self.wfile.write((json.dumps(data) + "\n").encode())

    def do_POST(self):
        if not self.allowed():
            return
        if self.path != "/export" or not self.headers.get("X-FrameCut"):
            self.send_error(400)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.end_headers()
        folder = tempfile.TemporaryDirectory(prefix="framecut-")
        try:
            source = Path(folder.name) / "source"
            remaining = int(self.headers["Content-Length"])
            with source.open("wb") as dest:
                while remaining:
                    chunk = self.rfile.read(min(remaining, 1024 * 1024))
                    if not chunk:
                        return
                    dest.write(chunk)
                    remaining -= len(chunk)
            edit = json.loads(self.headers["X-FrameCut"])
            output = source.with_name("output." + export_format(edit))
            args, duration = export_args(source, edit, output)
            # Windows command lines cannot hold a graph for hundreds of clips.
            graph = args.index("-filter_complex")
            if len(args[graph+1]) > 28000:
                script = source.with_name("filters.txt")
                script.write_text(args[graph+1], encoding="utf-8")
                args[graph:graph+2] = ["-/filter_complex", script]
            with sp.Popen(args, stdout=sp.PIPE) as proc:
                try:
                    for line in proc.stdout:
                        if line.startswith(b"out_time_us="):
                            value = line.strip().split(b"=")[1]
                            if value.isdigit():
                                self.report(progress=min(99, int(int(value) / 10000 / duration)))
                except OSError:
                    proc.kill()
                    raise
            if proc.returncode or not output.stat().st_size:
                raise RuntimeError("無法編碼")
            source.unlink()
            key = "/result/" + secrets.token_hex(24)
            outputs[key] = folder
            folder = None
            timer = threading.Timer(600, expire, args=(key,))
            timer.daemon = True
            timer.start()
            self.report(url=key)
        except (OSError, ValueError, TypeError, KeyError, RuntimeError, sp.SubprocessError) as exc:
            print(exc, file=sys.stderr)
            self.report(error=str(exc) if isinstance(exc, ExportError) else
                        "匯出失敗，請確認影片格式、裁切範圍與磁碟空間。")
        finally:
            if folder:
                folder.cleanup()


CONTROL = "/framecut/control"


class EditorServer(ThreadingHTTPServer):
    # On Windows SO_REUSEADDR allows two active listeners on the same port.
    allow_reuse_address = os.name != "nt"


class EditorHandler(Handler):
    """Only the main editor accepts close requests, never the prototype servers."""
    token = secrets.token_hex(32)
    lock = threading.Lock()
    transfers = 0
    closing = False

    def do_HEAD(self):
        if not self.allowed():
            return
        if self.path != CONTROL or "Origin" in self.headers or "Sec-Fetch-Mode" in self.headers:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-FrameCut-Instance", self.token)
        self.end_headers()

    def transfer(self, run):
        with self.lock:
            if self.closing:
                self.send_error(503)
                return
            EditorHandler.transfers += 1
        try:
            run()
        finally:
            with self.lock:
                EditorHandler.transfers -= 1

    def do_GET(self):
        if self.path.startswith("/result/"):
            self.transfer(super().do_GET)
        else:
            super().do_GET()

    def do_POST(self):
        if self.path != CONTROL:
            return self.transfer(super().do_POST)
        if not self.allowed():
            return
        if "Origin" in self.headers or self.headers.get("X-FrameCut-Close") != self.token:
            self.send_error(403)
            return
        with self.lock:
            if self.transfers or outputs:
                self.send_error(409)
                return
            EditorHandler.closing = True
        self.send_response(200)
        self.send_header("Content-Length", "0")
        self.end_headers()
        self.server.shutdown()


def editor_token(client):
    client.request("HEAD", CONTROL)
    response = client.getresponse()
    response.read()
    if response.status == 200:
        return response.getheader("X-FrameCut-Instance")


def open_existing_editor():
    client = HTTPConnection("127.0.0.1", PORT, timeout=2)
    try:
        token = editor_token(client)
    except (OSError, HTTPException):
        token = None
    finally:
        client.close()
    if not token:
        sys.exit(f"無法在連接埠 {PORT} 啟動 FrameCut。請用 FRAMECUT_PORT 指定其他連接埠。")
    webbrowser.open(SITE)


def close_editor():
    client = HTTPConnection("127.0.0.1", PORT, timeout=3)
    try:
        token = editor_token(client)
        if not token:
            sys.exit(f"連接埠 {PORT} 並非可關閉的 FrameCut 正式版，未停止任何程式。")
        client.request("POST", CONTROL, headers={"X-FrameCut-Close": token})
        response = client.getresponse()
        response.read()
        if response.status == 409:
            sys.exit("影片正在匯出或等待下載。請等下載完成後再執行 close.cmd。")
        if response.status != 200:
            sys.exit("FrameCut 未接受關閉要求。")
        print("FrameCut 已關閉。")
    except ConnectionRefusedError:
        print("FrameCut 未執行。")
    except (OSError, HTTPException) as exc:
        sys.exit(f"無法確認 FrameCut 的狀態。{exc}")
    finally:
        client.close()


if __name__ == "__main__":
    if "--close" in sys.argv:
        close_editor()
        sys.exit()
    if not all(shutil.which(tool) for tool in ("ffmpeg", "ffprobe")):
        sys.exit("請先安裝 FFmpeg，確認 ffmpeg 和 ffprobe 都在 PATH 中。")
    try:
        server = EditorServer(("127.0.0.1", PORT), EditorHandler)
    except OSError:
        if "--open" not in sys.argv:
            raise
        open_existing_editor()
        sys.exit()
    with server:
        print(SITE, flush=True)
        if "--open" in sys.argv:
            webbrowser.open(SITE)
        server.serve_forever(poll_interval=0.1)
