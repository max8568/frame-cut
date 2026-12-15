"""Local layout prototype, isolated from the production editor."""
import os
import sys
import webbrowser
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
os.environ["FRAMECUT_PORT"] = "8766"
from app import server


class LayoutHandler(server.Handler):
    def do_GET(self):
        if not self.allowed():
            return
        path = urlsplit(self.path).path
        if path == "/":
            html = (server.WEB / "index.html").read_text(encoding="utf-8")
            html = html.replace("</head>", '<link rel="stylesheet" href="/layouts.css"></head>')
            self.content(html, "text/html")
        elif path == "/editor.js":
            # Use the actual editing state and controls without changing the main app.
            code = (server.WEB / "editor.js").read_text(encoding="utf-8")
            self.content(code + "\n;{\n" + (HERE / "layouts.js").read_text(encoding="utf-8") + "\n}", "text/javascript")
        elif path == "/layouts.css":
            self.file(HERE / "layouts.css")
        elif path in {f"/thumbs/{i:02d}.jpg" for i in range(1,31)}:
            thumb = HERE / path[1:]
            if thumb.is_file():
                self.file(thumb)
            else:
                self.send_error(404)
        else:
            super().do_GET()

    def content(self, text, kind):
        body = text.encode()
        self.send_response(200)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    try:
        http = server.ThreadingHTTPServer(("127.0.0.1", server.PORT), LayoutHandler)
    except OSError:
        if "--open" not in sys.argv:
            raise
        webbrowser.open(server.SITE)
        sys.exit()
    with http:
        print(server.SITE, flush=True)
        if "--open" in sys.argv:
            webbrowser.open(server.SITE)
        http.serve_forever()
