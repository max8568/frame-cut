"""Second layout prototype: 30 light styles, isolated from the production editor."""
import os
import re
import sys
import webbrowser
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
os.environ["FRAMECUT_PORT"] = "8767"
from app import server

ASSET = re.compile(r"/(v|thumbs)/(\d\d)\.(css|jpg)")
# A copy of the editor page, so changes to the main app do not shift the styles under review.
APP = HERE / "app"


class StyleHandler(server.Handler):
    def do_GET(self):
        if not self.allowed():
            return
        path = urlsplit(self.path).path
        if path == "/":
            html = (APP / "index.html").read_text(encoding="utf-8")
            links = '<link rel="stylesheet" href="/base.css"><link rel="stylesheet" id="variantCss"></head>'
            self.content(html.replace("</head>", links), "text/html")
        elif path == "/editor.js":
            # Run the real editor, then the prototype script inside its scope.
            code = (APP / "editor.js").read_text(encoding="utf-8")
            self.content(code + "\n;{\n" + (HERE / "variants.js").read_text(encoding="utf-8") + "\n}", "text/javascript")
        elif path == "/style.css":
            self.file(APP / "style.css")
        elif path == "/base.css":
            self.file(HERE / "base.css")
        elif (m := ASSET.fullmatch(path)) and (m[1] == "v") == (m[3] == "css"):
            asset = HERE / m[1] / f"{m[2]}.{m[3]}"
            if asset.is_file():
                self.file(asset)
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
        http = server.ThreadingHTTPServer(("127.0.0.1", server.PORT), StyleHandler)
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
